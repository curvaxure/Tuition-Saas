-- Removing a teacher from a branch ends their access there (security
-- audit H3).
--
-- Teaching assignments and lecture ownership are stored apart from
-- branch membership, so the teacher checks below also require that the
-- teacher still belongs to the lecture's branch. Removal itself is
-- refused while the teacher still has a running assignment in the
-- branch: end or move those classes first (as for an assignment with
-- lectures still to come).

create or replace function public.can_see_lecture(
  p_branch uuid, p_batch uuid, p_subject uuid, p_teacher uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
  select case public.my_role()
    when 'super_admin' then true
    when 'admin' then p_branch = any (public.my_branches())
    when 'teacher' then
      public.is_staff_of(p_branch)
      and (
        p_teacher = public.current_user_id()
        or exists (
          select 1 from public.teacher_assignments a
          where a.teacher_id = public.current_user_id()
            and a.batch_id = p_batch
            and a.subject_id = p_subject
            and coalesce(a.ends_on, 'infinity'::date) >= public.today_ist()
        )
      )
    when 'student' then p_batch = any (public.my_batches())
    else false
  end
  ), false);
$$;

create or replace function public.can_mark_attendance(p_branch uuid, p_teacher uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
  select public.can_act('academics', p_branch)
    or (public.my_role() = 'teacher' and p_teacher = public.current_user_id()
        and public.is_staff_of(p_branch))
  ), false);
$$;

create or replace function public.can_post_content(p_branch uuid, p_batch uuid, p_subject uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
  select public.can_act('academics', p_branch)
    or (
      public.my_role() = 'teacher'
      and public.is_staff_of(p_branch)
      and exists (
        select 1 from public.teacher_assignments a
        where a.teacher_id = public.current_user_id()
          and a.batch_id = p_batch
          and a.subject_id = p_subject
          and coalesce(a.ends_on, 'infinity'::date) >= public.today_ist()
      )
    )
  ), false);
$$;

create or replace function public.can_change_lecture(p_branch uuid, p_teacher uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
  select public.can_act('academics', p_branch)
    or (
      public.my_role() = 'teacher'
      and p_teacher = public.current_user_id()
      and public.is_staff_of(p_branch)
      and not exists (
        select 1 from public.app_settings s
        where s.key = 'teachers_change_lectures' and s.value = 'false'::jsonb
      )
    )
  ), false);
$$;

-- Also drops the teacher's subjects of that branch. Refused while the
-- teacher still has a running assignment there.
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
  if exists (
    select 1
    from public.teacher_assignments a
    join public.academic_years y on y.id = a.academic_year_id
    where a.teacher_id = p_user
      and a.branch_id = p_branch
      and coalesce(a.ends_on, y.ends_on) >= public.today_ist()
  ) then
    raise exception 'End or move this teacher''s classes in this branch first'
      using errcode = 'check_violation', hint = 'teacher_has_classes';
  end if;
  delete from public.teacher_subjects ts where ts.teacher_id = p_user and ts.branch_id = p_branch;
  delete from public.staff_branches sb where sb.user_id = p_user and sb.branch_id = p_branch;
end;
$$;
