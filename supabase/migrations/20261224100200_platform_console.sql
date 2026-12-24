-- Platform owner console (SaaS unit M2a, context/specs/M2-plans-billing-console.md).
-- Every function here reads across centres on purpose, so they stay owned
-- by postgres (listed in internal.cross_centre_functions) and each starts
-- with internal.platform_check(): only the company's team, and only the
-- roles that may do it. Across centres they return counts and the owner's
-- contact details, never student or staff names (roles doc).

-- ---------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------

-- Raises unless the caller is active platform staff with one of these
-- roles (the owner may always). Returns the caller's role.
create or replace function internal.platform_check(p_roles text[] default '{}')
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_role text;
begin
  select s.role into v_role from public.platform_staff s
  where s.user_id = public.current_user_id() and s.is_active;
  if v_role is null or (v_role <> 'owner' and cardinality(p_roles) > 0 and not v_role = any (p_roles)) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  return v_role;
end;
$$;

create or replace function internal.platform_name()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select s.full_name from public.platform_staff s where s.user_id = public.current_user_id();
$$;

-- Monthly value of a centre's plan in paise (yearly / 12); null without a price.
create or replace function internal.monthly_value(c public.centres)
returns integer
language sql
stable
set search_path = ''
as $$
  select case coalesce(c.billing_cycle, 'monthly')
    when 'yearly' then round(p.yearly_price_paise / 12.0)::int
    else p.monthly_price_paise end
  from public.plans p where p.code = c.plan;
$$;

