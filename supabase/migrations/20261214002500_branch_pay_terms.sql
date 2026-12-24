-- Owner decision (2026-12-14): pay terms per branch, from a month.
--   * Each branch's Admin (Teacher pay or Accounts switch) sets that
--     branch's pay model and rate for a teacher, effective from a month.
--     A month already closed in that branch cannot be changed.
--   * Without terms for a branch, the teacher's account defaults apply
--     (a fixed salary only in the branch they were added to first), as
--     before.
-- Audit F09: closing a month keeps the list of lectures it paid for;
-- the detail of a closed month reads that list, not the live one.

create table public.teacher_pay_terms (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.teachers (id) on delete restrict,
  branch_id uuid not null references public.branches (id) on delete restrict,
  effective_month date not null check (extract(day from effective_month) = 1),
  pay_model text not null check (pay_model in ('fixed_monthly', 'per_lecture', 'per_hour')),
  rate_paise bigint not null check (rate_paise between 0 and 100000000),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint teacher_pay_terms_month_key unique (teacher_id, branch_id, effective_month)
);

comment on table public.teacher_pay_terms is
  'A teacher''s pay model and rate in one branch from a month on. Written only by set_pay_terms().';

create index teacher_pay_terms_branch_id_idx on public.teacher_pay_terms (branch_id);
create index teacher_pay_terms_created_by_idx on public.teacher_pay_terms (created_by);

create trigger teacher_pay_terms_audit after insert or update or delete on public.teacher_pay_terms
  for each row execute function public.audit_row('id', 'branch_id');

alter table public.teacher_pay_terms enable row level security;
revoke all on table public.teacher_pay_terms from anon, authenticated;
grant select on table public.teacher_pay_terms to authenticated;

-- Pay admins of the branch, the SuperAdmin, and the teacher themselves.
create policy teacher_pay_terms_select on public.teacher_pay_terms
  for select to authenticated
  using (
    (teacher_id = public.current_user_id() and public.my_role() = 'teacher')
    or public.can_act('teacher_pay', branch_id)
    or public.can_act('accounts', branch_id)
  );

