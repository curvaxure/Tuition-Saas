-- Platform staff have no centre profile, so my_gate_ok() is false for them
-- and the pre-request check (check_request) stopped every console call,
-- platform_me included: the platform owner could not sign in on web
-- ("You don't have access"). Found by the browser check (2026-12-25).
-- Additive: one new helper and create or replace of check_request.

create or replace function public.is_platform_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.platform_staff s
    where s.user_id = public.current_user_id() and s.is_active
  );
$$;

revoke execute on function public.is_platform_staff() from public, anon;
grant execute on function public.is_platform_staff() to authenticated;

create or replace function public.check_request()
returns void
language plpgsql
stable
set search_path = ''
as $$
declare
  v_path text;
  v_method text;
begin
  if current_user::text <> 'authenticated' then
    return;
  end if;
  if public.current_user_id() is null or public.my_gate_ok() then
    return;
  end if;
  -- The company's team: no centre gate applies; platform_* functions check
  -- the staff role themselves (internal.platform_check).
  if public.is_platform_staff() then
    return;
  end if;
  v_path := regexp_replace(coalesce(current_setting('request.path', true), ''), '^/rest/v1', '');
  v_method := coalesce(current_setting('request.method', true), '');
  if v_path in ('/rpc/my_gate', '/rpc/give_consent')
     or (v_method in ('GET', 'HEAD') and v_path in (
       '/profiles', '/admin_permissions', '/branches', '/academic_years', '/policy_versions'))
  then
    return;
  end if;
  raise exception 'Finish the account steps first' using errcode = '42501', hint = 'gate';
end;
$$;

select public.adopt_definer_functions();
