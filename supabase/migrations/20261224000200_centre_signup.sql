-- Centre sign up, centre lookup at sign in, platform staff (unit S03).
--
-- Logins: staff and students sign in with a username at their centre; the
-- login address is {username}@{centre code}.login.{app domain}. A Centre
-- head who signed up (and platform staff) sign in with their own email.

-- Codes that can never be a centre's web address.
create table internal.reserved_centre_codes (code text primary key);
insert into internal.reserved_centre_codes (code) values
  ('www'), ('app'), ('api'), ('admin'), ('platform'), ('console'), ('help'),
  ('support'), ('status'), ('mail'), ('login'), ('signup'), ('billing'),
  ('demo-centre'), ('static'), ('assets'), ('cdn'), ('docs'), ('blog');

-- Public facts about a centre for its sign-in page (name and colours).
-- Anyone may ask; a closed centre is not found.
create or replace function public.centre_public(p_code text)
returns table (code text, name text, brand_primary text, brand_accent text, status text)
language sql
stable
security definer
set search_path = ''
as $$
  select c.code, c.name, c.brand_primary, c.brand_accent, c.status
  from public.centres c
  where c.code = lower(btrim(p_code))
    and c.status <> 'closed';
$$;

-- True when the code is free to use as a centre's web address.
create or replace function public.centre_code_available(p_code text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select lower(btrim(p_code)) ~ '^[a-z0-9][a-z0-9-]{2,29}$'
    and lower(btrim(p_code)) !~ '--'
    and right(lower(btrim(p_code)), 1) <> '-'
    and not exists (select 1 from public.centres c where c.code = lower(btrim(p_code)))
    and not exists (select 1 from internal.reserved_centre_codes r where r.code = lower(btrim(p_code)));
$$;

-- The caller's centre code (for login addresses made by Edge Functions).
create or replace function public.my_centre_code()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select c.code from public.centres c where c.id = public.my_centre();
$$;

-- The caller's role in the company's own team, or null.
create or replace function public.my_platform_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select s.role from public.platform_staff s
  where s.user_id = public.current_user_id() and s.is_active;
$$;

-- Default feature switches for a new centre (all on during the trial).
create or replace function internal.default_features()
returns jsonb
language sql
immutable
as $$
  select '{"quizzes": true, "doubtForum": true, "enquiries": true, "teacherPay": true,
           "selfAbsence": true, "offlineAttendance": true}'::jsonb;
$$;

-- Makes a centre and its Centre head. Called by the create-centre Edge
-- Function with the service role after the owner proved their email.
-- The owner's login is their own email; they set a password next (the
-- must-change-password gate), then run the onboarding wizard.
create or replace function public.create_centre(
  p_user_id uuid,
  p_code text,
  p_name text,
  p_kind text,
  p_owner_name text,
  p_city text default null,
  p_phone text default null,
  p_students text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_centre uuid;
  v_email text;
  v_today date := public.today_ist();
  v_start int;
begin
  if not public.is_backend() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  select u.email into v_email from auth.users u where u.id = p_user_id;
  if v_email is null then
    raise exception 'Login not found' using errcode = 'no_data_found';
  end if;
  if exists (select 1 from public.profiles p where p.id = p_user_id)
     or exists (select 1 from public.platform_staff s where s.user_id = p_user_id) then
    raise exception 'This login already belongs to a centre' using errcode = 'unique_violation';
  end if;
  if not public.centre_code_available(p_code) then
    raise exception 'That web address is taken' using errcode = 'unique_violation';
  end if;
  if p_kind not in ('solo', 'institute') then
    raise exception 'Pick solo tutor or coaching institute' using errcode = 'check_violation';
  end if;

  insert into public.centres (code, name, kind, status, plan, trial_ends_at,
                              student_limit, branch_limit, owner_name, owner_email,
                              owner_phone, city)
  values (lower(btrim(p_code)), btrim(p_name), p_kind, 'trial', 'trial',
          now() + interval '14 days', null, case p_kind when 'solo' then 1 else 3 end,
          btrim(p_owner_name), lower(v_email), nullif(btrim(coalesce(p_phone, '')), ''),
          nullif(btrim(coalesce(p_city, '')), ''))
  returning id into v_centre;

  perform set_config('app.centre_id', v_centre::text, true);

  insert into public.profiles (id, centre_id, role, username, full_name, must_change_password, contact_email)
  values (p_user_id, v_centre, 'super_admin', 'owner', btrim(p_owner_name), true, lower(v_email));

  -- Academic years run June to May.
  v_start := case when extract(month from v_today) >= 6
                  then extract(year from v_today)::int else extract(year from v_today)::int - 1 end;
  insert into public.academic_years (centre_id, label, starts_on, ends_on, is_current)
  values (v_centre, v_start || '-' || lpad(((v_start + 1) % 100)::text, 2, '0'),
          make_date(v_start, 6, 1), make_date(v_start + 1, 5, 31), true);

  insert into public.org_branding (centre_id) values (v_centre);
  insert into public.app_settings (centre_id, key, value) values
    (v_centre, 'features', internal.default_features()),
    (v_centre, 'min_app_version', '"0.0.0"'),
    (v_centre, 'signup', jsonb_build_object('students', p_students));

  perform set_config('app.centre_id', '', true);
  return v_centre;
end;
$$;

revoke execute on function public.create_centre(uuid, text, text, text, text, text, text, text)
  from public, anon, authenticated, app_definer;
grant execute on function public.create_centre(uuid, text, text, text, text, text, text, text)
  to service_role;

revoke execute on function public.centre_public(text), public.centre_code_available(text)
  from public;
grant execute on function public.centre_public(text), public.centre_code_available(text)
  to anon, authenticated, service_role;
revoke execute on function public.my_centre_code(), public.my_platform_role() from public, anon;
grant execute on function public.my_centre_code(), public.my_platform_role() to authenticated, service_role;

-- These read across centres on purpose (sign-in lookups, sign up).
insert into internal.cross_centre_functions values
  ('public.centre_public(text)'::regprocedure),
  ('public.centre_code_available(text)'::regprocedure),
  ('public.my_centre_code()'::regprocedure),
  ('public.my_platform_role()'::regprocedure),
  ('public.create_centre(uuid, text, text, text, text, text, text, text)'::regprocedure);

-- "Forgot password" limits are per centre and username (usernames repeat
-- across centres). Service role only, as before.
drop function public.reserve_reset(text, integer);
create or replace function public.reserve_reset(p_centre uuid, p_username text, p_limit integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := lower(btrim(coalesce(p_username, '')));
begin
  perform pg_advisory_xact_lock(hashtextextended('reset:' || p_centre::text || ':' || v_name, 0));
  if (select count(*) from public.reset_requests r
      where r.centre_id = p_centre and lower(r.username) = v_name
        and r.requested_at >= now() - interval '1 hour') >= p_limit then
    return false;
  end if;
  insert into public.reset_requests (centre_id, username) values (p_centre, v_name);
  return true;
end;
$$;

revoke execute on function public.reserve_reset(uuid, text, integer) from public, anon, authenticated;
grant execute on function public.reserve_reset(uuid, text, integer) to service_role;

-- Platform staff read their own row.
grant select on table public.platform_staff to authenticated;
create policy platform_staff_select_own on public.platform_staff
  for select to authenticated
  using (user_id = (select public.current_user_id()));

select public.adopt_definer_functions();
