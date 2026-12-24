-- Access helpers used by every RLS policy.
-- Only current_user_id() knows where the user id comes from (Supabase
-- auth.uid() today; current_setting('app.user_id') on Neon).
-- A deactivated or deleted user has no role, so every policy denies them.

create or replace function public.current_user_id()
returns uuid
language sql
stable
set search_path = ''
as $$
  select auth.uid();
$$;

create or replace function public.my_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select p.role
  from public.profiles p
  where p.id = public.current_user_id()
    and p.is_active
    and p.deleted_at is null;
$$;

-- Branches the user may act in: every branch for a SuperAdmin, their
-- staff_branches for Admins and Teachers, none for Students (their
-- branch comes from the enrolment, Unit 10).
create or replace function public.my_branches()
returns uuid[]
language sql
stable
security definer
set search_path = ''
as $$
  select case public.my_role()
    when 'super_admin' then
      coalesce((select array_agg(b.id) from public.branches b), '{}')
    when 'admin' then
      coalesce((select array_agg(sb.branch_id) from public.staff_branches sb
                where sb.user_id = public.current_user_id()), '{}')
    when 'teacher' then
      coalesce((select array_agg(sb.branch_id) from public.staff_branches sb
                where sb.user_id = public.current_user_id()), '{}')
    else '{}'::uuid[]
  end;
$$;

-- True when the user may use an admin area: always for a SuperAdmin,
-- for an Admin only if that switch is on, never for anyone else.
create or replace function public.has_perm(permission text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case public.my_role()
    when 'super_admin' then true
    when 'admin' then exists (
      select 1 from public.admin_permissions ap
      where ap.user_id = public.current_user_id()
        and ap.permission = has_perm.permission
    )
    else false
  end;
$$;

revoke execute on function
  public.current_user_id(), public.my_role(), public.my_branches(), public.has_perm(text)
  from public, anon;
grant execute on function
  public.current_user_id(), public.my_role(), public.my_branches(), public.has_perm(text)
  to authenticated;
