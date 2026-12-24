-- Owner decision (2026-12-14), audit F11: start dates per class.
--   * A class may start on its own date in an academic year
--     (class_year_starts); a batch follows its class unless it has its own
--     starts_on. With neither, the year's start date applies.
--   * Promotion to a batch that starts later is scheduled: the student
--     stays in the old batch until the new batch's start date, when a
--     daily job moves them. Earlier or today: moved at once, as before.

create table public.class_year_starts (
  class_id uuid not null references public.classes (id) on delete restrict,
  academic_year_id uuid not null references public.academic_years (id) on delete restrict,
  -- Copied from the class (for scope).
  branch_id uuid not null references public.branches (id) on delete restrict,
  starts_on date not null,
  updated_at timestamptz not null default now(),
  primary key (class_id, academic_year_id)
);

comment on table public.class_year_starts is
  'The day a class starts in an academic year, when it is not the year''s start.';

create index class_year_starts_academic_year_id_idx on public.class_year_starts (academic_year_id);
create index class_year_starts_branch_id_idx on public.class_year_starts (branch_id);

alter table public.batches add column starts_on date;
comment on column public.batches.starts_on is
  'The batch''s own start date; empty: its class''s start for the year, else the year''s start.';

-- Scope and range: the class's branch; the date inside the year.
create or replace function public.check_start_date()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_year public.academic_years;
begin
  if tg_table_name = 'class_year_starts' then
    select c.branch_id into new.branch_id from public.classes c where c.id = new.class_id;
    new.updated_at := now();
  end if;
  if new.starts_on is not null then
    select * into v_year from public.academic_years y where y.id = new.academic_year_id;
    if new.starts_on not between v_year.starts_on and v_year.ends_on then
      raise exception 'The start date must be inside the academic year'
        using errcode = 'check_violation', hint = 'start_outside_year';
    end if;
  end if;
  return new;
end;
$$;

revoke execute on function public.check_start_date() from public, anon, authenticated;

create trigger class_year_starts_10_check before insert or update on public.class_year_starts
  for each row execute function public.check_start_date();
create trigger class_year_starts_30_past_year before insert or update or delete on public.class_year_starts
  for each row execute function public.guard_past_year();
create trigger class_year_starts_audit after insert or update or delete on public.class_year_starts
  for each row execute function public.audit_row('class_id', 'branch_id');
create trigger batches_15_start_check before insert or update of starts_on on public.batches
  for each row execute function public.check_start_date();

alter table public.class_year_starts enable row level security;
revoke all on table public.class_year_starts from anon, authenticated;
grant select, insert, update, delete on table public.class_year_starts to authenticated;

create policy class_year_starts_select on public.class_year_starts
  for select to authenticated using (public.is_staff_of(branch_id));
create policy class_year_starts_insert on public.class_year_starts
  for insert to authenticated
  with check (exists (select 1 from public.classes c
                      where c.id = class_id and public.can_act('academics', c.branch_id)));
create policy class_year_starts_update on public.class_year_starts
  for update to authenticated
  using (public.can_act('academics', branch_id))
  with check (public.can_act('academics', branch_id));
create policy class_year_starts_delete on public.class_year_starts
  for delete to authenticated using (public.can_act('academics', branch_id));

-- The day a batch starts: its own, else its class's for the year, else
-- the year's.
create or replace function public.batch_starts_on(p_batch uuid)
returns date
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(b.starts_on, cs.starts_on, y.starts_on)
  from public.batches b
  join public.academic_years y on y.id = b.academic_year_id
  left join public.class_year_starts cs
    on cs.class_id = b.class_id and cs.academic_year_id = b.academic_year_id
  where b.id = p_batch;
$$;

revoke execute on function public.batch_starts_on(uuid) from public, anon;
grant execute on function public.batch_starts_on(uuid) to authenticated;

