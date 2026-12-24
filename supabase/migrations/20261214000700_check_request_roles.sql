-- check_request() (20261214000100) called current_user_id() for every
-- role, and anon and service_role may not run it, so their API calls
-- failed. Only the authenticated role is checked now, before anything
-- else is called (plpgsql "or" does not promise to stop early).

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
