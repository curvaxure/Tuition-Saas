-- Unit 23a: dashboards. See context/specs/23-dashboards.md.
--   * dashboard_overview(): today's numbers per branch (students,
--     lectures and attendance today, fees collected this month, dues now,
--     students overdue, open leave requests, posts waiting for approval).
--     Fee numbers only with the Fees switch; waiting posts only with the
--     Announcements switch.
--   * monthly_stats: one row per branch and month (students, attendance %,
--     collected, dues), filled by pg_cron each night for the current
--     month and once more on the 1st for the month that ended, so old
--     months never need recomputing. dashboard_trend() reads it.
--   * SuperAdmin: every branch (the app totals them); Admins: their branch.

-- ---------------------------------------------------------------------
-- 1. Monthly snapshot table (read only through the functions below)
-- ---------------------------------------------------------------------

create table public.monthly_stats (
  branch_id uuid not null references public.branches (id) on delete restrict,
  -- First day of the month.
  month date not null check (extract(day from month) = 1),
  academic_year_id uuid references public.academic_years (id) on delete restrict,
  students integer not null default 0 check (students >= 0),
  -- Present or late out of everything marked; null when nothing was marked.
  attendance_pct numeric(4, 1) check (attendance_pct between 0 and 100),
  -- Payments minus reversals and refunds dated in the month.
  collected_paise bigint not null default 0,
  -- Dues at the end of the month (null for months before Unit 23).
  pending_paise bigint check (pending_paise >= 0),
  updated_at timestamptz not null default now(),
  primary key (branch_id, month)
);

create index monthly_stats_academic_year_id_idx on public.monthly_stats (academic_year_id);

alter table public.monthly_stats enable row level security;
revoke all on table public.monthly_stats from anon, authenticated;

comment on table public.monthly_stats is
  'Dashboard trends: one row per branch and month. Written only by snapshot_month() (pg_cron).';

-- ---------------------------------------------------------------------
-- 2. Building blocks (internal)
-- ---------------------------------------------------------------------

-- Students with a place in the branch on a day (enrolment dates decide).
create or replace function public.stat_students(p_branch uuid, p_day date)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(distinct e.student_id)::int
  from public.enrolments e
  join public.profiles p on p.id = e.student_id
  where e.branch_id = p_branch
    and e.starts_on <= p_day
    and coalesce(e.ends_on, 'infinity'::date) >= p_day
    and p.deleted_at is null;
$$;

-- Present or late out of everything marked for lectures from p_from to
-- p_to (IST days); null when nothing was marked.
create or replace function public.stat_attendance(p_branch uuid, p_from date, p_to date)
returns numeric
language sql
stable
security definer
set search_path = ''
as $$
  select round(100.0 * count(*) filter (where a.status in ('present', 'late'))
               / nullif(count(*), 0), 1)
  from public.attendance a
  join public.lectures l on l.id = a.lecture_id
  where a.branch_id = p_branch
    and l.starts_at >= (p_from::timestamp at time zone 'Asia/Kolkata')
    and l.starts_at < ((p_to + 1)::timestamp at time zone 'Asia/Kolkata');
$$;

-- Money received from p_from to p_to: payments (reversals are negative)
-- minus refunds.
create or replace function public.stat_collected(p_branch uuid, p_from date, p_to date)
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select (coalesce((select sum(p.amount_paise) from public.payments p
                    where p.branch_id = p_branch and p.paid_on between p_from and p_to), 0)
        - coalesce((select sum(r.amount_paise) from public.refunds r
                    where r.branch_id = p_branch and r.refunded_on between p_from and p_to), 0))::bigint;
$$;

-- Dues now: what students owe today (paid-ahead plans count as zero),
-- for the plans the Fees screen lists.
create or replace function public.stat_pending(p_branch uuid)
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum(greatest(t.due_now_paise, 0)), 0)::bigint
  from public.fee_plans fp
  join public.academic_years y on y.id = fp.academic_year_id
  join public.profiles pr on pr.id = fp.student_id
  cross join lateral public.fee_plan_totals(fp.id) t
  where fp.branch_id = p_branch
    and y.ends_on >= public.today_ist() - 60
    and pr.deleted_at is null;
$$;

