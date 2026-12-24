-- Owner decision (2026-12-14), audit F05: last year's unpaid fee moves to
-- the new plan once, and stays traceable.
--   * Promotion makes the new plan with the unpaid balance as its opening
--     due (as before) and writes a 'carried_forward' entry on the old
--     plan for the same amount, so the old plan no longer counts it.
--     Dues, the dashboard and reminders then count the debt once.
--   * The new plan records which plan the debt came from; the old entry
--     records where it went. The Dues report shows the carried amount, so
--     last year's year-end dues = outstanding + carried.

alter table public.fee_adjustments drop constraint fee_adjustments_kind_check;
alter table public.fee_adjustments add constraint fee_adjustments_kind_check
  check (kind in ('discount', 'scholarship', 'fine', 'waiver', 'carried_forward'));
alter table public.fee_adjustments
  add column carried_to_plan_id uuid references public.fee_plans (id) on delete restrict,
  add constraint fee_adjustments_carried_check
    check ((kind = 'carried_forward') = (carried_to_plan_id is not null));
create index fee_adjustments_carried_to_plan_id_idx on public.fee_adjustments (carried_to_plan_id);

alter table public.fee_plans
  add column carried_from_plan_id uuid references public.fee_plans (id) on delete restrict;
create index fee_plans_carried_from_plan_id_idx on public.fee_plans (carried_from_plan_id);
comment on column public.fee_plans.carried_from_plan_id is
  'The earlier plan whose unpaid balance is this plan''s opening due.';

