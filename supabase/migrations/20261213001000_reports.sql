-- Unit 36: reports. Four read-only reports for the Reports screen and the
-- export-report Edge Function (which calls them as the signed-in user, so
-- the same rights apply to exports):
--   report_fee_collection  payments and reversals in a period
--   report_dues            students with money due, for a year
--   report_attendance      per student and batch, in a period
--   report_class_performance  per published exam and subject, for a year
-- Who: the SuperAdmin (one branch, or all with p_branch null) and Admins
-- with the Reports switch for their branch; the two money reports also
-- need the Fees switch. Periods are at most 366 days (hint report_range).

-- Raises unless the caller may run a report for p_branch (null = every
-- branch, SuperAdmin only).
create or replace function public.check_report_access(p_branch uuid, p_fees boolean)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_branch is null then
    if coalesce(public.my_role(), '') <> 'super_admin' then
      raise exception 'not allowed' using errcode = '42501';
    end if;
    return;
  end if;
  if not public.can_act('reports', p_branch)
     or (p_fees and not public.can_act('fees', p_branch)) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
end;
$$;

revoke execute on function public.check_report_access(uuid, boolean) from public, anon, authenticated;

create or replace function public.check_report_range(p_from date, p_to date)
returns void
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 366 then
    raise exception 'bad period' using errcode = '23514', hint = 'report_range';
  end if;
end;
$$;

revoke execute on function public.check_report_range(date, date) from public, anon, authenticated;

-- The year a report is for: the one given, or the current one.
create or replace function public.report_year(p_year uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(p_year, (select y.id from public.academic_years y where y.is_current limit 1));
$$;

revoke execute on function public.report_year(uuid) from public, anon, authenticated;

-- Payments (positive) and reversals (negative) received from p_from to
-- p_to, oldest first.
create or replace function public.report_fee_collection(p_branch uuid, p_from date, p_to date)
returns table (
  paid_on date,
  branch_name text,
  receipt_number text,
  full_name text,
  admission_no text,
  batch_name text,
  mode text,
  reference text,
  amount_paise bigint,
  received_by text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  perform public.check_report_access(p_branch, true);
  perform public.check_report_range(p_from, p_to);
  return query
    select p.paid_on, br.name, r.number, pr.full_name, s.admission_no, b.name,
           p.mode, p.reference, p.amount_paise, rb.full_name
    from public.payments p
    join public.fee_plans fp on fp.id = p.plan_id
    join public.batches b on b.id = fp.batch_id
    join public.branches br on br.id = p.branch_id
    join public.profiles pr on pr.id = p.student_id
    join public.students s on s.id = p.student_id
    left join public.receipts r on r.payment_id = p.id
    left join public.profiles rb on rb.id = p.received_by
    where (p_branch is null or p.branch_id = p_branch)
      and p.paid_on between p_from and p_to
    order by p.paid_on, p.created_at;
end;
$$;

revoke execute on function public.report_fee_collection(uuid, date, date) from public, anon;
grant execute on function public.report_fee_collection(uuid, date, date) to authenticated;

-- Students of a year (default the current one) who still owe money,
-- most due now first.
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
  overdue_days integer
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
            from public.fee_installment_status(fp.id) st where st.status = 'overdue')
    from public.fee_plans fp
    join public.branches br on br.id = fp.branch_id
    join public.batches b on b.id = fp.batch_id
    join public.profiles pr on pr.id = fp.student_id
    join public.students s on s.id = fp.student_id
    cross join lateral public.fee_plan_totals(fp.id) t
    where (p_branch is null or fp.branch_id = p_branch)
      and fp.academic_year_id = v_year
      and pr.deleted_at is null
      and t.outstanding_paise > 0
    order by greatest(t.due_now_paise, 0) desc, t.outstanding_paise desc, lower(pr.full_name);
end;
$$;

revoke execute on function public.report_dues(uuid, uuid) from public, anon;
grant execute on function public.report_dues(uuid, uuid) to authenticated;

-- Attendance per student and batch for lectures held from p_from to
-- p_to (India dates). Late counts as attended.
create or replace function public.report_attendance(p_branch uuid, p_from date, p_to date)
returns table (
  branch_name text,
  batch_name text,
  full_name text,
  admission_no text,
  lectures integer,
  present integer,
  late integer,
  absent integer,
  percent numeric
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  perform public.check_report_access(p_branch, false);
  perform public.check_report_range(p_from, p_to);
  return query
    select br.name, b.name, pr.full_name, s.admission_no,
           count(*)::int,
           count(*) filter (where a.status = 'present')::int,
           count(*) filter (where a.status = 'late')::int,
           count(*) filter (where a.status = 'absent')::int,
           round(100.0 * count(*) filter (where a.status <> 'absent') / count(*), 1)
    from public.attendance a
    join public.lectures l on l.id = a.lecture_id
    join public.batches b on b.id = a.batch_id
    join public.branches br on br.id = a.branch_id
    join public.profiles pr on pr.id = a.student_id
    join public.students s on s.id = a.student_id
    where (p_branch is null or a.branch_id = p_branch)
      and (l.starts_at at time zone 'Asia/Kolkata')::date between p_from and p_to
      and l.status = 'scheduled'
    group by br.name, b.name, pr.full_name, s.admission_no, a.student_id
    order by br.name, b.name, lower(pr.full_name);
end;
$$;

revoke execute on function public.report_attendance(uuid, date, date) from public, anon;
grant execute on function public.report_attendance(uuid, date, date) to authenticated;

-- Per published exam and subject of a year (default the current one):
-- who sat it, the average, highest and lowest (as % of the maximum) and
-- the pass rate among those who sat it.
create or replace function public.report_class_performance(p_branch uuid, p_year uuid default null)
returns table (
  branch_name text,
  batch_name text,
  exam_name text,
  starts_on date,
  subject_name text,
  max_marks integer,
  appeared integer,
  absent integer,
  average_percent numeric,
  highest_percent numeric,
  lowest_percent numeric,
  pass_percent numeric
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
  perform public.check_report_access(p_branch, false);
  return query
    select br.name, b.name, e.name, e.starts_on, su.name, es.max_marks,
           count(m.marks)::int,
           count(*) filter (where m.absent)::int,
           round(100.0 * avg(m.marks) / es.max_marks, 1),
           round(100.0 * max(m.marks) / es.max_marks, 1),
           round(100.0 * min(m.marks) / es.max_marks, 1),
           case when count(m.marks) > 0 then
             round(100.0 * count(*) filter (where m.marks >= es.pass_marks) / count(m.marks), 1)
           end
    from public.exams e
    join public.exam_subjects es on es.exam_id = e.id
    join public.subjects su on su.id = es.subject_id
    join public.batches b on b.id = e.batch_id
    join public.branches br on br.id = e.branch_id
    left join public.exam_marks m on m.exam_subject_id = es.id
    where (p_branch is null or e.branch_id = p_branch)
      and e.academic_year_id = v_year
      and e.deleted_at is null
      and e.results_published_at is not null
    group by br.name, b.name, e.id, e.name, e.starts_on, su.name, es.id, es.max_marks, es.position
    order by br.name, b.name, e.starts_on, e.name, es.position;
end;
$$;

revoke execute on function public.report_class_performance(uuid, uuid) from public, anon;
grant execute on function public.report_class_performance(uuid, uuid) to authenticated;
