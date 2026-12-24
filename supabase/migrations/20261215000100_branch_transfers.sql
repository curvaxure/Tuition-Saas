-- Branch transfer of a student (SuperAdmin; requirements doc: "Branch
-- transfer (student or teacher)", branch_transfers table). Teachers move
-- with the branch list on their Teachers page.
--
-- A transfer, in one transaction:
--   * closes the active enrolment ('transferred', ends the day before, or
--     the same day for a student who joined that day),
--     moves the student to the new branch and opens an enrolment in the
--     picked batch of the same year;
--   * moves the unpaid fee to a new plan at the new branch, the way
--     promotion carries last year's debt (owner decision F05): a
--     'carried_forward' entry on the old plan, which keeps its payments and
--     receipts; on the new plan, what is due now becomes the opening due and
--     installments not yet due keep their dates (so no second late fee);
--   * withdraws leave requests still waiting for dates from the transfer
--     on, and tells the student.
-- A year can now have one fee plan per branch.

alter table public.fee_plans drop constraint fee_plans_student_id_academic_year_id_key;
alter table public.fee_plans add constraint fee_plans_student_year_branch_key
  unique (student_id, academic_year_id, branch_id);

create table public.branch_transfers (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete restrict,
  from_branch_id uuid not null references public.branches (id) on delete restrict,
  to_branch_id uuid not null references public.branches (id) on delete restrict,
  from_batch_id uuid not null references public.batches (id) on delete restrict,
  to_batch_id uuid not null references public.batches (id) on delete restrict,
  academic_year_id uuid not null references public.academic_years (id) on delete restrict,
  transferred_on date not null,
  reason text check (reason is null or length(btrim(reason)) between 1 and 300),
  carried_paise bigint not null default 0 check (carried_paise >= 0),
  from_plan_id uuid references public.fee_plans (id) on delete restrict,
  to_plan_id uuid references public.fee_plans (id) on delete restrict,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint branch_transfers_branches_check check (from_branch_id <> to_branch_id)
);
comment on table public.branch_transfers is
  'A student''s move between branches. Written only by transfer_student().';
create index branch_transfers_student_id_idx on public.branch_transfers (student_id);
create index branch_transfers_from_branch_idx on public.branch_transfers (from_branch_id);
create index branch_transfers_to_branch_idx on public.branch_transfers (to_branch_id);
create index branch_transfers_from_batch_idx on public.branch_transfers (from_batch_id);
create index branch_transfers_to_batch_idx on public.branch_transfers (to_batch_id);
create index branch_transfers_year_idx on public.branch_transfers (academic_year_id);
create index branch_transfers_from_plan_idx on public.branch_transfers (from_plan_id);
create index branch_transfers_to_plan_idx on public.branch_transfers (to_plan_id);
create index branch_transfers_created_by_idx on public.branch_transfers (created_by);

alter table public.branch_transfers enable row level security;
-- The SuperAdmin, and Admins with the Accounts switch in either branch.
create policy branch_transfers_select on public.branch_transfers
  for select to authenticated
  using (public.can_act('accounts', from_branch_id) or public.can_act('accounts', to_branch_id));
grant select on table public.branch_transfers to authenticated;
create trigger branch_transfers_audit after insert or update or delete on public.branch_transfers
  for each row execute function public.audit_row();

-- What moves with the student: the unpaid fee of the year, split into what
-- is due now and installments not due yet (with their dates).
create or replace function public.transfer_fee_split(p_plan uuid)
returns table (carried_paise bigint, due_now_paise bigint, later jsonb)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_outstanding bigint;
  v_later jsonb := '[]'::jsonb;
  v_later_total bigint := 0;
  r record;
begin
  select greatest(t.outstanding_paise, 0) into v_outstanding from public.fee_plan_totals(p_plan) t;
  for r in
    select st.amount_paise - st.covered_paise as left_paise, st.due_on
    from public.fee_installment_status(p_plan) st
    where st.due_on > public.today_ist() and st.amount_paise > st.covered_paise
    order by st.seq
  loop
    v_later := v_later || jsonb_build_object('amount_paise', r.left_paise, 'due_on', r.due_on);
    v_later_total := v_later_total + r.left_paise;
  end loop;
  if v_later_total > v_outstanding then
    -- Paid ahead beyond the installments: nothing later is owed.
    v_later := '[]'::jsonb;
    v_later_total := 0;
  end if;
  carried_paise := coalesce(v_outstanding, 0);
  due_now_paise := coalesce(v_outstanding, 0) - v_later_total;
  later := v_later;
  return next;
end;
$$;
revoke execute on function public.transfer_fee_split(uuid) from public, anon, authenticated;

-- For the transfer form: where the student is and what fee would move.
create or replace function public.transfer_preview(p_student uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_enrolment public.enrolments;
  v_plan uuid;
  v_split record;
begin
  if public.my_role() is distinct from 'super_admin' then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  select * into v_enrolment from public.enrolments e
  where e.student_id = p_student and e.status = 'active';
  if v_enrolment.id is null then
    raise exception 'The student is not in a batch' using errcode = 'check_violation',
      hint = 'transfer_no_batch';
  end if;
  select fp.id into v_plan from public.fee_plans fp
  where fp.student_id = p_student and fp.academic_year_id = v_enrolment.academic_year_id
    and fp.branch_id = v_enrolment.branch_id;
  if v_plan is not null then
    select * into v_split from public.transfer_fee_split(v_plan);
  end if;
  return jsonb_build_object(
    'branch_id', v_enrolment.branch_id,
    'batch_id', v_enrolment.batch_id,
    'academic_year_id', v_enrolment.academic_year_id,
    'starts_on', v_enrolment.starts_on,
    'has_plan', v_plan is not null,
    'carried_paise', coalesce(v_split.carried_paise, 0),
    'due_now_paise', coalesce(v_split.due_now_paise, 0));
end;
$$;
revoke execute on function public.transfer_preview(uuid) from public, anon;
grant execute on function public.transfer_preview(uuid) to authenticated;

create or replace function public.transfer_student(
  p_student uuid,
  p_batch uuid,
  p_on date default null,
  p_reason text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_on date := coalesce(p_on, public.today_ist());
  v_profile public.profiles;
  v_old public.enrolments;
  v_to public.batches;
  v_year public.academic_years;
  v_old_plan uuid;
  v_new_plan uuid;
  v_split record;
  v_item jsonb;
  v_seq int := 0;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_to_name text;
  v_id uuid;
begin
  if public.my_role() is distinct from 'super_admin' then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if v_reason is not null and length(v_reason) > 300 then
    raise exception 'Reason is too long' using errcode = 'check_violation';
  end if;
  select * into v_profile from public.profiles p where p.id = p_student and p.role = 'student';
  if v_profile.id is null or v_profile.deleted_at is not null or not v_profile.is_active then
    raise exception 'Student not found' using errcode = 'no_data_found';
  end if;
  select * into v_old from public.enrolments e
  where e.student_id = p_student and e.status = 'active' for update;
  if v_old.id is null then
    raise exception 'The student is not in a batch' using errcode = 'check_violation',
      hint = 'transfer_no_batch';
  end if;
  select * into v_to from public.batches b where b.id = p_batch;
  if v_to.id is null then
    raise exception 'Batch not found' using errcode = 'no_data_found';
  end if;
  if v_to.branch_id = v_old.branch_id then
    raise exception 'Pick a batch in another branch' using errcode = 'check_violation',
      hint = 'transfer_same_branch';
  end if;
  if v_to.academic_year_id <> v_old.academic_year_id then
    raise exception 'Pick a batch of the same year' using errcode = 'check_violation',
      hint = 'transfer_other_year';
  end if;
  select * into v_year from public.academic_years y where y.id = v_old.academic_year_id;
  if v_on < v_old.starts_on or v_on > public.today_ist() or v_on > v_year.ends_on then
    raise exception 'Pick a date from when the student joined the batch, up to today'
      using errcode = 'check_violation', hint = 'transfer_date';
  end if;

  -- Enrolments: close in the old branch, then move, then open.
  update public.enrolments set status = 'transferred', ends_on = greatest(v_on - 1, v_old.starts_on)
  where id = v_old.id;
  update public.students set branch_id = v_to.branch_id where id = p_student;
  insert into public.enrolments (student_id, batch_id, starts_on) values (p_student, v_to.id, v_on);

  select br.name into v_to_name from public.branches br where br.id = v_to.branch_id;

  -- Fees: the unpaid amount moves to a plan at the new branch.
  select fp.id into v_old_plan from public.fee_plans fp
  where fp.student_id = p_student and fp.academic_year_id = v_old.academic_year_id
    and fp.branch_id = v_old.branch_id;
  if v_old_plan is not null then
    select * into v_split from public.transfer_fee_split(v_old_plan);
    insert into public.fee_plans (student_id, batch_id, opening_due_paise, created_by,
                                  carried_from_plan_id)
    values (p_student, v_to.id, v_split.due_now_paise, public.current_user_id(),
            case when v_split.carried_paise > 0 then v_old_plan end)
    returning id into v_new_plan;
    for v_item in select * from jsonb_array_elements(v_split.later) loop
      v_seq := v_seq + 1;
      insert into public.fee_installments (plan_id, seq, amount_paise, due_on)
      values (v_new_plan, v_seq, (v_item ->> 'amount_paise')::bigint, (v_item ->> 'due_on')::date);
    end loop;
    if v_split.carried_paise > 0 then
      insert into public.fee_adjustments (plan_id, kind, amount_paise, reason, created_by,
                                          carried_to_plan_id)
      values (v_old_plan, 'carried_forward', v_split.carried_paise,
              left('Moved with the student to ' || v_to_name || ' (' || v_to.name || ')', 300),
              public.current_user_id(), v_new_plan);
    end if;
  end if;

  update public.leave_requests set status = 'withdrawn'
  where student_id = p_student and status = 'pending' and to_date >= v_on;

  insert into public.branch_transfers (student_id, from_branch_id, to_branch_id, from_batch_id,
    to_batch_id, academic_year_id, transferred_on, reason, carried_paise, from_plan_id,
    to_plan_id, created_by)
  values (p_student, v_old.branch_id, v_to.branch_id, v_old.batch_id, v_to.id,
    v_old.academic_year_id, v_on, v_reason, coalesce(v_split.carried_paise, 0), v_old_plan,
    v_new_plan, public.current_user_id())
  returning id into v_id;

  perform public.notify(p_student, 'transfer', 'You have moved branch',
    'You are now in ' || v_to_name || ', batch ' || v_to.name || '. Your timetable has changed.',
    jsonb_build_object('screen', '/student/timetable'), v_to.branch_id, false);
  return v_id;
end;
$$;
revoke execute on function public.transfer_student(uuid, uuid, date, text) from public, anon;
grant execute on function public.transfer_student(uuid, uuid, date, text) to authenticated;

-- create_fee_plan_in: from 20261214002700_class_start_dates.sql; one plan
-- per branch and year.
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
      and fp.branch_id = v_branch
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

-- promote_students: from 20261214002700_class_start_dates.sql; reads the
-- plan of the student's current branch.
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
        where fp.student_id = v_student and fp.academic_year_id = v_from.id
        -- After a transfer the year has a plan per branch; the debt is on
        -- the plan of the branch the student is in now.
        order by (fp.branch_id = v_batch.branch_id) desc, fp.created_at desc
        limit 1;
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
