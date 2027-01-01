-- End-to-end test round 4 (2027-01-01).
-- R4-1: attendance_select evaluated my_role() and current_user_id() per row,
-- so a student's plain read of attendance hit the 8 s timeout. Wrapping the
-- calls in (select ...) makes Postgres run them once per query.
alter policy attendance_select on public.attendance
  using (
    (student_id = (select public.current_user_id()) and (select public.my_role()) = 'student')
    or (select public.my_role()) = 'super_admin'
    or ((select public.my_role()) = 'admin' and branch_id = any ((select public.my_branches())::uuid[]))
    or (
      (select public.my_role()) = 'teacher'
      and exists (
        select 1 from public.lectures l
        where l.id = lecture_id
          and public.can_see_lecture(l.branch_id, l.batch_id, l.subject_id, l.teacher_id)
      )
    )
  );

-- R4-3: installments dated before the plan is made now fall due that day.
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

  -- An installment whose date has passed falls due on the day the plan is
  -- made (R4-3): a student admitted mid-year is not overdue on day one.
  insert into public.fee_installments (plan_id, seq, amount_paise, due_on) values
    (v_plan, 1, v_fee.installment_1_paise, greatest(v_fee.installment_1_due_on, public.today_ist())),
    (v_plan, 2, v_fee.installment_2_paise, greatest(v_fee.installment_2_due_on, public.today_ist()));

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