-- Inbox row and email/push for a person in a centre, from the company.
create or replace function internal.platform_notify(
  p_user uuid, p_kind text, p_title text, p_body text, p_data jsonb default '{}'
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_centre uuid;
begin
  select p.centre_id into v_centre from public.profiles p
  where p.id = p_user and p.is_active and p.deleted_at is null;
  if v_centre is null then
    return;
  end if;
  perform set_config('app.centre_id', v_centre::text, true);
  insert into public.notifications (centre_id, user_id, kind, title, body, data)
  values (v_centre, p_user, p_kind, p_title, p_body, p_data)
  returning id into v_id;
  insert into public.notification_outbox (centre_id, notification_id, user_id, channel)
  select v_centre, v_id, p_user, 'email' where public.email_of(p_user) is not null;
  insert into public.notification_outbox (centre_id, notification_id, user_id, channel)
  select v_centre, v_id, p_user, 'push'
  where exists (select 1 from public.push_tokens t where t.user_id = p_user);
  perform set_config('app.centre_id', '', true);
end;
$$;

create or replace function internal.centre_event(p_centre uuid, p_kind text, p_detail jsonb default '{}')
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform set_config('app.centre_id', p_centre::text, true);
  insert into public.centre_events (centre_id, kind, detail, actor_id)
  values (p_centre, p_kind, coalesce(p_detail, '{}'), public.current_user_id());
  perform set_config('app.centre_id', '', true);
end;
$$;

-- The Centre head of a centre (first by sign-up).
create or replace function internal.centre_head(p_centre uuid)
returns public.profiles
language sql
stable
security definer
set search_path = ''
as $$
  select p.* from public.profiles p
  where p.centre_id = p_centre and p.role = 'super_admin' and p.deleted_at is null
  order by p.created_at limit 1;
$$;

-- ---------------------------------------------------------------------
-- Who am I (console shell)
-- ---------------------------------------------------------------------

create or replace function public.platform_me()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object('role', s.role, 'name', s.full_name,
                            'brand', (select x.value ->> 'brand' from public.platform_settings x
                                      where x.key = 'company'))
  from public.platform_staff s
  where s.user_id = public.current_user_id() and s.is_active;
$$;

-- ---------------------------------------------------------------------
-- Overview
-- ---------------------------------------------------------------------

create or replace function public.platform_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_year int := extract(year from (now() at time zone 'Asia/Kolkata'))::int;
  v_month_start timestamptz := date_trunc('month', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata';
begin
  perform internal.platform_check();
  return (
    with st as (
      select c.*, internal.centre_state(c) as state, internal.monthly_value(c) as mv
      from public.centres c
    ), paying as (
      select * from st where state in ('active', 'past_due', 'cancelled')
    )
    select jsonb_build_object(
      'paying', (select count(*) from paying),
      'paying_new_this_month', (select count(*) from (
          select i.centre_id from public.invoices i group by i.centre_id
          having min(i.created_at) >= v_month_start) x),
      'trials', (select count(*) from st where state = 'trial'),
      'trials_ending_week', (select count(*) from st where state = 'trial'
                               and trial_ends_at < now() + interval '7 days'),
      'monthly_revenue_paise', (select sum(mv) from paying),
      'prices_set', exists (select 1 from public.plans p where p.monthly_price_paise is not null),
      'open_tickets', (select count(*) from public.support_tickets t where t.status <> 'solved'),
      'tickets_over_day', (select count(*) from public.support_tickets t
                             where t.status = 'open' and t.waiting_since < now() - interval '1 day'),
      'oldest_ticket_centre', (select c.name from public.support_tickets t
                                 join public.centres c on c.id = t.centre_id
                                 where t.status = 'open' and t.waiting_since < now() - interval '1 day'
                                 order by t.waiting_since limit 1),
      'paying_by_month', (select jsonb_agg(coalesce(x.n, 0) order by m.m)
                          from generate_series(1, 12) m(m)
                          left join (select extract(month from i.issued_on)::int as m,
                                            count(distinct i.centre_id) as n
                                     from public.invoices i
                                     where extract(year from i.issued_on) = v_year and i.status = 'paid'
                                     group by 1) x on x.m = m.m),
      'year', v_year,
      'trials_ending', coalesce((select jsonb_agg(jsonb_build_object(
          'id', s.id, 'name', s.name, 'kind', s.kind, 'trial_ends_at', s.trial_ends_at,
          'students', (select u.students from internal.centre_usage(s.id) u))
          order by s.trial_ends_at)
        from (select * from st where state = 'trial' order by trial_ends_at nulls last limit 3) s), '[]'),
      'signups', coalesce((select jsonb_agg(jsonb_build_object(
          'id', s.id, 'name', s.name, 'kind', s.kind, 'city', s.city, 'created_at', s.created_at)
          order by s.created_at desc)
        from (select * from public.centres c order by c.created_at desc limit 3) s), '[]'),
      'failed', (select jsonb_build_object('count', count(*),
                   'names', coalesce(jsonb_agg(f.name) filter (where f.rn <= 2), '[]'))
                 from (select s.name, row_number() over (order by s.past_due_since) rn
                       from st s where s.status = 'past_due') f),
      'near_limit', (select count(*) from st s
                     cross join lateral internal.centre_limits(s.id) l
                     cross join lateral internal.centre_usage(s.id) u
                     where s.state not in ('paused', 'closed') and l.students is not null
                       and u.students >= l.students * 0.9)
    ));
end;
$$;

-- ---------------------------------------------------------------------
-- Centres
-- ---------------------------------------------------------------------

create or replace function public.platform_centres(p_filter text default null, p_q text default null)
returns table (id uuid, name text, code text, kind text, city text, plan text, plan_name text,
               students integer, state text, trial_ends_at timestamptz,
               current_period_end timestamptz, paused_at timestamptz, cancel_at timestamptz,
               retry_requested_at timestamptz, created_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform internal.platform_check();
  return query
  select c.id, c.name, c.code, c.kind, c.city, c.plan, p.name,
         (select u.students from internal.centre_usage(c.id) u),
         internal.centre_state(c), c.trial_ends_at, c.current_period_end, c.paused_at,
         c.cancel_at, c.retry_requested_at, c.created_at
  from public.centres c join public.plans p on p.code = c.plan
  where (p_filter is null or internal.centre_state(c) = p_filter)
    and (p_q is null or btrim(p_q) = ''
         or c.name ilike '%' || btrim(p_q) || '%' or c.code ilike '%' || btrim(p_q) || '%')
  order by c.created_at desc;
end;
$$;

create or replace function public.platform_centre(p_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_c public.centres;
  v_head public.profiles;
  v_l record;
  v_u record;
  v_year_start date;
begin
  perform internal.platform_check();
  select * into v_c from public.centres c where c.id = p_id;
  if v_c.id is null then
    raise exception 'Centre not found' using errcode = 'no_data_found';
  end if;
  v_head := internal.centre_head(p_id);
  select * into v_l from internal.centre_limits(p_id) l;
  select * into v_u from internal.centre_usage(p_id) u;
  select y.starts_on into v_year_start from public.academic_years y
  where y.centre_id = p_id and y.is_current;
  return jsonb_build_object(
    'id', v_c.id, 'name', v_c.name, 'code', v_c.code, 'kind', v_c.kind, 'city', v_c.city,
    'created_at', v_c.created_at, 'state', internal.centre_state(v_c),
    'plan', v_c.plan, 'plan_name', (select p.name from public.plans p where p.code = v_c.plan),
    'cycle', v_c.billing_cycle, 'trial_ends_at', v_c.trial_ends_at,
    'current_period_end', v_c.current_period_end, 'cancel_at', v_c.cancel_at,
    'payment_method', v_c.payment_method, 'delete_after', v_c.delete_after,
    'brand_primary', v_c.brand_primary,
    'owner', jsonb_build_object('name', coalesce(v_head.full_name, v_c.owner_name),
                                'phone', coalesce(v_head.contact_phone, v_c.owner_phone),
                                'email', coalesce(v_head.contact_email, v_c.owner_email)),
    'limits', jsonb_build_object('students', v_l.students, 'branches', v_l.branches,
                                 'staff', v_l.staff, 'storage_gb', v_l.storage_gb),
    'usage', jsonb_build_object('students', v_u.students, 'branches', v_u.branches,
                                'staff', v_u.staff, 'storage_bytes', v_u.storage_bytes),
    'activity_stats', jsonb_build_object(
      'staff_active_7d', (select count(*) from public.profiles p join auth.users u on u.id = p.id
                          where p.centre_id = p_id and p.role in ('super_admin', 'admin', 'teacher')
                            and p.is_active and u.last_sign_in_at > now() - interval '7 days'),
      'students_active_7d', (select count(*) from public.profiles p join auth.users u on u.id = p.id
                             where p.centre_id = p_id and p.role = 'student' and p.is_active
                               and u.last_sign_in_at > now() - interval '7 days'),
      'attendance_marked_pct', (select case when count(*) = 0 then null
                                  else round(100.0 * count(*) filter (where exists (
                                    select 1 from public.attendance a where a.lecture_id = l.id)) / count(*))::int end
                                from public.lectures l
                                where l.centre_id = p_id and l.status <> 'cancelled'
                                  and l.starts_at between now() - interval '30 days' and now()),
      'receipts_this_year', (select count(*) from public.receipts r
                             where r.centre_id = p_id
                               and r.created_at >= coalesce(v_year_start, date_trunc('year', now())::date))),
    'invoices', coalesce((select jsonb_agg(jsonb_build_object(
        'id', i.id, 'number', i.number, 'issued_on', i.issued_on, 'total_paise', i.total_paise,
        'status', i.status) order by i.issued_on desc, i.number desc)
      from public.invoices i where i.centre_id = p_id), '[]'),
    'activity', coalesce((select jsonb_agg(x.e order by x.at desc) from (
        select e.created_at as at, jsonb_build_object('kind', e.kind, 'detail', e.detail,
               'at', e.created_at, 'by', (select s.full_name from public.platform_staff s
                                          where s.user_id = e.actor_id)) as e
        from public.centre_events e where e.centre_id = p_id
        union all
        select s.started_at, jsonb_build_object('kind', 'support_session', 'at', s.started_at,
               'detail', jsonb_build_object('reason', s.reason, 'minutes',
                 round(extract(epoch from (coalesce(s.ended_at, least(s.ends_at, now())) - s.started_at)) / 60)),
               'by', ps.full_name)
        from public.support_sessions s join public.platform_staff ps on ps.user_id = s.staff_id
        where s.centre_id = p_id
        union all
        select v_c.created_at, jsonb_build_object('kind', 'signed_up', 'at', v_c.created_at,
               'detail', '{}'::jsonb, 'by', null)
        order by 1 desc limit 50) x), '[]'),
    'note', (select n.body from public.centre_notes n where n.centre_id = p_id),
    'grant', (select jsonb_build_object('id', g.id, 'ends_at', g.ends_at)
              from public.support_access_grants g
              where g.centre_id = p_id and g.revoked_at is null and g.starts_at <= now()
                and g.ends_at > now()
              order by g.ends_at desc limit 1)
  );
end;
$$;

create or replace function public.platform_extend_trial(p_id uuid, p_days integer default 7)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_end timestamptz;
begin
  perform internal.platform_check(array['sales']);
  if p_days not between 1 and 60 then
    raise exception 'Pick 1 to 60 days' using errcode = 'check_violation';
  end if;
  update public.centres c set
    trial_ends_at = greatest(coalesce(c.trial_ends_at, now()), now()) + make_interval(days => p_days),
    status = 'trial', paused_at = null, paused_reason = null
  where c.id = p_id and c.plan = 'trial' and c.status in ('trial', 'paused')
  returning c.trial_ends_at into v_end;
  if v_end is null then
    raise exception 'Only a centre on the free trial' using errcode = 'check_violation', hint = 'not_on_trial';
  end if;
  perform internal.centre_event(p_id, 'trial_extended', jsonb_build_object('days', p_days, 'until', v_end));
  return v_end;
end;
$$;

-- From today, nothing charged now: the owner pays the difference at the
-- renewal, or the company gives it with a coupon.
create or replace function public.platform_change_plan(p_id uuid, p_plan text, p_cycle text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_c public.centres;
begin
  perform internal.platform_check(array['billing']);
  if not exists (select 1 from public.plans p where p.code = p_plan and not p.is_internal) then
    raise exception 'Plan not found' using errcode = 'no_data_found';
  end if;
  select * into v_c from public.centres c where c.id = p_id for update;
  if v_c.id is null or v_c.status = 'closed' then
    raise exception 'Centre not found' using errcode = 'no_data_found';
  end if;
  update public.centres c set
    plan = p_plan,
    billing_cycle = coalesce(p_cycle, c.billing_cycle, 'monthly'),
    status = case when internal.centre_state(v_c) in ('trial', 'paused') then 'active' else c.status end,
    current_period_end = case when c.current_period_end is null or c.current_period_end < now()
      then now() + case coalesce(p_cycle, c.billing_cycle, 'monthly')
                     when 'yearly' then interval '1 year' else interval '1 month' end
      else c.current_period_end end,
    paused_at = null, paused_reason = null, pending_plan = null, pending_cycle = null
  where c.id = p_id;
  perform internal.centre_event(p_id, 'plan_changed',
    jsonb_build_object('from', v_c.plan, 'to', p_plan, 'by_company', true));
end;
$$;

create or replace function public.platform_set_paused(p_id uuid, p_paused boolean)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_c public.centres;
begin
  perform internal.platform_check(array['billing']);
  select * into v_c from public.centres c where c.id = p_id for update;
  if v_c.id is null or v_c.status = 'closed' then
    raise exception 'Centre not found' using errcode = 'no_data_found';
  end if;
  if p_paused then
    update public.centres set status = 'paused', paused_at = now(), paused_reason = 'platform'
    where id = p_id;
    perform internal.centre_event(p_id, 'paused', jsonb_build_object('reason', 'platform'));
  else
    update public.centres c set
      status = case when c.plan = 'trial' then 'trial' else 'active' end,
      trial_ends_at = case when c.plan = 'trial' and (c.trial_ends_at is null or c.trial_ends_at <= now())
                           then now() + interval '7 days' else c.trial_ends_at end,
      current_period_end = case when c.plan <> 'trial'
                                 and (c.current_period_end is null or c.current_period_end <= now())
                                then now() + interval '1 month' else c.current_period_end end,
      cancel_at = case when c.cancel_at <= now() then null else c.cancel_at end,
      past_due_since = null, paused_at = null, paused_reason = null
    where c.id = p_id;
    perform internal.centre_event(p_id, 'resumed');
  end if;
  return (select internal.centre_state(c) from public.centres c where c.id = p_id);
end;
$$;

-- Closes the centre now; its data is deleted after 30 days unless undone.
-- The confirm text is the centre's web address code.
create or replace function public.platform_schedule_delete(p_id uuid, p_confirm text)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_after timestamptz := now() + interval '30 days';
begin
  perform internal.platform_check(array['owner']);
  update public.centres c set status = 'closed', closed_at = now(), delete_after = v_after
  where c.id = p_id and c.code = lower(btrim(coalesce(p_confirm, ''))) and c.status <> 'closed';
  if not found then
    raise exception 'Type the web address to confirm' using errcode = 'check_violation', hint = 'confirm';
  end if;
  perform internal.centre_event(p_id, 'delete_scheduled', jsonb_build_object('after', v_after));
  return v_after;
end;
$$;

create or replace function public.platform_cancel_delete(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform internal.platform_check(array['owner']);
  update public.centres set status = 'paused', paused_at = now(), paused_reason = 'platform',
    closed_at = null, delete_after = null
  where id = p_id and status = 'closed' and delete_after > now();
  if not found then
    raise exception 'Nothing to undo' using errcode = 'no_data_found';
  end if;
  perform internal.centre_event(p_id, 'delete_cancelled');
end;
$$;

create or replace function public.platform_save_note(p_id uuid, p_body text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform internal.platform_check();
  perform set_config('app.centre_id', p_id::text, true);
  insert into public.centre_notes (centre_id, body, updated_by)
  values (p_id, coalesce(p_body, ''), public.current_user_id())
  on conflict (centre_id) do update
    set body = excluded.body, updated_by = excluded.updated_by, updated_at = now();
  perform set_config('app.centre_id', '', true);
end;
$$;

-- ---------------------------------------------------------------------
-- Plans and features
-- ---------------------------------------------------------------------

create or replace function public.platform_plans()
returns table (code text, name text, audience text, sort integer, monthly_price_paise integer,
               yearly_price_paise integer, student_limit integer, branch_limit integer,
               staff_limit integer, storage_gb integer, features text[], show_on_website boolean,
               is_custom boolean, razorpay_plan_monthly text, razorpay_plan_yearly text,
               centres integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform internal.platform_check();
  return query
  select p.code, p.name, p.audience, p.sort, p.monthly_price_paise, p.yearly_price_paise,
         p.student_limit, p.branch_limit, p.staff_limit, p.storage_gb, p.features,
         p.show_on_website, p.is_custom, p.razorpay_plan_monthly, p.razorpay_plan_yearly,
         (select count(*)::int from public.centres c where c.plan = p.code and c.status <> 'closed')
  from public.plans p where not p.is_internal
  order by p.sort, p.code;
end;
$$;

-- Adds a plan (code from the name) or saves one. Owner only.
create or replace function public.platform_save_plan(
  p_code text,
  p_name text,
  p_audience text,
  p_monthly_price_paise integer,
  p_yearly_price_paise integer,
  p_student_limit integer,
  p_branch_limit integer,
  p_staff_limit integer,
  p_storage_gb integer,
  p_features text[],
  p_show_on_website boolean,
  p_razorpay_plan_monthly text default null,
  p_razorpay_plan_yearly text default null
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code text := p_code;
begin
  perform internal.platform_check(array['owner']);
  if v_code is null then
    v_code := left(regexp_replace(lower(btrim(p_name)), '[^a-z0-9]+', '_', 'g'), 24);
    v_code := regexp_replace(v_code, '^[^a-z]+', '');
    if v_code = '' or exists (select 1 from public.plans p where p.code = v_code) then
      v_code := 'plan_' || substr(md5(random()::text), 1, 6);
    end if;
    insert into public.plans (code, name, audience, sort, features, show_on_website)
    values (v_code, btrim(p_name), coalesce(p_audience, ''),
            (select coalesce(max(p.sort), 0) + 1 from public.plans p), '{}', false);
  elsif exists (select 1 from public.plans p where p.code = v_code and p.is_internal) then
    raise exception 'The trial is not edited here' using errcode = '42501';
  end if;
  update public.plans set
    name = btrim(p_name),
    audience = coalesce(p_audience, ''),
    monthly_price_paise = p_monthly_price_paise,
    yearly_price_paise = p_yearly_price_paise,
    student_limit = p_student_limit,
    branch_limit = p_branch_limit,
    staff_limit = p_staff_limit,
    storage_gb = p_storage_gb,
    features = coalesce(p_features, '{}'),
    show_on_website = coalesce(p_show_on_website, true),
    razorpay_plan_monthly = nullif(btrim(coalesce(p_razorpay_plan_monthly, '')), ''),
    razorpay_plan_yearly = nullif(btrim(coalesce(p_razorpay_plan_yearly, '')), '')
  where code = v_code;
  if not found then
    raise exception 'Plan not found' using errcode = 'no_data_found';
  end if;
  return v_code;
end;
$$;

create or replace function public.platform_delete_plan(p_code text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform internal.platform_check(array['owner']);
  if exists (select 1 from public.centres c where c.plan = p_code or c.pending_plan = p_code)
     or exists (select 1 from public.invoices i where i.plan_code = p_code) then
    raise exception 'Centres use this plan' using errcode = 'check_violation', hint = 'plan_in_use';
  end if;
  delete from public.plans where code = p_code and not is_internal;
  if not found then
    raise exception 'Plan not found' using errcode = 'no_data_found';
  end if;
end;
$$;

-- ---------------------------------------------------------------------
-- Revenue and renewals
-- ---------------------------------------------------------------------

create or replace function public.platform_revenue()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_month_start timestamptz := date_trunc('month', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata';
begin
  perform internal.platform_check(array['billing']);
  return (
    with st as (
      select c.*, internal.centre_state(c) as state, internal.monthly_value(c) as mv
      from public.centres c
    ), paying as (select * from st where state in ('active', 'past_due', 'cancelled'))
    select jsonb_build_object(
      'monthly_revenue_paise', (select sum(mv) from paying),
      'prices_set', exists (select 1 from public.plans p where p.monthly_price_paise is not null),
      'renewals_30d', (select count(*) from paying
                       where cancel_at is null and current_period_end between now() and now() + interval '30 days'),
      'renewals_30d_paise', (select sum(case billing_cycle when 'yearly'
                               then (select p.yearly_price_paise from public.plans p where p.code = paying.plan)
                               else mv end)
                             from paying
                             where cancel_at is null and current_period_end between now() and now() + interval '30 days'),
      'cancelled_this_month', (select count(distinct e.centre_id) from public.centre_events e
                               where e.kind = 'cancel_scheduled' and e.created_at >= v_month_start),
      'paying', (select count(*) from paying),
      'renewals', coalesce((select jsonb_agg(jsonb_build_object(
          'id', r.id, 'name', r.name, 'plan_name', (select p.name from public.plans p where p.code = r.plan),
          'cycle', r.billing_cycle, 'renews_at', r.current_period_end, 'pays_by', r.payment_method)
          order by r.current_period_end)
        from (select * from paying where cancel_at is null and current_period_end >= now()
              order by current_period_end limit 20) r), '[]'),
      'failed', coalesce((select jsonb_agg(jsonb_build_object(
          'id', f.id, 'name', f.name, 'plan_name', (select p.name from public.plans p where p.code = f.plan),
          'cycle', f.billing_cycle, 'since', f.past_due_since, 'retry_requested_at', f.retry_requested_at,
          'reason', (select e.detail ->> 'reason' from public.centre_events e
                     where e.centre_id = f.id and e.kind = 'payment_failed'
                     order by e.created_at desc limit 1))
          order by f.past_due_since)
        from st f where f.status = 'past_due' and f.state <> 'paused'), '[]'),
      'by_plan', coalesce((select jsonb_agg(jsonb_build_object('code', p.code, 'name', p.name,
          'centres', (select count(*) from paying x where x.plan = p.code)) order by p.sort)
        from public.plans p where not p.is_internal), '[]')
    ));
end;
$$;

-- Razorpay retries a failed renewal by itself (3 times over 7 days); this
-- marks that the company asked for another try and reminds the owner.
create or replace function public.platform_retry_payment(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_head public.profiles;
begin
  perform internal.platform_check(array['billing']);
  update public.centres set retry_requested_at = now() where id = p_id and status = 'past_due';
  if not found then
    raise exception 'No failed payment' using errcode = 'no_data_found';
  end if;
  v_head := internal.centre_head(p_id);
  if v_head.id is not null then
    perform internal.platform_notify(v_head.id, 'billing_payment_failed',
      'Your plan payment did not go through',
      'Please check your payment method in Plan and billing. We will try again soon.',
      jsonb_build_object('path', '/staff/billing'));
  end if;
end;
$$;

-- ---------------------------------------------------------------------
-- Coupons
-- ---------------------------------------------------------------------

create or replace function public.platform_coupons()
returns table (id uuid, code text, kind text, value integer, plans text[], valid_until date,
               max_uses integer, uses integer, is_live boolean, razorpay_offer_id text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform internal.platform_check(array['billing', 'sales']);
  return query
  select c.id, c.code, c.kind, c.value, c.plans, c.valid_until, c.max_uses,
         (select count(*)::int from public.coupon_redemptions r where r.coupon_id = c.id),
         c.is_live, c.razorpay_offer_id
  from public.coupons c where c.deleted_at is null
  order by c.created_at desc;
end;
$$;

create or replace function public.platform_save_coupon(
  p_id uuid, p_code text, p_kind text, p_value integer, p_plans text[], p_valid_until date,
  p_max_uses integer, p_razorpay_offer_id text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid := p_id;
begin
  perform internal.platform_check(array['billing']);
  if exists (select 1 from unnest(coalesce(p_plans, '{}')) x
             where not exists (select 1 from public.plans p where p.code = x and not p.is_internal)) then
    raise exception 'Unknown plan' using errcode = 'check_violation';
  end if;
  if v_id is null then
    insert into public.coupons (code, kind, value, plans, valid_until, max_uses, razorpay_offer_id, created_by)
    values (upper(btrim(p_code)), p_kind, p_value, coalesce(p_plans, '{}'), p_valid_until, p_max_uses,
            nullif(btrim(coalesce(p_razorpay_offer_id, '')), ''), public.current_user_id())
    returning id into v_id;
  else
    update public.coupons set code = upper(btrim(p_code)), kind = p_kind, value = p_value,
      plans = coalesce(p_plans, '{}'), valid_until = p_valid_until, max_uses = p_max_uses,
      razorpay_offer_id = nullif(btrim(coalesce(p_razorpay_offer_id, '')), '')
    where id = v_id and deleted_at is null;
    if not found then
      raise exception 'Coupon not found' using errcode = 'no_data_found';
    end if;
  end if;
  return v_id;
end;
$$;

create or replace function public.platform_set_coupon_live(p_id uuid, p_live boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform internal.platform_check(array['billing']);
  update public.coupons set is_live = p_live where id = p_id and deleted_at is null;
  if not found then
    raise exception 'Coupon not found' using errcode = 'no_data_found';
  end if;
end;
$$;

-- Nobody new can use it; centres already on it keep their discount.
create or replace function public.platform_delete_coupon(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform internal.platform_check(array['billing']);
  update public.coupons set deleted_at = now(), is_live = false where id = p_id and deleted_at is null;
  if not found then
    raise exception 'Coupon not found' using errcode = 'no_data_found';
  end if;
end;
$$;

-- ---------------------------------------------------------------------
-- Support tickets
-- ---------------------------------------------------------------------

create or replace function public.platform_tickets(p_status text default null)
returns table (id uuid, subject text, centre_id uuid, centre_name text, status text, priority text,
               waiting_since timestamptz, created_at timestamptz, updated_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform internal.platform_check(array['support']);
  return query
  select t.id, t.subject, t.centre_id, c.name, t.status, t.priority, t.waiting_since,
         t.created_at, t.updated_at
  from public.support_tickets t join public.centres c on c.id = t.centre_id
  where p_status is null or t.status = p_status
  order by (t.status = 'solved'), (t.priority = 'high') desc, t.waiting_since nulls last, t.updated_at desc;
end;
$$;

create or replace function public.platform_ticket(p_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform internal.platform_check(array['support']);
  return (
    select jsonb_build_object(
      'id', t.id, 'subject', t.subject, 'status', t.status, 'priority', t.priority,
      'centre_id', t.centre_id, 'centre_name', c.name, 'created_at', t.created_at,
      'messages', coalesce((select jsonb_agg(jsonb_build_object(
          'id', m.id, 'from_centre', m.from_centre, 'author_name', m.author_name,
          'author_role', case when m.from_centre then (select p.role from public.profiles p where p.id = m.author_id) end,
          'body', m.body, 'is_private', m.is_private, 'created_at', m.created_at) order by m.created_at)
        from public.ticket_messages m where m.ticket_id = t.id), '[]'))
    from public.support_tickets t join public.centres c on c.id = t.centre_id
    where t.id = p_id);
end;
$$;

-- A reply goes to whoever raised the ticket by email and in the app; a
-- private note stays with the company.
create or replace function public.platform_reply_ticket(p_id uuid, p_body text, p_private boolean default false)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_t public.support_tickets;
begin
  perform internal.platform_check(array['support']);
  select * into v_t from public.support_tickets t where t.id = p_id;
  if v_t.id is null then
    raise exception 'Ticket not found' using errcode = 'no_data_found';
  end if;
  perform set_config('app.centre_id', v_t.centre_id::text, true);
  insert into public.ticket_messages (ticket_id, centre_id, from_centre, author_id, author_name, body, is_private)
  values (p_id, v_t.centre_id, false, public.current_user_id(), coalesce(internal.platform_name(), 'Support'),
          btrim(p_body), coalesce(p_private, false));
  perform set_config('app.centre_id', '', true);
  if not coalesce(p_private, false) then
    update public.support_tickets set status = case when status = 'solved' then status else 'waiting' end,
      waiting_since = null
    where id = p_id;
    if v_t.raised_by is not null then
      perform internal.platform_notify(v_t.raised_by, 'support_reply', 'Reply to: ' || v_t.subject,
        left(btrim(p_body), 300), jsonb_build_object('ticket_id', p_id));
    end if;
  end if;
end;
$$;

create or replace function public.platform_set_ticket(p_id uuid, p_status text, p_priority text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform internal.platform_check(array['support']);
  update public.support_tickets set
    status = coalesce(p_status, status),
    priority = coalesce(p_priority, priority),
    waiting_since = case when coalesce(p_status, status) = 'open' then coalesce(waiting_since, now())
                         else null end
  where id = p_id;
  if not found then
    raise exception 'Ticket not found' using errcode = 'no_data_found';
  end if;
end;
$$;

-- ---------------------------------------------------------------------
-- Support sign-in (needs the Centre head's grant)
-- ---------------------------------------------------------------------

create or replace function public.platform_start_support(p_centre uuid, p_reason text, p_minutes integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_grant public.support_access_grants;
  v_id uuid;
  v_end timestamptz;
begin
  perform internal.platform_check(array['support']);
  if p_minutes not in (15, 30, 60) then
    raise exception 'Pick 15, 30 or 60 minutes' using errcode = 'check_violation';
  end if;
  if length(btrim(coalesce(p_reason, ''))) < 5 then
    raise exception 'A reason is needed' using errcode = 'check_violation', hint = 'reason_required';
  end if;
  select * into v_grant from public.support_access_grants g
  where g.centre_id = p_centre and g.revoked_at is null and g.starts_at <= now() and g.ends_at > now()
  order by g.ends_at desc limit 1;
  if v_grant.id is null then
    raise exception 'The centre has not allowed access' using errcode = '42501', hint = 'support_no_grant';
  end if;
  v_end := least(now() + make_interval(mins => p_minutes), v_grant.ends_at);
  perform set_config('app.centre_id', p_centre::text, true);
  insert into public.support_sessions (centre_id, grant_id, staff_id, reason, ends_at)
  values (p_centre, v_grant.id, public.current_user_id(), btrim(p_reason), v_end)
  returning id into v_id;
  perform set_config('app.centre_id', '', true);
  return jsonb_build_object('id', v_id, 'ends_at', v_end);
end;
$$;

create or replace function public.platform_end_support(p_session uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform internal.platform_check(array['support']);
  update public.support_sessions set ended_at = now()
  where id = p_session and staff_id = public.current_user_id() and ended_at is null;
end;
$$;

-- What support sees inside a live session: the centre's dashboard numbers
-- and setup (no person's name). Refused once the session or grant ends.
create or replace function public.platform_support_view(p_session uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_s public.support_sessions;
  v_today date := public.today_ist();
begin
  perform internal.platform_check(array['support']);
  select s.* into v_s from public.support_sessions s
  join public.support_access_grants g on g.id = s.grant_id
  where s.id = p_session and s.staff_id = public.current_user_id() and s.ended_at is null
    and s.ends_at > now() and g.revoked_at is null and g.ends_at > now();
  if v_s.id is null then
    raise exception 'The session has ended' using errcode = '42501', hint = 'support_no_grant';
  end if;
  return jsonb_build_object(
    'session', jsonb_build_object('id', v_s.id, 'reason', v_s.reason, 'ends_at', v_s.ends_at),
    'centre', (select jsonb_build_object('id', c.id, 'name', c.name, 'code', c.code,
                                         'owner', (internal.centre_head(c.id)).full_name)
               from public.centres c where c.id = v_s.centre_id),
    'students', (select u.students from internal.centre_usage(v_s.centre_id) u),
    'branches', (select u.branches from internal.centre_usage(v_s.centre_id) u),
    'staff', (select u.staff from internal.centre_usage(v_s.centre_id) u),
    'present_today_pct', (select case when count(*) = 0 then null
                            else round(100.0 * count(*) filter (where a.status = 'present') / count(*))::int end
                          from public.attendance a join public.lectures l on l.id = a.lecture_id
                          where a.centre_id = v_s.centre_id
                            and (l.starts_at at time zone 'Asia/Kolkata')::date = v_today),
    'lectures_today', (select count(*) from public.lectures l
                       where l.centre_id = v_s.centre_id and l.status <> 'cancelled'
                         and (l.starts_at at time zone 'Asia/Kolkata')::date = v_today),
    'fees_this_month_paise', (select coalesce(sum(p.amount_paise), 0) from public.payments p
                              where p.centre_id = v_s.centre_id
                                and p.paid_on >= date_trunc('month', v_today)::date)
  );
end;
$$;

-- ---------------------------------------------------------------------
-- The company's own team (owner only)
-- ---------------------------------------------------------------------

create or replace function public.platform_team()
returns table (user_id uuid, full_name text, email text, role text, is_active boolean,
               last_sign_in_at timestamptz, created_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform internal.platform_check(array['owner']);
  return query
  select s.user_id, s.full_name, u.email::text, s.role, s.is_active, u.last_sign_in_at, s.created_at
  from public.platform_staff s join auth.users u on u.id = s.user_id
  order by s.is_active desc, s.created_at;
end;
$$;

-- Adds a team member after the platform-team Edge Function made their
-- login (service role), or saves their name, role and access.
create or replace function public.platform_add_staff(p_user uuid, p_name text, p_role text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_backend() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if exists (select 1 from public.profiles p where p.id = p_user) then
    raise exception 'This login belongs to a centre' using errcode = 'unique_violation';
  end if;
  insert into public.platform_staff (user_id, role, full_name) values (p_user, p_role, btrim(p_name));
end;
$$;

create or replace function public.platform_save_staff(p_user uuid, p_name text, p_role text, p_active boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform internal.platform_check(array['owner']);
  update public.platform_staff set full_name = btrim(p_name), role = p_role, is_active = p_active
  where user_id = p_user;
  if not found then
    raise exception 'Not found' using errcode = 'no_data_found';
  end if;
  if not exists (select 1 from public.platform_staff s where s.role = 'owner' and s.is_active) then
    raise exception 'Keep at least one owner' using errcode = 'check_violation', hint = 'last_owner';
  end if;
end;
$$;

-- ---------------------------------------------------------------------
-- Rights
-- ---------------------------------------------------------------------

do $$
declare
  f text;
begin
  foreach f in array array[
    'public.platform_me()',
    'public.platform_overview()',
    'public.platform_centres(text, text)',
    'public.platform_centre(uuid)',
    'public.platform_extend_trial(uuid, integer)',
    'public.platform_change_plan(uuid, text, text)',
    'public.platform_set_paused(uuid, boolean)',
    'public.platform_schedule_delete(uuid, text)',
    'public.platform_cancel_delete(uuid)',
    'public.platform_save_note(uuid, text)',
    'public.platform_plans()',
    'public.platform_save_plan(text, text, text, integer, integer, integer, integer, integer, integer, text[], boolean, text, text)',
    'public.platform_delete_plan(text)',
    'public.platform_revenue()',
    'public.platform_retry_payment(uuid)',
    'public.platform_coupons()',
    'public.platform_save_coupon(uuid, text, text, integer, text[], date, integer, text)',
    'public.platform_set_coupon_live(uuid, boolean)',
    'public.platform_delete_coupon(uuid)',
    'public.platform_tickets(text)',
    'public.platform_ticket(uuid)',
    'public.platform_reply_ticket(uuid, text, boolean)',
    'public.platform_set_ticket(uuid, text, text)',
    'public.platform_start_support(uuid, text, integer)',
    'public.platform_end_support(uuid)',
    'public.platform_support_view(uuid)',
    'public.platform_team()',
    'public.platform_save_staff(uuid, text, text, boolean)'
  ] loop
    execute format('revoke execute on function %s from public, anon, app_definer', f);
    execute format('grant execute on function %s to authenticated', f);
    execute format('insert into internal.cross_centre_functions values (%L::regprocedure)', f);
  end loop;
end;
$$;

revoke execute on function public.platform_add_staff(uuid, text, text) from public, anon, authenticated, app_definer;
grant execute on function public.platform_add_staff(uuid, text, text) to service_role;
insert into internal.cross_centre_functions values ('public.platform_add_staff(uuid, text, text)'::regprocedure);

revoke execute on function internal.platform_check(text[]), internal.platform_name(),
  internal.monthly_value(public.centres), internal.platform_notify(uuid, text, text, text, jsonb),
  internal.centre_event(uuid, text, jsonb), internal.centre_head(uuid) from public;
