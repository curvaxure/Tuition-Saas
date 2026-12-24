-- Unit 28a: teacher pay. See context/specs/28-teacher-pay.md.
--   * A pay period is one branch and one month. Its lines (one per
--     teacher) are worked out from lectures actually taken: scheduled,
--     ended, not on a holiday; a substitute gets the lecture.
--   * Admins with the Teacher pay switch open, recalculate, adjust,
--     close and reopen months, and record payouts on closed months.
--   * A teacher reads their own lines and payouts.

-- ---------------------------------------------------------------------
-- 1. Feature flag on the server
-- ---------------------------------------------------------------------

create or replace function public.feature_on(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select (s.value ->> p_name)::boolean from public.app_settings s where s.key = 'features'
  ), false);
$$;

revoke execute on function public.feature_on(text) from public, anon;
grant execute on function public.feature_on(text) to authenticated, service_role;

create or replace function public.require_teacher_pay(p_branch uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.feature_on('teacherPay') then
    raise exception 'Teacher pay is switched off' using errcode = '42501', hint = 'feature_off';
  end if;
  if not public.can_act('teacher_pay', p_branch) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
end;
$$;

revoke execute on function public.require_teacher_pay(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 2. Tables
-- ---------------------------------------------------------------------

create table public.pay_periods (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references public.branches (id) on delete restrict,
  month date not null check (extract(day from month) = 1),
  status text not null default 'open' check (status in ('open', 'closed')),
  closed_at timestamptz,
  closed_by uuid references public.profiles (id) on delete set null,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint pay_periods_month_key unique (branch_id, month),
  constraint pay_periods_closed_check check ((status = 'closed') = (closed_at is not null))
);

comment on table public.pay_periods is
  'One branch, one month of teacher pay. Written only by the pay functions.';

create index pay_periods_closed_by_idx on public.pay_periods (closed_by);
create index pay_periods_created_by_idx on public.pay_periods (created_by);

create table public.pay_lines (
  id uuid primary key default gen_random_uuid(),
  period_id uuid not null references public.pay_periods (id) on delete restrict,
  branch_id uuid not null references public.branches (id) on delete restrict,
  teacher_id uuid not null references public.teachers (id) on delete restrict,
  pay_model text not null check (pay_model in ('fixed_monthly', 'per_lecture', 'per_hour')),
  rate_paise bigint not null check (rate_paise >= 0),
  lectures integer not null default 0 check (lectures >= 0),
  minutes integer not null default 0 check (minutes >= 0),
  unmarked integer not null default 0 check (unmarked >= 0),
  base_paise bigint not null default 0 check (base_paise >= 0),
  adjustment_paise bigint not null default 0,
  adjustment_note text check (adjustment_note is null or length(btrim(adjustment_note)) between 3 and 300),
  computed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint pay_lines_teacher_key unique (period_id, teacher_id),
  constraint pay_lines_adjustment_check check (adjustment_paise = 0 or adjustment_note is not null),
  constraint pay_lines_total_check check (base_paise + adjustment_paise >= 0)
);

comment on table public.pay_lines is
  'A teacher''s pay for one period. Counts come from lectures; written only by the pay functions.';

create index pay_lines_teacher_idx on public.pay_lines (teacher_id);
create index pay_lines_branch_idx on public.pay_lines (branch_id);

create table public.payouts (
  id uuid primary key default gen_random_uuid(),
  line_id uuid not null references public.pay_lines (id) on delete restrict,
  period_id uuid not null references public.pay_periods (id) on delete restrict,
  branch_id uuid not null references public.branches (id) on delete restrict,
  teacher_id uuid not null references public.teachers (id) on delete restrict,
  amount_paise bigint not null check (amount_paise > 0),
  mode text not null check (mode in ('cash', 'upi', 'bank', 'cheque')),
  reference text check (reference is null or length(btrim(reference)) between 1 and 100),
  paid_on date not null,
  note text check (note is null or length(btrim(note)) between 1 and 300),
  paid_by uuid references public.profiles (id) on delete set null,
  cancelled_at timestamptz,
  cancelled_by uuid references public.profiles (id) on delete set null,
  cancel_reason text check (cancel_reason is null or length(btrim(cancel_reason)) between 3 and 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint payouts_cancel_check check ((cancelled_at is null) = (cancel_reason is null))
);

comment on table public.payouts is
  'Money paid to a teacher for a pay line. Never deleted; cancelled with a reason.';

create index payouts_line_idx on public.payouts (line_id);
create index payouts_period_idx on public.payouts (period_id);
create index payouts_branch_idx on public.payouts (branch_id);
create index payouts_teacher_idx on public.payouts (teacher_id);
create index payouts_paid_by_idx on public.payouts (paid_by);
create index payouts_cancelled_by_idx on public.payouts (cancelled_by);

create trigger pay_periods_set_updated_at before update on public.pay_periods
  for each row execute function public.set_updated_at();
create trigger pay_lines_set_updated_at before update on public.pay_lines
  for each row execute function public.set_updated_at();
create trigger payouts_set_updated_at before update on public.payouts
  for each row execute function public.set_updated_at();
create trigger pay_periods_audit after insert or update or delete on public.pay_periods
  for each row execute function public.audit_row();
create trigger pay_lines_audit after insert or update or delete on public.pay_lines
  for each row execute function public.audit_row();
create trigger payouts_audit after insert or update or delete on public.payouts
  for each row execute function public.audit_row();

alter table public.pay_periods enable row level security;
alter table public.pay_lines enable row level security;
alter table public.payouts enable row level security;
revoke all on table public.pay_periods, public.pay_lines, public.payouts from anon, authenticated;
grant select on table public.pay_periods, public.pay_lines, public.payouts to authenticated;

create policy pay_periods_select on public.pay_periods
  for select to authenticated
  using (public.can_act('teacher_pay', branch_id));
create policy pay_lines_select on public.pay_lines
  for select to authenticated
  using (
    public.can_act('teacher_pay', branch_id)
    or (public.my_role() = 'teacher' and teacher_id = public.current_user_id())
  );
create policy payouts_select on public.payouts
  for select to authenticated
  using (
    public.can_act('teacher_pay', branch_id)
    or (public.my_role() = 'teacher' and teacher_id = public.current_user_id())
  );

-- ---------------------------------------------------------------------
-- 3. Working out the lines
-- ---------------------------------------------------------------------

-- The branch a fixed monthly salary belongs to: the one the teacher was
-- added to first.
create or replace function public.pay_home_branch(p_teacher uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select sb.branch_id from public.staff_branches sb
  where sb.user_id = p_teacher
  order by sb.created_at, sb.branch_id
  limit 1;
$$;

revoke execute on function public.pay_home_branch(uuid) from public, anon, authenticated;

-- Lectures that count for a teacher in a branch and month.
create or replace function public.pay_lectures(p_teacher uuid, p_branch uuid, p_month date)
returns setof public.lectures
language sql
stable
security definer
set search_path = ''
as $$
  select l.* from public.lectures l
  where l.teacher_id = p_teacher
    and l.branch_id = p_branch
    and l.status = 'scheduled'
    and l.ends_at <= now()
    and l.starts_at >= (p_month::timestamp at time zone 'Asia/Kolkata')
    and l.starts_at < ((p_month + interval '1 month')::timestamp at time zone 'Asia/Kolkata')
    and not public.lecture_on_holiday(l.batch_id, l.starts_at);
$$;

revoke execute on function public.pay_lectures(uuid, uuid, date) from public, anon, authenticated;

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
    select tc.id, tc.pay_model, tc.rate_paise
    from public.teachers tc
    join public.profiles p on p.id = tc.id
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
      else case when public.pay_home_branch(t.id) = v_period.branch_id then t.rate_paise else 0 end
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

revoke execute on function public.compute_pay_lines(uuid) from public, anon, authenticated;

-- The period of a line or period id, locked, after the permission check.
create or replace function public.pay_period_for_change(p_period uuid, p_need_open boolean)
returns public.pay_periods
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_period public.pay_periods;
begin
  select * into v_period from public.pay_periods p where p.id = p_period for update;
  if not found then
    raise exception 'Pay month not found' using errcode = 'no_data_found';
  end if;
  perform public.require_teacher_pay(v_period.branch_id);
  if p_need_open is true and v_period.status <> 'open' then
    raise exception 'The month is closed' using errcode = 'check_violation', hint = 'pay_period_closed';
  end if;
  if p_need_open is false and v_period.status <> 'closed' then
    raise exception 'Close the month before paying' using errcode = 'check_violation', hint = 'pay_period_open';
  end if;
  return v_period;
end;
$$;

revoke execute on function public.pay_period_for_change(uuid, boolean) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 4. Admin actions
-- ---------------------------------------------------------------------

create or replace function public.open_pay_period(p_branch uuid, p_month date)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_month date := date_trunc('month', p_month)::date;
  v_id uuid;
begin
  perform public.require_teacher_pay(p_branch);
  if p_month is null or v_month > date_trunc('month', public.today_ist())::date then
    raise exception 'Pick this month or an earlier one' using errcode = 'check_violation', hint = 'pay_month_future';
  end if;
  if exists (select 1 from public.pay_periods p where p.branch_id = p_branch and p.month = v_month) then
    raise exception 'This month is already worked out' using errcode = 'unique_violation', hint = 'pay_period_exists';
  end if;
  insert into public.pay_periods (branch_id, month, created_by)
  values (p_branch, v_month, public.current_user_id())
  returning id into v_id;
  perform public.compute_pay_lines(v_id);
  return v_id;
end;
$$;

create or replace function public.refresh_pay_period(p_period uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.pay_period_for_change(p_period, true);
  perform public.compute_pay_lines(p_period);
end;
$$;

create or replace function public.adjust_pay_line(p_line uuid, p_amount bigint, p_note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_line public.pay_lines;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  select * into v_line from public.pay_lines pl where pl.id = p_line for update;
  if not found then
    raise exception 'Pay line not found' using errcode = 'no_data_found';
  end if;
  perform public.pay_period_for_change(v_line.period_id, true);
  if coalesce(p_amount, 0) <> 0 and (v_note is null or length(v_note) < 3) then
    raise exception 'Write why' using errcode = 'check_violation', hint = 'pay_note_required';
  end if;
  if v_line.base_paise + coalesce(p_amount, 0) < 0 then
    raise exception 'The deduction is more than the pay' using errcode = 'check_violation', hint = 'pay_adjust_too_much';
  end if;
  update public.pay_lines
  set adjustment_paise = coalesce(p_amount, 0),
      adjustment_note = case when coalesce(p_amount, 0) = 0 then null else v_note end
  where id = p_line;
end;
$$;

create or replace function public.close_pay_period(p_period uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.pay_period_for_change(p_period, true);
  perform public.compute_pay_lines(p_period);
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
  update public.pay_periods set status = 'open', closed_at = null, closed_by = null where id = p_period;
end;
$$;

-- Line totals: base + adjustment, paid (not cancelled), balance.
create or replace function public.pay_line_paid(p_line uuid)
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum(po.amount_paise), 0)::bigint
  from public.payouts po where po.line_id = p_line and po.cancelled_at is null;
$$;

revoke execute on function public.pay_line_paid(uuid) from public, anon, authenticated;

create or replace function public.record_payout(
  p_line uuid,
  p_amount bigint,
  p_mode text,
  p_reference text default null,
  p_paid_on date default null,
  p_note text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_line public.pay_lines;
  v_period public.pay_periods;
  v_paid_on date := coalesce(p_paid_on, public.today_ist());
  v_reference text := nullif(btrim(coalesce(p_reference, '')), '');
  v_id uuid;
begin
  select * into v_line from public.pay_lines pl where pl.id = p_line for update;
  if not found then
    raise exception 'Pay line not found' using errcode = 'no_data_found';
  end if;
  v_period := public.pay_period_for_change(v_line.period_id, false);
  if p_amount is null or p_amount <= 0 then
    raise exception 'Enter an amount' using errcode = 'check_violation', hint = 'amount_required';
  end if;
  if p_mode is null or p_mode not in ('cash', 'upi', 'bank', 'cheque') then
    raise exception 'Choose how it was paid' using errcode = 'check_violation';
  end if;
  if p_mode = 'cheque' and v_reference is null then
    raise exception 'Write the cheque number' using errcode = 'check_violation', hint = 'reference_required';
  end if;
  if v_paid_on > public.today_ist() or v_paid_on < public.today_ist() - 365 then
    raise exception 'The date must be today or within the last year'
      using errcode = 'check_violation', hint = 'payment_date';
  end if;
  if p_amount > v_line.base_paise + v_line.adjustment_paise - public.pay_line_paid(p_line) then
    raise exception 'This is more than the balance' using errcode = 'check_violation', hint = 'payout_too_much';
  end if;

  insert into public.payouts (
    line_id, period_id, branch_id, teacher_id, amount_paise, mode, reference, paid_on, note, paid_by
  ) values (
    p_line, v_line.period_id, v_line.branch_id, v_line.teacher_id, p_amount, p_mode, v_reference,
    v_paid_on, nullif(btrim(coalesce(p_note, '')), ''), public.current_user_id()
  )
  returning id into v_id;

  perform public.notify(v_line.teacher_id, 'pay_recorded', 'Pay recorded',
    public.format_inr(p_amount) || ' for ' || to_char(v_period.month, 'FMMonth YYYY')
      || ' (' || (select b.name from public.branches b where b.id = v_line.branch_id) || ').',
    jsonb_build_object('screen', '/teacher/pay'),
    v_line.branch_id, true);
  return v_id;
end;
$$;

create or replace function public.cancel_payout(p_payout uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_payout public.payouts;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  select * into v_payout from public.payouts po where po.id = p_payout for update;
  if not found then
    raise exception 'Payout not found' using errcode = 'no_data_found';
  end if;
  perform public.require_teacher_pay(v_payout.branch_id);
  if v_payout.cancelled_at is not null then
    raise exception 'Already cancelled' using errcode = 'check_violation', hint = 'payout_cancelled';
  end if;
  if v_reason is null or length(v_reason) < 3 then
    raise exception 'Write why' using errcode = 'check_violation', hint = 'pay_note_required';
  end if;
  update public.payouts
  set cancelled_at = now(), cancelled_by = public.current_user_id(), cancel_reason = v_reason
  where id = p_payout;
end;
$$;

-- ---------------------------------------------------------------------
-- 5. Reads
-- ---------------------------------------------------------------------

create or replace function public.pay_period_list(p_branch uuid)
returns table (
  id uuid, month date, status text, teachers integer,
  total_paise bigint, paid_paise bigint, closed_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.can_act('teacher_pay', p_branch) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  return query
  select p.id, p.month, p.status,
         (select count(*)::integer from public.pay_lines pl where pl.period_id = p.id),
         (select coalesce(sum(pl.base_paise + pl.adjustment_paise), 0)::bigint
          from public.pay_lines pl where pl.period_id = p.id),
         (select coalesce(sum(po.amount_paise), 0)::bigint
          from public.payouts po where po.period_id = p.id and po.cancelled_at is null),
         p.closed_at
  from public.pay_periods p
  where p.branch_id = p_branch
  order by p.month desc;
end;
$$;

create or replace function public.pay_period_lines(p_period uuid)
returns table (
  line_id uuid, teacher_id uuid, full_name text, username text,
  pay_model text, rate_paise bigint, lectures integer, minutes integer, unmarked integer,
  base_paise bigint, adjustment_paise bigint, adjustment_note text,
  total_paise bigint, paid_paise bigint, computed_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_branch uuid;
begin
  select p.branch_id into v_branch from public.pay_periods p where p.id = p_period;
  if v_branch is null then
    raise exception 'Pay month not found' using errcode = 'no_data_found';
  end if;
  if not public.can_act('teacher_pay', v_branch) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  return query
  select pl.id, pl.teacher_id, pr.full_name, pr.username,
         pl.pay_model, pl.rate_paise, pl.lectures, pl.minutes, pl.unmarked,
         pl.base_paise, pl.adjustment_paise, pl.adjustment_note,
         pl.base_paise + pl.adjustment_paise, public.pay_line_paid(pl.id), pl.computed_at
  from public.pay_lines pl
  join public.profiles pr on pr.id = pl.teacher_id
  where pl.period_id = p_period
  order by pr.full_name;
end;
$$;

-- May the caller read this line (Admin of its branch or its teacher)?
create or replace function public.can_read_pay_line(p_line uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.pay_lines pl
    where pl.id = p_line
      and (public.can_act('teacher_pay', pl.branch_id)
           or (public.my_role() = 'teacher' and pl.teacher_id = public.current_user_id()))
  );
$$;

revoke execute on function public.can_read_pay_line(uuid) from public, anon, authenticated;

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
begin
  if not public.can_read_pay_line(p_line) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  select * into v_line from public.pay_lines pl where pl.id = p_line;
  select p.month into v_month from public.pay_periods p where p.id = v_line.period_id;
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

create or replace function public.pay_line_payouts(p_line uuid)
returns table (
  id uuid, amount_paise bigint, mode text, reference text, paid_on date, note text,
  paid_by_name text, cancelled_at timestamptz, cancel_reason text, created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.can_read_pay_line(p_line) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  return query
  select po.id, po.amount_paise, po.mode, po.reference, po.paid_on, po.note,
         pr.full_name, po.cancelled_at, po.cancel_reason, po.created_at
  from public.payouts po
  left join public.profiles pr on pr.id = po.paid_by
  where po.line_id = p_line
  order by po.paid_on desc, po.created_at desc;
end;
$$;

create or replace function public.my_pay()
returns table (
  line_id uuid, period_id uuid, branch_id uuid, branch_name text, month date, status text,
  pay_model text, rate_paise bigint, lectures integer, minutes integer,
  base_paise bigint, adjustment_paise bigint, adjustment_note text,
  total_paise bigint, paid_paise bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  select pl.id, p.id, p.branch_id, b.name, p.month, p.status,
         pl.pay_model, pl.rate_paise, pl.lectures, pl.minutes,
         pl.base_paise, pl.adjustment_paise, pl.adjustment_note,
         pl.base_paise + pl.adjustment_paise, public.pay_line_paid(pl.id)
  from public.pay_lines pl
  join public.pay_periods p on p.id = pl.period_id
  join public.branches b on b.id = p.branch_id
  where pl.teacher_id = public.current_user_id() and public.my_role() = 'teacher'
  order by p.month desc, b.name;
$$;

do $grants$
declare
  f text;
begin
  foreach f in array array[
    'open_pay_period(uuid, date)', 'refresh_pay_period(uuid)', 'adjust_pay_line(uuid, bigint, text)',
    'close_pay_period(uuid)', 'reopen_pay_period(uuid)',
    'record_payout(uuid, bigint, text, text, date, text)', 'cancel_payout(uuid, text)',
    'pay_period_list(uuid)', 'pay_period_lines(uuid)', 'pay_line_lectures(uuid)',
    'pay_line_payouts(uuid)', 'my_pay()'
  ] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end
$grants$;
