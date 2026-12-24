-- Unit 35a: year rollover and promotion. See context/specs/35-year-rollover.md.
--   * The SuperAdmin copies a year's setup into the next: every batch
--     (same name, class, board, medium, shift) with its subjects and its
--     fee (due dates moved on by the years between). Batches already in
--     the new year by that name are left alone, so it can be run again.
--   * Promotion, per batch (Academics Admins of the branch, SuperAdmin):
--     each active student is promoted to a batch of the new year, repeats
--     in one, or leaves. The old enrolment is closed (completed or left),
--     the new one opened. With the Fees switch and a fee on the new batch,
--     the new year's fee plan is made with last year's unpaid balance as
--     its opening due.
--   * Teacher assignments and timetables are not copied (made fresh).

-- ---------------------------------------------------------------------
-- 1. Copying a year's setup
-- ---------------------------------------------------------------------

create or replace function public.copy_year_setup(p_from uuid, p_to uuid, p_branch uuid default null)
returns table (
  branch_id uuid,
  branch_name text,
  batches_copied integer,
  batches_skipped integer,
  subjects_copied integer,
  fees_copied integer
)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_from public.academic_years;
  v_to public.academic_years;
  v_years integer;
  v_branch record;
  v_batch public.batches;
  v_new uuid;
  v_copied integer;
  v_skipped integer;
  v_subjects integer;
  v_fees integer;
  v_n integer;
begin
  if public.my_role() is distinct from 'super_admin' then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select * into v_from from public.academic_years y where y.id = p_from;
  select * into v_to from public.academic_years y where y.id = p_to;
  if v_from.id is null or v_to.id is null or v_to.starts_on <= v_from.starts_on then
    raise exception 'pick an earlier and a later year' using errcode = '23514', hint = 'rollover_years';
  end if;
  v_years := extract(year from v_to.starts_on)::int - extract(year from v_from.starts_on)::int;

  for v_branch in
    select b.id, b.name from public.branches b
    where (p_branch is null or b.id = p_branch)
      and exists (select 1 from public.batches x where x.branch_id = b.id and x.academic_year_id = p_from)
    order by b.name
  loop
    v_copied := 0; v_skipped := 0; v_subjects := 0; v_fees := 0;
    for v_batch in
      select * from public.batches x
      where x.branch_id = v_branch.id and x.academic_year_id = p_from
      order by x.name
    loop
      if exists (select 1 from public.batches x
                 where x.branch_id = v_branch.id and x.academic_year_id = p_to
                   and lower(btrim(x.name)) = lower(btrim(v_batch.name))) then
        v_skipped := v_skipped + 1;
        continue;
      end if;
      insert into public.batches (branch_id, academic_year_id, class_id, board_id, medium_id, shift,
                                  name, is_active)
      values (v_branch.id, p_to, v_batch.class_id, v_batch.board_id, v_batch.medium_id,
              v_batch.shift, v_batch.name, v_batch.is_active)
      returning id into v_new;
      v_copied := v_copied + 1;

      insert into public.batch_subjects (batch_id, subject_id)
      select v_new, bs.subject_id from public.batch_subjects bs
      join public.subjects s on s.id = bs.subject_id and s.is_active
      where bs.batch_id = v_batch.id;
      get diagnostics v_n = row_count;
      v_subjects := v_subjects + v_n;

      insert into public.batch_fees (batch_id, installment_1_paise, installment_1_due_on,
                                     installment_2_paise, installment_2_due_on)
      select v_new, bf.installment_1_paise,
             (bf.installment_1_due_on + make_interval(years => v_years))::date,
             bf.installment_2_paise,
             (bf.installment_2_due_on + make_interval(years => v_years))::date
      from public.batch_fees bf where bf.batch_id = v_batch.id;
      get diagnostics v_n = row_count;
      v_fees := v_fees + v_n;
    end loop;
    return query select v_branch.id, v_branch.name, v_copied, v_skipped, v_subjects, v_fees;
  end loop;
end;
$$;

revoke execute on function public.copy_year_setup(uuid, uuid, uuid) from public, anon;
grant execute on function public.copy_year_setup(uuid, uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------
-- 2. Promotion
-- ---------------------------------------------------------------------

-- The batches of a year in a branch, with how many students are still
-- active in each and how many have moved on.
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
            where e.batch_id = b.id and e.status = 'active'),
           (select count(*)::int from public.enrolments e
            where e.batch_id = b.id and e.status in ('completed', 'left'))
    from public.batches b
    join public.classes c on c.id = b.class_id
    where b.branch_id = p_branch and b.academic_year_id = p_year
    order by c.sort_order, c.name, b.name;
