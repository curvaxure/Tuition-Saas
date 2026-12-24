-- SaaS unit M1d: student import from Excel. See
-- context/specs/M1-website-signup-onboarding.md. Additive only.

-- Which of these usernames are already used at the caller's centre
-- (lower case). Staff only; the import checks a whole sheet in one call.
create or replace function public.usernames_taken(p_names text[])
returns text[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(array_agg(distinct lower(p.username)), '{}')
  from public.profiles p
  where p.centre_id = public.my_centre()
    and public.my_role() in ('super_admin', 'admin')
    and lower(p.username) = any (select lower(x) from unnest(coalesce(p_names, '{}')) x);
$$;

revoke execute on function public.usernames_taken(text[]) from public, anon;
grant execute on function public.usernames_taken(text[]) to authenticated, service_role;

select public.adopt_definer_functions();