-- The terms for a teacher in a branch and month: the latest set from that
-- month or before, else the account defaults.
create or replace function public.pay_terms_for(p_teacher uuid, p_branch uuid, p_month date)
returns table (pay_model text, rate_paise bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select x.pay_model, x.rate_paise from (
    select pt.pay_model, pt.rate_paise, 1 as pick
    from public.teacher_pay_terms pt
    where pt.teacher_id = p_teacher and pt.branch_id = p_branch and pt.effective_month <= p_month
    order by pt.effective_month desc
    limit 1
  ) x
  union all
  select tc.pay_model,
         case when tc.pay_model <> 'fixed_monthly' or public.pay_home_branch(tc.id) = p_branch
              then tc.rate_paise else 0 end
  from public.teachers tc
  where tc.id = p_teacher
    and not exists (select 1 from public.teacher_pay_terms pt
                    where pt.teacher_id = p_teacher and pt.branch_id = p_branch
                      and pt.effective_month <= p_month)
$$;

revoke execute on function public.pay_terms_for(uuid, uuid, date) from public, anon, authenticated;

-- Sets a teacher's terms in a branch from a month (the first of it).
create or replace function public.set_pay_terms(
  p_teacher uuid,
  p_branch uuid,
  p_month date,
  p_model text,
  p_rate bigint
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_month date := date_trunc('month', p_month)::date;
begin
  if not (public.can_act('teacher_pay', p_branch) or public.can_act('accounts', p_branch))
     or not exists (select 1 from public.staff_branches sb
                    where sb.user_id = p_teacher and sb.branch_id = p_branch)
     or not exists (select 1 from public.teachers tc where tc.id = p_teacher) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_month is null or p_model is null
     or p_model not in ('fixed_monthly', 'per_lecture', 'per_hour')
     or p_rate is null or p_rate not between 0 and 100000000 then
    raise exception 'bad pay terms' using errcode = '23514', hint = 'pay_terms';
  end if;
  -- Closed months never change.
  if exists (select 1 from public.pay_periods pp
             where pp.branch_id = p_branch and pp.status = 'closed' and pp.month >= v_month) then
    raise exception 'month closed' using errcode = '23514', hint = 'pay_month_closed';
  end if;
  insert into public.teacher_pay_terms (teacher_id, branch_id, effective_month, pay_model,
                                        rate_paise, created_by)
  values (p_teacher, p_branch, v_month, p_model, p_rate, public.current_user_id())
  on conflict (teacher_id, branch_id, effective_month) do update
    set pay_model = excluded.pay_model, rate_paise = excluded.rate_paise,
        created_by = excluded.created_by, created_at = now();
end;
$$;

revoke execute on function public.set_pay_terms(uuid, uuid, date, text, bigint) from public, anon;
grant execute on function public.set_pay_terms(uuid, uuid, date, text, bigint) to authenticated;

-- The terms of every teacher of a branch for a month (default this one),
-- for the accounts and pay screens.
create or replace function public.branch_pay_terms(p_branch uuid, p_month date default null)
returns table (teacher_id uuid, pay_model text, rate_paise bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select sb.user_id, t.pay_model, t.rate_paise
  from public.staff_branches sb
  join public.teachers tc on tc.id = sb.user_id
  cross join lateral public.pay_terms_for(
    sb.user_id, p_branch, coalesce(date_trunc('month', p_month)::date,
                                   date_trunc('month', public.today_ist())::date)) t
  where sb.branch_id = p_branch
    and (public.can_act('teacher_pay', p_branch) or public.can_act('accounts', p_branch));
$$;

revoke execute on function public.branch_pay_terms(uuid, date) from public, anon;
grant execute on function public.branch_pay_terms(uuid, date) to authenticated;

-- F09: the lectures a closed month paid for.
create table public.pay_line_lectures_kept (
  line_id uuid not null references public.pay_lines (id) on delete cascade,
  lecture_id uuid not null references public.lectures (id) on delete restrict,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  batch_name text not null,
  subject_name text not null,
  minutes integer not null,
  marked boolean not null,
  substitute boolean not null,
  primary key (line_id, lecture_id)
);

comment on table public.pay_line_lectures_kept is
  'The lectures of a pay line when its month was closed. Written only by close_pay_period(); cleared on reopen.';

create index pay_line_lectures_kept_lecture_id_idx on public.pay_line_lectures_kept (lecture_id);
alter table public.pay_line_lectures_kept enable row level security;
revoke all on table public.pay_line_lectures_kept from anon, authenticated;

-- compute_pay_lines: from 20261213000100_teacher_pay.sql, with the branch's terms.
create or replace function public.compute_pay_lines(p_period uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_period public.pay_periods;
  t record;
  v_lectures integer;
  v_minutes integer;
  v_unmarked integer;
  v_base bigint;
begin
  select * into v_period from public.pay_periods p where p.id = p_period for update;

  for t in
    select tc.id, pt.pay_model, pt.rate_paise
    from public.teachers tc
    join public.profiles p on p.id = tc.id
    cross join lateral public.pay_terms_for(tc.id, v_period.branch_id, v_period.month) pt
    where (p.is_active and p.deleted_at is null and exists (
             select 1 from public.staff_branches sb
             where sb.user_id = tc.id and sb.branch_id = v_period.branch_id))
       or exists (select 1 from public.pay_lectures(tc.id, v_period.branch_id, v_period.month))
       or exists (select 1 from public.pay_lines pl where pl.period_id = p_period and pl.teacher_id = tc.id)
  loop
    select count(*)::integer,
           coalesce(sum(extract(epoch from (l.ends_at - l.starts_at)) / 60), 0)::integer,
           count(*) filter (where not exists (
             select 1 from public.attendance a where a.lecture_id = l.id))::integer
      into v_lectures, v_minutes, v_unmarked
    from public.pay_lectures(t.id, v_period.branch_id, v_period.month) l;

    v_base := case t.pay_model
      when 'per_lecture' then v_lectures * t.rate_paise
      when 'per_hour' then round(v_minutes * t.rate_paise / 60.0)::bigint
      else t.rate_paise
    end;

    insert into public.pay_lines as pl (
      period_id, branch_id, teacher_id, pay_model, rate_paise, lectures, minutes, unmarked, base_paise, computed_at
    ) values (
      p_period, v_period.branch_id, t.id, t.pay_model, t.rate_paise, v_lectures, v_minutes, v_unmarked, v_base, now()
    )
    on conflict (period_id, teacher_id) do update
      set pay_model = excluded.pay_model,
          rate_paise = excluded.rate_paise,
          lectures = excluded.lectures,
          minutes = excluded.minutes,
          unmarked = excluded.unmarked,
          base_paise = excluded.base_paise,
          -- A deduction can never take the total below zero.
          adjustment_paise = greatest(pl.adjustment_paise, -excluded.base_paise),
          computed_at = now();
  end loop;

  -- Nothing to pay and nothing paid: no line.
  delete from public.pay_lines pl
  where pl.period_id = p_period
    and pl.lectures = 0 and pl.base_paise = 0 and pl.adjustment_paise = 0
    and not exists (select 1 from public.payouts po where po.line_id = pl.id);
end;
$$;

-- close_pay_period / reopen_pay_period: keep, then clear, the lectures.
create or replace function public.close_pay_period(p_period uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.pay_period_for_change(p_period, true);
  perform public.compute_pay_lines(p_period);
  delete from public.pay_line_lectures_kept k
  using public.pay_lines pl where pl.id = k.line_id and pl.period_id = p_period;
  insert into public.pay_line_lectures_kept (line_id, lecture_id, starts_at, ends_at, batch_name,
                                             subject_name, minutes, marked, substitute)
  select pl.id, l.id, l.starts_at, l.ends_at, b.name, s.name,
         (extract(epoch from (l.ends_at - l.starts_at)) / 60)::integer,
         exists (select 1 from public.attendance a where a.lecture_id = l.id),
         exists (select 1 from public.substitutions su
                 where su.lecture_id = l.id and su.substitute_teacher_id = pl.teacher_id)
  from public.pay_lines pl
  join public.pay_periods pp on pp.id = pl.period_id
  cross join lateral public.pay_lectures(pl.teacher_id, pl.branch_id, pp.month) l
  join public.batches b on b.id = l.batch_id
  join public.subjects s on s.id = l.subject_id
  where pl.period_id = p_period;
  update public.pay_periods
  set status = 'closed', closed_at = now(), closed_by = public.current_user_id()
  where id = p_period;
end;
$$;

create or replace function public.reopen_pay_period(p_period uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.pay_period_for_change(p_period, false);
  delete from public.pay_line_lectures_kept k
  using public.pay_lines pl where pl.id = k.line_id and pl.period_id = p_period;
  update public.pay_periods set status = 'open', closed_at = null, closed_by = null where id = p_period;
end;
$$;

-- pay_line_lectures: a closed month reads what it kept.
create or replace function public.pay_line_lectures(p_line uuid)
returns table (
  lecture_id uuid, starts_at timestamptz, ends_at timestamptz,
  batch_name text, subject_name text, minutes integer, marked boolean, substitute boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_line public.pay_lines;
  v_month date;
  v_status text;
begin
  if not public.can_read_pay_line(p_line) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  select * into v_line from public.pay_lines pl where pl.id = p_line;
  select p.month, p.status into v_month, v_status from public.pay_periods p where p.id = v_line.period_id;
  if v_status = 'closed' then
    return query
    select k.lecture_id, k.starts_at, k.ends_at, k.batch_name, k.subject_name, k.minutes,
           k.marked, k.substitute
    from public.pay_line_lectures_kept k
    where k.line_id = p_line
    order by k.starts_at;
    return;
  end if;
  return query
  select l.id, l.starts_at, l.ends_at, b.name, s.name,
         (extract(epoch from (l.ends_at - l.starts_at)) / 60)::integer,
         exists (select 1 from public.attendance a where a.lecture_id = l.id),
         exists (select 1 from public.substitutions su
                 where su.lecture_id = l.id and su.substitute_teacher_id = v_line.teacher_id)
  from public.pay_lectures(v_line.teacher_id, v_line.branch_id, v_month) l
  join public.batches b on b.id = l.batch_id
  join public.subjects s on s.id = l.subject_id
  order by l.starts_at;
end;
$$;

-- Months closed before this change keep the lectures they show today.
insert into public.pay_line_lectures_kept (line_id, lecture_id, starts_at, ends_at, batch_name,
                                           subject_name, minutes, marked, substitute)
  select pl.id, l.id, l.starts_at, l.ends_at, b.name, s.name,
       (extract(epoch from (l.ends_at - l.starts_at)) / 60)::integer,
       exists (select 1 from public.attendance a where a.lecture_id = l.id),
       exists (select 1 from public.substitutions su
               where su.lecture_id = l.id and su.substitute_teacher_id = pl.teacher_id)
from public.pay_lines pl
join public.pay_periods pp on pp.id = pl.period_id and pp.status = 'closed'
cross join lateral public.pay_lectures(pl.teacher_id, pl.branch_id, pp.month) l
join public.batches b on b.id = l.batch_id
join public.subjects s on s.id = l.subject_id
on conflict do nothing;