-- Students with an installment past due and not covered.
create or replace function public.stat_overdue(p_branch uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(distinct fp.student_id)::int
  from public.fee_plans fp
  join public.academic_years y on y.id = fp.academic_year_id
  join public.profiles pr on pr.id = fp.student_id
  where fp.branch_id = p_branch
    and y.ends_on >= public.today_ist() - 60
    and pr.deleted_at is null
    and exists (select 1 from public.fee_installment_status(fp.id) st where st.status = 'overdue');
$$;

revoke execute on function public.stat_students(uuid, date) from public, anon, authenticated;
revoke execute on function public.stat_attendance(uuid, date, date) from public, anon, authenticated;
revoke execute on function public.stat_collected(uuid, date, date) from public, anon, authenticated;
revoke execute on function public.stat_pending(uuid) from public, anon, authenticated;
revoke execute on function public.stat_overdue(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 3. Snapshots (pg_cron)
-- ---------------------------------------------------------------------

-- Writes one month for every branch: students on its last day (or today),
-- attendance and money in it. Dues can only be known now, so they are
-- written for the current month and for the month that just ended; an
-- older month keeps the dues it had.
create or replace function public.snapshot_month(p_month date)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date := public.today_ist();
  v_from date := date_trunc('month', p_month)::date;
  v_to date := (date_trunc('month', p_month) + interval '1 month - 1 day')::date;
  v_day date;
  v_count integer;
begin
  if v_from > v_today then
    return 0;
  end if;
  v_day := least(v_to, v_today);

  insert into public.monthly_stats as ms (branch_id, month, academic_year_id, students,
                                          attendance_pct, collected_paise, pending_paise, updated_at)
  select b.id, v_from,
         (select y.id from public.academic_years y
          where v_day between y.starts_on and y.ends_on
          order by y.starts_on desc limit 1),
         public.stat_students(b.id, v_day),
         public.stat_attendance(b.id, v_from, v_day),
         public.stat_collected(b.id, v_from, v_day),
         case when v_to >= v_today - 1 then public.stat_pending(b.id) end,
         now()
  from public.branches b
  on conflict (branch_id, month) do update
  set academic_year_id = excluded.academic_year_id,
      students = excluded.students,
      attendance_pct = excluded.attendance_pct,
      collected_paise = excluded.collected_paise,
      pending_paise = coalesce(excluded.pending_paise, ms.pending_paise),
      updated_at = now();
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- Nightly: the current month; on the 1st also the month that ended.
create or replace function public.snapshot_stats()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date := public.today_ist();
begin
  if extract(day from v_today) = 1 then
    perform public.snapshot_month(v_today - 1);
  end if;
  return public.snapshot_month(v_today);
end;
$$;

revoke execute on function public.snapshot_month(date) from public, anon, authenticated;
revoke execute on function public.snapshot_stats() from public, anon, authenticated;

-- 00:10 IST every night.
do $$
begin
  perform cron.schedule('snapshot-monthly-stats', '40 18 * * *', 'select public.snapshot_stats()');
end
$$;

-- Fill the months of the current academic year up to now (no dues for
-- past months: they cannot be worked out afterwards).
do $$
declare
  v_month date;
  v_start date := (select y.starts_on from public.academic_years y where y.is_current);
begin
  if v_start is null then
    return;
  end if;
  v_month := date_trunc('month', v_start)::date;
  while v_month <= public.today_ist() loop
    perform public.snapshot_month(v_month);
    v_month := (v_month + interval '1 month')::date;
  end loop;
end
$$;

-- ---------------------------------------------------------------------
-- 4. Reads
-- ---------------------------------------------------------------------

-- Today per branch the caller sees (p_branch null = all of them).
-- Fee numbers are null without the Fees switch; posts waiting are null
-- without the Announcements switch.
create or replace function public.dashboard_overview(p_branch uuid default null)
returns table (
  branch_id uuid,
  branch_name text,
  students integer,
  lectures_today integer,
  lectures_marked integer,
  lectures_unmarked integer,
  attendance_today numeric,
  collected_month_paise bigint,
  dues_paise bigint,
  overdue_students integer,
  open_leave integer,
  posts_waiting integer
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_today date := public.today_ist();
begin
  if coalesce(public.my_role(), '') not in ('super_admin', 'admin') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;

  return query
  with today as (
    select l.id, l.branch_id, l.ends_at,
           exists (select 1 from public.attendance a where a.lecture_id = l.id) as marked
    from public.lectures l
    where l.status = 'scheduled'
      and l.starts_at >= (v_today::timestamp at time zone 'Asia/Kolkata')
      and l.starts_at < ((v_today + 1)::timestamp at time zone 'Asia/Kolkata')
      and not public.lecture_on_holiday(l.batch_id, l.starts_at)
  )
  select b.id, b.name,
         public.stat_students(b.id, v_today),
         (select count(*)::int from today t where t.branch_id = b.id),
         (select count(*)::int from today t where t.branch_id = b.id and t.marked),
         (select count(*)::int from today t where t.branch_id = b.id and not t.marked and t.ends_at < now()),
         public.stat_attendance(b.id, v_today, v_today),
         case when public.can_act('fees', b.id)
              then public.stat_collected(b.id, date_trunc('month', v_today)::date, v_today) end,
         case when public.can_act('fees', b.id) then public.stat_pending(b.id) end,
         case when public.can_act('fees', b.id) then public.stat_overdue(b.id) end,
         (select count(*)::int from public.leave_requests lr
          where lr.branch_id = b.id and lr.status = 'pending'),
         case when public.can_act('announcements', b.id) then
           (select count(*)::int from public.announcements an
            where an.branch_id = b.id and an.status = 'pending' and an.deleted_at is null) end
  from public.branches b
  where b.id = any (public.my_branches())
    and b.is_active
    and (p_branch is null or b.id = p_branch)
  order by b.name;
end;
$$;

-- Trend per branch: the last 7 months ('month') or the last 5 academic
-- years ('year': students and dues at the year's last month, attendance
-- the average of its months, collected the sum).
create or replace function public.dashboard_trend(p_branch uuid default null, p_period text default 'month')
returns table (
  branch_id uuid,
  period_start date,
  label text,
  students integer,
  attendance_pct numeric,
  collected_paise bigint,
  pending_paise bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_today date := public.today_ist();
begin
  if coalesce(public.my_role(), '') not in ('super_admin', 'admin') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if p_period is null or p_period not in ('month', 'year') then
    raise exception 'bad period' using errcode = '22023';
  end if;

  if p_period = 'month' then
    return query
    select ms.branch_id, ms.month, to_char(ms.month, 'Mon YYYY'), ms.students, ms.attendance_pct,
           case when public.can_act('fees', ms.branch_id) then ms.collected_paise end,
           case when public.can_act('fees', ms.branch_id) then ms.pending_paise end
    from public.monthly_stats ms
    join public.branches b on b.id = ms.branch_id
    where ms.branch_id = any (public.my_branches())
      and b.is_active
      and (p_branch is null or ms.branch_id = p_branch)
      and ms.month >= (date_trunc('month', v_today) - interval '6 months')::date
      and ms.month <= v_today
    order by ms.month, ms.branch_id;
  else
    return query
    select ms.branch_id, y.starts_on, y.label,
           (array_agg(ms.students order by ms.month desc))[1],
           round(avg(ms.attendance_pct), 1),
           case when public.can_act('fees', ms.branch_id) then sum(ms.collected_paise)::bigint end,
           case when public.can_act('fees', ms.branch_id) then
             (array_agg(ms.pending_paise order by ms.month desc)
                filter (where ms.pending_paise is not null))[1] end
    from public.monthly_stats ms
    join public.academic_years y on y.id = ms.academic_year_id
    join public.branches b on b.id = ms.branch_id
    where ms.branch_id = any (public.my_branches())
      and b.is_active
      and (p_branch is null or ms.branch_id = p_branch)
      and y.starts_on > (v_today - interval '5 years')::date
      and y.starts_on <= v_today
    group by ms.branch_id, y.id, y.starts_on, y.label
    order by y.starts_on, ms.branch_id;
  end if;
end;
$$;

revoke execute on function public.dashboard_overview(uuid) from public, anon;
revoke execute on function public.dashboard_trend(uuid, text) from public, anon;
grant execute on function public.dashboard_overview(uuid) to authenticated;
grant execute on function public.dashboard_trend(uuid, text) to authenticated;