end;
$$;

-- The active students of a batch, with last year's unpaid balance (Fees
-- staff only) and the suggested batches of the new year: the next class
-- (same board, medium and shift) and the same class (to repeat).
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
    and b.board_id = v_batch.board_id and b.medium_id = v_batch.medium_id
    and b.shift = v_batch.shift
    -- Classes are ordered by their sort order, then the number in the name.
    and (c.sort_order, coalesce(substring(c.name from '[0-9]+')::int, 0))
        > (v_class.sort_order, coalesce(substring(v_class.name from '[0-9]+')::int, 0))
  order by c.sort_order, coalesce(substring(c.name from '[0-9]+')::int, 0), c.name, b.name
  limit 1;

  select b.id into v_same
  from public.batches b
  where b.branch_id = v_batch.branch_id and b.academic_year_id = p_to_year and b.is_active
    and b.class_id = v_batch.class_id and b.board_id = v_batch.board_id
    and b.medium_id = v_batch.medium_id and b.shift = v_batch.shift
  order by (lower(b.name) = lower(v_batch.name)) desc, b.name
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
    order by pr.full_name, s.admission_no;
end;
$$;

-- Moves the students of a batch into the new year. p_moves is a JSON
-- array of {student_id, action: promote | repeat | leave, batch_id (for
-- promote and repeat)}; every student must be active in p_from_batch.
-- Returns {promoted, repeated, left, fee_plans, fee_plans_missing}.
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
  v_counts jsonb := '{"promoted":0,"repeated":0,"left":0,"fee_plans":0,"fee_plans_missing":0}';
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
  v_start := greatest(current_date, v_to.starts_on);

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
    if v_action <> 'leave' then
      select * into v_target from public.batches b where b.id = (m ->> 'batch_id')::uuid;
      if v_target.id is null or v_target.academic_year_id <> p_to_year
         or v_target.branch_id <> v_batch.branch_id or not v_target.is_active then
        raise exception 'bad target batch' using errcode = '23514', hint = 'promotion_batch';
      end if;
    end if;

    v_end := greatest(v_enrolment.starts_on, least(current_date, v_from.ends_on));
    update public.enrolments
    set status = case when v_action = 'leave' then 'left' else 'completed' end, ends_on = v_end
    where id = v_enrolment.id;

    if v_action = 'leave' then
      v_counts := jsonb_set(v_counts, '{left}', to_jsonb((v_counts ->> 'left')::int + 1));
      continue;
    end if;
    insert into public.enrolments (student_id, batch_id, starts_on)
    values (v_student, v_target.id, v_start);
    if v_action = 'promote' then
      v_counts := jsonb_set(v_counts, '{promoted}', to_jsonb((v_counts ->> 'promoted')::int + 1));
    else
      v_counts := jsonb_set(v_counts, '{repeated}', to_jsonb((v_counts ->> 'repeated')::int + 1));
    end if;

    -- The new year's fee plan, carrying last year's unpaid balance.
    if v_fees and not exists (select 1 from public.fee_plans fp
                              where fp.student_id = v_student and fp.academic_year_id = p_to_year) then
      if exists (select 1 from public.batch_fees bf where bf.batch_id = v_target.id) then
        select coalesce(greatest(t.outstanding_paise, 0), 0) into v_opening
        from public.fee_plans fp, lateral public.fee_plan_totals(fp.id) t
        where fp.student_id = v_student and fp.academic_year_id = v_from.id;
        perform public.create_fee_plan(v_student, 0, 0, coalesce(v_opening, 0),
          left('Promoted from ' || v_batch.name || ' (' || v_from.label || ')', 300));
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

revoke execute on function public.promotion_batches(uuid, uuid) from public, anon;
revoke execute on function public.promotion_candidates(uuid, uuid) from public, anon;
revoke execute on function public.promote_students(uuid, uuid, jsonb) from public, anon;
grant execute on function public.promotion_batches(uuid, uuid) to authenticated;
grant execute on function public.promotion_candidates(uuid, uuid) to authenticated;
grant execute on function public.promote_students(uuid, uuid, jsonb) to authenticated;
