-- Saving an Admin's switches or a teacher's subjects replaces the whole
-- set in one transaction (functional audit F14): before, the app added
-- and removed in two requests, and a failure between them left half the
-- change. They run as the caller, so the table policies still decide
-- what may change (rows the caller cannot see are left alone).

create or replace function public.set_admin_permissions(p_user uuid, p_permissions text[])
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  delete from public.admin_permissions ap
  where ap.user_id = p_user and not (ap.permission = any (coalesce(p_permissions, '{}')));
  insert into public.admin_permissions (user_id, permission)
  select p_user, p from unnest(coalesce(p_permissions, '{}')) as p
  on conflict (user_id, permission) do nothing;
end;
$$;

create or replace function public.set_teacher_subjects(p_user uuid, p_subjects uuid[])
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  delete from public.teacher_subjects ts
  where ts.teacher_id = p_user and not (ts.subject_id = any (coalesce(p_subjects, '{}')));
  -- The trigger copies branch_id from the subject as well.
  insert into public.teacher_subjects (teacher_id, subject_id, branch_id)
  select p_user, s.id, s.branch_id from public.subjects s
  where s.id = any (coalesce(p_subjects, '{}'))
  on conflict (teacher_id, subject_id) do nothing;
end;
$$;

revoke execute on function public.set_admin_permissions(uuid, text[]) from public, anon;
revoke execute on function public.set_teacher_subjects(uuid, uuid[]) from public, anon;
grant execute on function public.set_admin_permissions(uuid, text[]) to authenticated;
grant execute on function public.set_teacher_subjects(uuid, uuid[]) to authenticated;