-- Moves waiting for the new batch's start date.
create table public.scheduled_moves (
  id uuid primary key default gen_random_uuid(),
  enrolment_id uuid not null references public.enrolments (id) on delete restrict,
  student_id uuid not null references public.students (id) on delete restrict,
  to_batch_id uuid not null references public.batches (id) on delete restrict,
  starts_on date not null,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  applied_at timestamptz,
  -- Set when the old enrolment had already ended by the start date.
  skipped boolean not null default false
);

comment on table public.scheduled_moves is
  'Promotions that take effect on the new batch''s start date. Written by promote_students() and apply_scheduled_moves().';

create unique index scheduled_moves_one_waiting_key on public.scheduled_moves (enrolment_id)
  where applied_at is null;
create index scheduled_moves_student_id_idx on public.scheduled_moves (student_id);
create index scheduled_moves_to_batch_id_idx on public.scheduled_moves (to_batch_id);
create index scheduled_moves_due_idx on public.scheduled_moves (starts_on) where applied_at is null;
create index scheduled_moves_created_by_idx on public.scheduled_moves (created_by);

create trigger scheduled_moves_audit after insert or update or delete on public.scheduled_moves
  for each row execute function public.audit_row();

alter table public.scheduled_moves enable row level security;
revoke all on table public.scheduled_moves from anon, authenticated;
grant select on table public.scheduled_moves to authenticated;

create policy scheduled_moves_select on public.scheduled_moves
  for select to authenticated
  using (exists (select 1 from public.batches b
                 where b.id = to_batch_id and public.can_act('academics', b.branch_id)));

-- Daily: moves whose day has come. The old enrolment ends the day before.
create or replace function public.apply_scheduled_moves()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_move public.scheduled_moves;
  v_enrolment public.enrolments;
  v_year_end date;
  v_count integer := 0;
begin
  for v_move in
    select * from public.scheduled_moves sm
    where sm.applied_at is null and sm.starts_on <= public.today_ist()
    order by sm.starts_on, sm.created_at
    for update skip locked
  loop
    select * into v_enrolment from public.enrolments e where e.id = v_move.enrolment_id for update;
    if v_enrolment.status is distinct from 'active' then
      update public.scheduled_moves set applied_at = now(), skipped = true where id = v_move.id;
      continue;
    end if;
    select y.ends_on into v_year_end
    from public.batches b join public.academic_years y on y.id = b.academic_year_id
    where b.id = v_enrolment.batch_id;
    update public.enrolments
    set status = 'completed',
        ends_on = greatest(v_enrolment.starts_on, least(v_move.starts_on - 1, v_year_end))
    where id = v_enrolment.id;
    insert into public.enrolments (student_id, batch_id, starts_on)
    values (v_move.student_id, v_move.to_batch_id, v_move.starts_on);
    update public.scheduled_moves set applied_at = now() where id = v_move.id;
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

revoke execute on function public.apply_scheduled_moves() from public, anon, authenticated;
grant execute on function public.apply_scheduled_moves() to service_role;

-- 00:05 India time.
do $cron$
begin
  perform cron.schedule('apply-scheduled-moves', '35 18 * * *', 'select public.apply_scheduled_moves()');
end
$cron$;


