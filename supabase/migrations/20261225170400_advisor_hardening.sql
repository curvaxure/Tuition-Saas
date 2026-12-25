-- Supabase security advisor, second pass (2026-12-25).
--
-- 1. Helpers that only other definer functions call are no longer callable
--    through the API. Callers run them as their owner, so nothing changes
--    for the app. Helpers used in RLS policies, and my_gate_ok (run by the
--    check_request pre-request hook as the caller), stay callable.
-- 2. internal.cross_centre_functions.fn becomes text (a reg* column blocks
--    pg_upgrade). Names are stored schema-qualified; a trigger checks them.
-- 3. pg_net moves out of public into extensions (its functions stay in the
--    net schema, so kick_dispatch and kick_chat_push are unchanged).

-- 1 -------------------------------------------------------------------
revoke execute on function public.batch_starts_on(uuid) from public, anon, authenticated;
revoke execute on function public.can_change_lecture(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.can_edit_content(uuid, uuid, uuid, uuid) from public, anon, authenticated;
revoke execute on function public.can_mark_attendance(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.can_post_content(uuid, uuid, uuid) from public, anon, authenticated;
revoke execute on function public.can_read_audit_row(text, uuid) from public, anon, authenticated;
revoke execute on function public.can_see_library(uuid) from public, anon, authenticated;
revoke execute on function public.can_upload_file(text, uuid) from public, anon, authenticated;
revoke execute on function public.centre_policy(text) from public, anon, authenticated;
revoke execute on function public.has_level(text, integer) from public, anon, authenticated;
revoke execute on function public.my_platform_role() from public, anon, authenticated;
revoke execute on function public.plan_feature_enabled(text) from public, anon, authenticated;
revoke execute on function public.require_fees_adjust(uuid) from public, anon, authenticated;
revoke execute on function public.set_admin_permissions(uuid, text[]) from public, anon, authenticated;
revoke execute on function public.staff_level(text, uuid) from public, anon, authenticated;

-- 2 -------------------------------------------------------------------
create or replace function internal.function_signature(p_fn oid)
returns text
language sql
stable
set search_path = ''
as $$
  select format('%I.%I(%s)', n.nspname, p.proname, oidvectortypes(p.proargtypes))
  from pg_catalog.pg_proc p
  join pg_catalog.pg_namespace n on n.oid = p.pronamespace
  where p.oid = p_fn;
$$;

alter table internal.cross_centre_functions
  alter column fn type text using internal.function_signature(fn::oid);

create or replace function internal.cross_centre_functions_check()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v regprocedure := pg_catalog.to_regprocedure(new.fn);
begin
  if v is null then
    raise exception 'Unknown function %', new.fn using errcode = 'undefined_function';
  end if;
  new.fn := internal.function_signature(v::oid);
  return new;
end;
$$;

create trigger cross_centre_functions_check
  before insert or update on internal.cross_centre_functions
  for each row execute function internal.cross_centre_functions_check();

create or replace function public.adopt_definer_functions()
returns integer
language plpgsql
set search_path = ''
as $$
declare
  f record;
  n integer := 0;
begin
  -- A new owner needs CREATE on the schema at the moment of the change.
  grant create on schema public to app_definer;
  for f in
    select p.oid::regprocedure as sig
    from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and p.prosecdef
      and p.proowner <> 'app_definer'::regrole
      and p.oid not in (select pg_catalog.to_regprocedure(c.fn)::oid
                        from internal.cross_centre_functions c
                        where pg_catalog.to_regprocedure(c.fn) is not null)
  loop
    execute format('alter function %s owner to app_definer', f.sig);
    n := n + 1;
  end loop;
  revoke create on schema public from app_definer;
  return n;
end;
$$;

do $$
begin
  if exists (select 1 from internal.cross_centre_functions
             where pg_catalog.to_regprocedure(fn) is null) then
    raise exception 'cross_centre_functions has a name that does not resolve';
  end if;
end;
$$;

-- 3 -------------------------------------------------------------------
drop extension if exists pg_net;
create extension pg_net with schema extensions;

select public.adopt_definer_functions();
