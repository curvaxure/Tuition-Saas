-- A teacher who works in several branches (owner decision 2026-12-14,
-- security audit H2): an Accounts Admin of any one of those branches may
-- reset the password ('reset'); renaming, changing details, deactivating
-- and deleting ('edit', 'delete') need Accounts in every branch of the
-- teacher, or the SuperAdmin.

create or replace function public.can_manage_person(p_user uuid, p_action text default 'edit')
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select case
      when p.id = public.current_user_id() or p.role = 'super_admin' then false
      when public.my_role() = 'super_admin' then true
      when public.my_role() is distinct from 'admin' or not public.has_perm('accounts') then false
      when p.role = 'student' then exists (
        select 1 from public.students s
        where s.id = p.id and s.branch_id = any (public.my_branches())
      )
      when p.role = 'teacher' then
        exists (
          select 1 from public.staff_branches sb
          where sb.user_id = p.id and sb.branch_id = any (public.my_branches())
        )
        and (
          p_action = 'reset'
          or not exists (
            select 1 from public.staff_branches sb
            where sb.user_id = p.id and not (sb.branch_id = any (public.my_branches()))
          )
        )
      else false
    end
    from public.profiles p
    where p.id = p_user
  ), false);
$$;

create or replace function public.require_password_change(p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.can_manage_person(p_user, 'reset') then
    raise exception 'Not allowed' using errcode = 'insufficient_privilege';
  end if;
  update public.profiles set must_change_password = true where id = p_user;
end;
$$;