-- fee_plan_totals: from 20261211000800_fees.sql, plus carried_paise (moved
-- to a later plan), which no longer counts as due here.
drop function public.fee_plan_totals(uuid);
create function public.fee_plan_totals(p_plan uuid)
returns table (
  opening_paise bigint,
  installments_paise bigint,
  installments_due_paise bigint,
  fines_paise bigint,
  discounts_paise bigint,
  scholarships_paise bigint,
  waivers_paise bigint,
  paid_paise bigint,
  refunded_paise bigint,
  due_now_paise bigint,
  outstanding_paise bigint,
  carried_paise bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  with p as (select * from public.fee_plans where id = p_plan),
  i as (
    select coalesce(sum(amount_paise), 0)::bigint as total,
           coalesce(sum(amount_paise) filter (where due_on <= public.today_ist()), 0)::bigint as due
    from public.fee_installments where plan_id = p_plan
  ),
  a as (
    select coalesce(sum(amount_paise) filter (where kind = 'fine'), 0)::bigint as fines,
           coalesce(sum(amount_paise) filter (where kind = 'discount'), 0)::bigint as discounts,
           coalesce(sum(amount_paise) filter (where kind = 'scholarship'), 0)::bigint as scholarships,
           coalesce(sum(amount_paise) filter (where kind = 'waiver'), 0)::bigint as waivers,
           coalesce(sum(amount_paise) filter (where kind = 'carried_forward'), 0)::bigint as carried
    from public.fee_adjustments where plan_id = p_plan
  ),
  m as (
    select (select coalesce(sum(amount_paise), 0) from public.payments where plan_id = p_plan)::bigint as paid,
           (select coalesce(sum(amount_paise), 0) from public.refunds where plan_id = p_plan)::bigint as refunded
  )
  select p.opening_due_paise, i.total, i.due, a.fines, a.discounts, a.scholarships, a.waivers,
         m.paid, m.refunded,
         i.due + p.opening_due_paise + a.fines - a.discounts - a.scholarships - a.waivers - a.carried
           - m.paid + m.refunded,
         i.total + p.opening_due_paise + a.fines - a.discounts - a.scholarships - a.waivers - a.carried
           - m.paid + m.refunded,
         a.carried
  from p, i, a, m;
$$;

revoke execute on function public.fee_plan_totals(uuid) from public, anon, authenticated;

-- promote_students: from 20261214000900_promotion_fee_handoff.sql; the carry
-- is written on both plans.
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
    if not exists (select 1 from public.fee_plans fp
                   where fp.student_id = v_student and fp.academic_year_id = p_to_year) then
      if v_fees and exists (select 1 from public.batch_fees bf where bf.batch_id = v_target.id) then
        v_old_plan := null;
        v_opening := 0;
        select fp.id, coalesce(greatest(t.outstanding_paise, 0), 0) into v_old_plan, v_opening
        from public.fee_plans fp, lateral public.fee_plan_totals(fp.id) t
        where fp.student_id = v_student and fp.academic_year_id = v_from.id;
        v_new_plan := public.create_fee_plan(v_student, 0, 0, coalesce(v_opening, 0),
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

-- report_dues: from 20261213001000_reports.sql, plus the amount carried to
-- next year (plans with only a carried amount are listed too).
drop function public.report_dues(uuid, uuid);
create or replace function public.report_dues(p_branch uuid, p_year uuid default null)
returns table (
  branch_name text,
  full_name text,
  admission_no text,
  batch_name text,
  parent_phone text,
  total_paise bigint,
  paid_paise bigint,
  due_now_paise bigint,
  outstanding_paise bigint,
  overdue_days integer,
  carried_paise bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_year uuid := public.report_year(p_year);
begin
  perform public.check_report_access(p_branch, true);
  return query
    select br.name, pr.full_name, s.admission_no, b.name, s.parent_phone,
           t.installments_paise + t.opening_paise + t.fines_paise
             - t.discounts_paise - t.scholarships_paise - t.waivers_paise,
           t.paid_paise - t.refunded_paise,
           greatest(t.due_now_paise, 0), t.outstanding_paise,
           (select (public.today_ist() - min(st.due_on))::int
            from public.fee_installment_status(fp.id) st where st.status = 'overdue'),
           t.carried_paise
    from public.fee_plans fp
    join public.branches br on br.id = fp.branch_id
    join public.batches b on b.id = fp.batch_id
    join public.profiles pr on pr.id = fp.student_id
    join public.students s on s.id = fp.student_id
    cross join lateral public.fee_plan_totals(fp.id) t
    where (p_branch is null or fp.branch_id = p_branch)
      and fp.academic_year_id = v_year
      and pr.deleted_at is null
      and (t.outstanding_paise > 0 or t.carried_paise > 0)
    order by greatest(t.due_now_paise, 0) desc, t.outstanding_paise desc, lower(pr.full_name);
end;
$$;

revoke execute on function public.report_dues(uuid, uuid) from public, anon;
grant execute on function public.report_dues(uuid, uuid) to authenticated;

-- fee_installment_status: from 20261211000800_fees.sql; a carried amount
-- settles installments like a waiver (no overdue, no late fine).
create or replace function public.fee_installment_status(p_plan uuid)
returns table (
  installment_id uuid,
  seq smallint,
  amount_paise bigint,
  due_on date,
  covered_paise bigint,
  status text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  t record;
  v_left bigint;
  r record;
  v_cover bigint;
begin
  select * into t from public.fee_plan_totals(p_plan);
  v_left := t.discounts_paise + t.scholarships_paise + t.waivers_paise + t.carried_paise
            + t.paid_paise - t.refunded_paise
            - t.opening_paise;
  for r in
    select fi.id, fi.seq, fi.amount_paise, fi.due_on
    from public.fee_installments fi where fi.plan_id = p_plan order by fi.seq
  loop
    v_cover := least(greatest(v_left, 0), r.amount_paise);
    v_left := v_left - v_cover;
    installment_id := r.id;
    seq := r.seq;
    amount_paise := r.amount_paise;
    due_on := r.due_on;
    covered_paise := v_cover;
    status := case
      when v_cover >= r.amount_paise then 'paid'
      when r.due_on < public.today_ist() then 'overdue'
      when v_cover > 0 then 'part_paid'
      when r.due_on = public.today_ist() then 'due'
      else 'upcoming'
    end;
    return next;
  end loop;
end;
$$;
