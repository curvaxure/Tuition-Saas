-- Unit 11: the branches a teacher works in (owner's answer 2026-12-10).
-- The SuperAdmin adds and removes any branch; an Admin with the Accounts
-- switch adds an existing teacher (found by exact username) to their own
-- branch, or takes a teacher off it. A teacher keeps at least one branch:
-- to remove the last one, delete the account instead.

-- Exact username (any case) to id and name, so an Admin can add a teacher
-- who works only in other branches. Nothing else about them is shown.
create or replace function public.find_teacher(p_username text)
returns table (id uuid, full_name text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (public.my_role() = 'super_admin' or (public.my_role() = 'admin' and public.has_perm('accounts'))) then
    raise exception 'Not allowed' using errcode = 'insufficient_privilege';
  end if;
  return query
    select p.id, p.full_name
    from public.profiles p
    where p.role = 'teacher'
      and lower(p.username) = lower(btrim(p_username))
      and p.deleted_at is null
      and p.anonymised_at is null;
end;
$$;

create or replace function public.add_teacher_branch(p_user uuid, p_branch uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.can_act('accounts', p_branch) then
    raise exception 'Not allowed' using errcode = 'insufficient_privilege';
  end if;
  if not exists (
    select 1 from public.profiles p
    where p.id = p_user and p.role = 'teacher' and p.deleted_at is null and p.anonymised_at is null
  ) then
    raise exception 'Teacher not found' using errcode = 'no_data_found';
  end if;
  insert into public.staff_branches (user_id, branch_id)
  values (p_user, p_branch)
  on conflict do nothing;
end;
$$;

-- Also drops the teacher's subjects of that branch.
create or replace function public.remove_teacher_branch(p_user uuid, p_branch uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.can_act('accounts', p_branch) then
    raise exception 'Not allowed' using errcode = 'insufficient_privilege';
  end if;
  if not exists (
    select 1 from public.profiles p
    join public.staff_branches sb on sb.user_id = p.id and sb.branch_id = p_branch
    where p.id = p_user and p.role = 'teacher'
  ) then
    raise exception 'Teacher not found in this branch' using errcode = 'no_data_found';
  end if;
  if (select count(*) from public.staff_branches sb where sb.user_id = p_user) <= 1 then
    raise exception 'A teacher needs at least one branch; delete the account instead'
      using errcode = 'check_violation';
  end if;
  delete from public.teacher_subjects ts where ts.teacher_id = p_user and ts.branch_id = p_branch;
  delete from public.staff_branches sb where sb.user_id = p_user and sb.branch_id = p_branch;
end;
$$;

revoke execute on function
  public.find_teacher(text), public.add_teacher_branch(uuid, uuid),
  public.remove_teacher_branch(uuid, uuid)
  from public, anon;
grant execute on function
  public.find_teacher(text), public.add_teacher_branch(uuid, uuid),
  public.remove_teacher_branch(uuid, uuid)
  to authenticated;