-- create_fee_plan: from 20261211000800_fees.sql, split so promotion can make
-- the plan for the batch a student moves to later (scheduled moves).
create or replace function public.create_fee_plan_in(
  p_student uuid,
  p_batch uuid,
  p_discount bigint default 0,
  p_scholarship bigint default 0,
  p_opening_due bigint default 0,
  p_note text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_batch uuid;
  v_branch uuid;
  v_fee public.batch_fees;
  v_plan uuid;
  v_note text := coalesce(nullif(btrim(coalesce(p_note, '')), ''), 'At admission');
begin
  select b.id, b.branch_id into v_batch, v_branch from public.batches b where b.id = p_batch;
  if v_batch is null then
    raise exception 'The student is not in a batch' using errcode = 'check_violation', hint = 'fee_no_batch';
  end if;
  if not public.can_act('fees', v_branch) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  select * into v_fee from public.batch_fees bf where bf.batch_id = v_batch;
  if not found then
    raise exception 'The batch has no fee yet' using errcode = 'check_violation', hint = 'batch_fee_missing';
  end if;
  if coalesce(p_discount, 0) < 0 or coalesce(p_scholarship, 0) < 0 or coalesce(p_opening_due, 0) < 0 then
    raise exception 'Amounts cannot be negative' using errcode = 'check_violation';
  end if;
  if coalesce(p_discount, 0) + coalesce(p_scholarship, 0) > v_fee.total_paise then
    raise exception 'Discount and scholarship are more than the fee'
      using errcode = 'check_violation', hint = 'fee_too_much';
  end if;
  if exists (
    select 1 from public.fee_plans fp
    where fp.student_id = p_student and fp.academic_year_id = v_fee.academic_year_id
  ) then
    raise exception 'The student already has a fee plan for this year'
      using errcode = 'unique_violation', hint = 'fee_plan_exists';
  end if;

  insert into public.fee_plans (student_id, batch_id, opening_due_paise, created_by)
  values (p_student, v_batch, coalesce(p_opening_due, 0), public.current_user_id())
  returning id into v_plan;

  insert into public.fee_installments (plan_id, seq, amount_paise, due_on) values
    (v_plan, 1, v_fee.installment_1_paise, v_fee.installment_1_due_on),
    (v_plan, 2, v_fee.installment_2_paise, v_fee.installment_2_due_on);

  if coalesce(p_discount, 0) > 0 then
    insert into public.fee_adjustments (plan_id, kind, amount_paise, reason, created_by)
    values (v_plan, 'discount', p_discount, v_note, public.current_user_id());
  end if;
  if coalesce(p_scholarship, 0) > 0 then
    insert into public.fee_adjustments (plan_id, kind, amount_paise, reason, created_by)
    values (v_plan, 'scholarship', p_scholarship, v_note, public.current_user_id());
  end if;
  return v_plan;
end;
$$;

revoke execute on function public.create_fee_plan_in(uuid, uuid, bigint, bigint, bigint, text)
  from public, anon, authenticated;

create or replace function public.create_fee_plan(
  p_student uuid,
  p_discount bigint default 0,
  p_scholarship bigint default 0,
  p_opening_due bigint default 0,
  p_note text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_batch uuid;
begin
  select e.batch_id into v_batch
  from public.enrolments e where e.student_id = p_student and e.status = 'active';
  return public.create_fee_plan_in(p_student, v_batch, p_discount, p_scholarship, p_opening_due, p_note);
end;
$$;

-- promote_students: from 20261214002300_carried_fee_debt.sql; a target
-- batch that starts later is a scheduled move (counted as 'scheduled').
create or replace function public.promote_students(p_from_batch uuid, p_to_year uuid, p_moves jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_batch public.batches;
  v_from public.academic_years;
  v_to public.academic_years;
  m jsonb;
  v_student uuid;
  v_action text;
  v_target public.batches;
  v_enrolment public.enrolments;
  v_end date;
  v_start date;
  v_fees boolean;
  v_opening bigint;
  v_old_plan uuid;
  v_new_plan uuid;
  v_counts jsonb := '{"promoted":0,"repeated":0,"left":0,"scheduled":0,"fee_plans":0,"fee_plans_missing":0}';
begin
  select * into v_batch from public.batches b where b.id = p_from_batch for update;
  if v_batch.id is null or not public.can_act('academics', v_batch.branch_id) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select * into v_from from public.academic_years y where y.id = v_batch.academic_year_id;
  select * into v_to from public.academic_years y where y.id = p_to_year;
  if v_to.id is null or v_to.starts_on <= v_from.starts_on then
    raise exception 'pick a later year' using errcode = '23514', hint = 'rollover_years';
  end if;
  if jsonb_typeof(p_moves) is distinct from 'array'
     or jsonb_array_length(p_moves) not between 1 and 500
     or (select count(distinct x ->> 'student_id') from jsonb_array_elements(p_moves) x)
        <> jsonb_array_length(p_moves) then
    raise exception 'bad moves' using errcode = '23514', hint = 'promotion';
  end if;
  v_fees := public.can_act('fees', v_batch.branch_id);

  for m in select value from jsonb_array_elements(p_moves) loop
    v_student := (m ->> 'student_id')::uuid;
    v_action := m ->> 'action';
    select * into v_enrolment from public.enrolments e
    where e.student_id = v_student and e.batch_id = p_from_batch and e.status = 'active'
    for update;
    if v_enrolment.id is null or v_action is null
       or v_action not in ('promote', 'repeat', 'leave') then
      raise exception 'bad move' using errcode = '23514', hint = 'promotion';
    end if;
    if exists (select 1 from public.scheduled_moves sm
               where sm.enrolment_id = v_enrolment.id and sm.applied_at is null) then
      raise exception 'already scheduled' using errcode = '23514', hint = 'promotion';
    end if;
    if v_action <> 'leave' then
      select * into v_target from public.batches b where b.id = (m ->> 'batch_id')::uuid;
      if v_target.id is null or v_target.academic_year_id <> p_to_year
         or v_target.branch_id <> v_batch.branch_id or not v_target.is_active then
        raise exception 'bad target batch' using errcode = '23514', hint = 'promotion_batch';
      end if;
    end if;

    if v_action <> 'leave' then
      v_start := greatest(public.today_ist(), public.batch_starts_on(v_target.id));
    end if;

    if v_action <> 'leave' and v_start > public.today_ist() then
      -- The new batch starts later: the student stays until then.
      insert into public.scheduled_moves (enrolment_id, student_id, to_batch_id, starts_on, created_by)
      values (v_enrolment.id, v_student, v_target.id, v_start, public.current_user_id());
      v_counts := jsonb_set(v_counts, '{scheduled}', to_jsonb((v_counts ->> 'scheduled')::int + 1));
    else
      v_end := greatest(v_enrolment.starts_on, least(public.today_ist(), v_from.ends_on));
      update public.enrolments
      set status = case when v_action = 'leave' then 'left' else 'completed' end, ends_on = v_end
      where id = v_enrolment.id;

      if v_action = 'leave' then
        v_counts := jsonb_set(v_counts, '{left}', to_jsonb((v_counts ->> 'left')::int + 1));
        continue;
      end if;
      insert into public.enrolments (student_id, batch_id, starts_on)
      values (v_student, v_target.id, v_start);
    end if;
    if v_action = 'promote' then
      v_counts := jsonb_set(v_counts, '{promoted}', to_jsonb((v_counts ->> 'promoted')::int + 1));
    else
      v_counts := jsonb_set(v_counts, '{repeated}', to_jsonb((v_counts ->> 'repeated')::int + 1));
    end if;

    -- The new year's fee plan, carrying last year's unpaid balance.
    if not exists (select 1 from public.fee_plans fp
                   where fp.student_id = v_student and fp.academic_year_id = p_to_year) then
      if v_fees and exists (select 1 from public.batch_fees bf where bf.batch_id = v_target.id) then
        v_old_plan := null;
        v_opening := 0;
        select fp.id, coalesce(greatest(t.outstanding_paise, 0), 0) into v_old_plan, v_opening
        from public.fee_plans fp, lateral public.fee_plan_totals(fp.id) t
        where fp.student_id = v_student and fp.academic_year_id = v_from.id;
        v_new_plan := public.create_fee_plan_in(v_student, v_target.id, 0, 0, coalesce(v_opening, 0),
          left('Promoted from ' || v_batch.name || ' (' || v_from.label || ')', 300));
        if coalesce(v_opening, 0) > 0 then
          update public.fee_plans set carried_from_plan_id = v_old_plan where id = v_new_plan;
          insert into public.fee_adjustments (plan_id, kind, amount_paise, reason, created_by,
                                              carried_to_plan_id)
          values (v_old_plan, 'carried_forward', v_opening,
                  left('Carried forward to ' || v_to.label || ' (' || v_target.name || ')', 300),
                  public.current_user_id(), v_new_plan);
        end if;
        v_counts := jsonb_set(v_counts, '{fee_plans}', to_jsonb((v_counts ->> 'fee_plans')::int + 1));
      else
        v_counts := jsonb_set(v_counts, '{fee_plans_missing}',
                              to_jsonb((v_counts ->> 'fee_plans_missing')::int + 1));
      end if;
    end if;
  end loop;
  return v_counts;
end;
$$;

-- promotion_candidates: from 20261213000900_promotion_next_class.sql;
-- students with a scheduled move are not listed again.
create or replace function public.promotion_candidates(p_batch uuid, p_to_year uuid)
returns table (
  student_id uuid,
  full_name text,
  admission_no text,
  outstanding_paise bigint,
  next_batch_id uuid,
  same_batch_id uuid
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_batch public.batches;
  v_class public.classes;
  v_next uuid;
  v_same uuid;
  v_fees boolean;
begin
  select * into v_batch from public.batches b where b.id = p_batch;
  if v_batch.id is null or not public.can_act('academics', v_batch.branch_id) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select * into v_class from public.classes c where c.id = v_batch.class_id;
  v_fees := public.can_act('fees', v_batch.branch_id);

  select b.id into v_next
  from public.batches b join public.classes c on c.id = b.class_id
  where b.branch_id = v_batch.branch_id and b.academic_year_id = p_to_year and b.is_active
    -- Classes are ordered by their sort order, then the number in the name.
    and (c.sort_order, coalesce(substring(c.name from '[0-9]+')::int, 0))
        > (v_class.sort_order, coalesce(substring(v_class.name from '[0-9]+')::int, 0))
  order by c.sort_order, coalesce(substring(c.name from '[0-9]+')::int, 0), c.name,
           (b.board_id = v_batch.board_id) desc, (b.medium_id = v_batch.medium_id) desc,
           (b.shift = v_batch.shift) desc, b.name
  limit 1;

  select b.id into v_same
  from public.batches b
  where b.branch_id = v_batch.branch_id and b.academic_year_id = p_to_year and b.is_active
    and b.class_id = v_batch.class_id
  order by (lower(b.name) = lower(v_batch.name)) desc,
           (b.board_id = v_batch.board_id) desc, (b.medium_id = v_batch.medium_id) desc,
           (b.shift = v_batch.shift) desc, b.name
  limit 1;

  return query
    select e.student_id, pr.full_name, s.admission_no,
           case when v_fees then (
             select greatest(t.outstanding_paise, 0) from public.fee_plans fp,
                    lateral public.fee_plan_totals(fp.id) t
             where fp.student_id = e.student_id and fp.academic_year_id = v_batch.academic_year_id
           ) end,
           v_next, v_same
    from public.enrolments e
    join public.students s on s.id = e.student_id
    join public.profiles pr on pr.id = e.student_id
    where e.batch_id = p_batch and e.status = 'active'
      and not exists (select 1 from public.scheduled_moves sm
                      where sm.enrolment_id = e.id and sm.applied_at is null)
    order by pr.full_name, s.admission_no;
end;
$$;

-- promotion_batches: a scheduled move counts as moved.
create or replace function public.promotion_batches(p_branch uuid, p_year uuid)
returns table (
  batch_id uuid,
  name text,
  class_name text,
  active integer,
  moved integer
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  if not public.can_act('academics', p_branch) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return query
    select b.id, b.name, c.name,
           (select count(*)::int from public.enrolments e
            where e.batch_id = b.id and e.status = 'active'
              and not exists (select 1 from public.scheduled_moves sm
                              where sm.enrolment_id = e.id and sm.applied_at is null)),
           (select count(*)::int from public.enrolments e
            where e.batch_id = b.id
              and (e.status in ('completed', 'left')
                   or exists (select 1 from public.scheduled_moves sm
                              where sm.enrolment_id = e.id and sm.applied_at is null)))
    from public.batches b
    join public.classes c on c.id = b.class_id
    where b.branch_id = p_branch and b.academic_year_id = p_year
    order by c.sort_order, c.name, b.name;
end;
$$;
