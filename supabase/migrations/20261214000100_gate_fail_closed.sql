-- Gates fail closed (security audit H1, H4, M3, M4, L6).
--
-- my_role() is null for an account stopped at a gate (must change its
-- password, has not given consent) and for a stopped account. A check
-- written as "role not in (...)" or "not (... = role ...)" is then null,
-- and plpgsql skips the "raise". Three layers close this:
--
-- 1. check_request(): PostgREST runs it before every API call. A signed-in
--    account whose gate is not 'ok' may only make the calls the gate
--    screens need (its profile, permissions, branches, years, the policy,
--    my_gate, give_consent). Password changes go through Auth, not here.
-- 2. The shared yes/no helpers return false, never null.
-- 3. The entry points the audit named raise when my_role() is null.

-- ---------------------------------------------------------------------
-- 1. Every API call
-- ---------------------------------------------------------------------

-- Runs as the caller (not security definer), so current_user is the API
-- role: anon and service_role pass; authenticated is checked.
create or replace function public.check_request()
returns void
language plpgsql
stable
set search_path = ''
as $$
declare
  v_path text := regexp_replace(coalesce(current_setting('request.path', true), ''), '^/rest/v1', '');
  v_method text := coalesce(current_setting('request.method', true), '');
begin
  if current_user::text <> 'authenticated' or public.current_user_id() is null then
    return;
  end if;
  if public.my_gate_ok() then
    return;
  end if;
  if v_path in ('/rpc/my_gate', '/rpc/give_consent')
     or (v_method in ('GET', 'HEAD') and v_path in (
       '/profiles', '/admin_permissions', '/branches', '/academic_years', '/policy_versions'))
  then
    return;
  end if;
  raise exception 'Finish the account steps first' using errcode = '42501', hint = 'gate';
end;
$$;

revoke execute on function public.check_request() from public;
grant execute on function public.check_request() to anon, authenticated, service_role;

alter role authenticator set pgrst.db_pre_request = 'public.check_request';
notify pgrst, 'reload config';

-- ---------------------------------------------------------------------
-- 2. Yes/no helpers: false, never null
-- ---------------------------------------------------------------------

-- has_perm: from 20261209000400_access_helpers.sql; false, never null.
create or replace function public.has_perm(permission text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
  select case public.my_role()
    when 'super_admin' then true
    when 'admin' then exists (
      select 1 from public.admin_permissions ap
      where ap.user_id = public.current_user_id()
        and ap.permission = has_perm.permission
    )
    else false
  end
  ), false);
$$;

-- can_act: from 20261210000100_org_setup.sql; false, never null.
create or replace function public.can_act(permission text, branch uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
  select case public.my_role()
    when 'super_admin' then true
    when 'admin' then branch = any (public.my_branches()) and public.has_perm(can_act.permission)
    else false
  end
  ), false);
$$;

-- is_staff_of: from 20261210000100_org_setup.sql; false, never null.
create or replace function public.is_staff_of(branch uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
  select public.my_role() in ('super_admin', 'admin', 'teacher')
     and branch = any (public.my_branches())
  ), false);
$$;

-- can_upload_file: from 20261213000600_doubt_forum.sql; false, never null.
create or replace function public.can_upload_file(p_area text, p_branch uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
  select case p_area
    -- Logos are branding: SuperAdmin only.
    when 'logo' then public.my_role() = 'super_admin'
    when 'org_logo' then public.my_role() = 'super_admin'
    -- Content: teachers of the branch and Academics Admins. Which batch
    -- and subject is checked when the file is attached.
    when 'content' then public.can_act('academics', p_branch)
      or (public.my_role() = 'teacher' and public.is_staff_of(p_branch))
    -- Answers: students of the branch. Which assignment is checked when
    -- they submit.
    when 'submission' then public.my_role() = 'student' and exists (
      select 1 from public.students s
      where s.id = public.current_user_id() and s.branch_id = p_branch)
    -- Announcement attachments: Announcements Admins and teachers of the
    -- branch.
    when 'announcement' then public.can_act('announcements', p_branch)
      or (public.my_role() = 'teacher' and public.is_staff_of(p_branch))
    -- Doubts: students, teachers and Academics Admins of the branch.
    -- Which doubt is checked when the file is attached.
    when 'doubt' then public.feature_on('doubtForum') and (
      public.can_act('academics', p_branch)
      or (public.my_role() = 'teacher' and public.is_staff_of(p_branch))
      or (public.my_role() = 'student' and exists (
        select 1 from public.students s
        where s.id = public.current_user_id() and s.branch_id = p_branch)))
    else false
  end
  ), false);
$$;

-- can_view_file: from 20261211001000_org_logo.sql; false, never null.
create or replace function public.can_view_file(p_area text, p_branch uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
  select case p_area
    when 'logo' then public.my_role() = 'super_admin' or public.is_staff_of(p_branch)
    when 'org_logo' then coalesce(public.my_role(), '') in ('super_admin', 'admin', 'teacher')
    when 'receipt' then public.can_act('fees', p_branch)
    else false
  end
  ), false);
$$;

-- can_see_lecture: from 20261211000300_timetable.sql; false, never null.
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
      p_teacher = public.current_user_id()
      or exists (
        select 1 from public.teacher_assignments a
        where a.teacher_id = public.current_user_id()
          and a.batch_id = p_batch
          and a.subject_id = p_subject
          and coalesce(a.ends_on, 'infinity'::date) >= public.today_ist()
      )
    when 'student' then p_batch = any (public.my_batches())
    else false
  end
  ), false);
$$;

-- can_change_lecture: from 20261211000400_lecture_changes.sql; false, never null.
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
      and not exists (
        select 1 from public.app_settings s
        where s.key = 'teachers_change_lectures' and s.value = 'false'::jsonb
      )
    )
  ), false);
$$;

-- can_mark_attendance: from 20261211000500_attendance.sql; false, never null.
create or replace function public.can_mark_attendance(p_branch uuid, p_teacher uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
  select public.can_act('academics', p_branch)
    or (public.my_role() = 'teacher' and p_teacher = public.current_user_id())
  ), false);
$$;

-- can_post_content: from 20261211001100_content.sql; false, never null.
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

-- can_edit_content: from 20261211001100_content.sql; false, never null.
create or replace function public.can_edit_content(
  p_branch uuid, p_batch uuid, p_subject uuid, p_author uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
  select public.can_act('academics', p_branch)
    or (p_author = public.current_user_id()
        and public.can_post_content(p_branch, p_batch, p_subject))
  ), false);
$$;

-- can_see_submission: from 20261211001400_assignments.sql; false, never null.
create or replace function public.can_see_submission(p_student uuid, p_assignment uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
  select exists (
    select 1 from public.assignments a
    where a.id = p_assignment and a.deleted_at is null
      and (
        (public.my_role() = 'student' and p_student = public.current_user_id()
         and a.batch_id = any (public.my_batches()))
        or (public.my_role() in ('teacher', 'admin', 'super_admin')
            and public.can_see_lecture(a.branch_id, a.batch_id, a.subject_id, a.created_by))
      )
  )
  ), false);
$$;

-- can_read_announcement: from 20261211001500_announcements.sql; false, never null.
create or replace function public.can_read_announcement(
  p_status text, p_author uuid, p_branch uuid, p_class uuid, p_batch uuid, p_role text
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
  select p_author = public.current_user_id()
    or public.my_role() = 'super_admin'
    or (public.my_role() = 'admin'
        and (p_branch = any (public.my_branches()) or (p_branch is null and p_status = 'published')))
    or (p_status = 'published' and public.my_role() in ('student', 'teacher')
        and public.in_audience(public.current_user_id(), p_branch, p_class, p_batch, p_role))
  ), false);
$$;

-- can_read_pay_line: from 20261213000100_teacher_pay.sql; false, never null.
create or replace function public.can_read_pay_line(p_line uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
  select exists (
    select 1 from public.pay_lines pl
    where pl.id = p_line
      and (public.can_act('teacher_pay', pl.branch_id)
           or (public.my_role() = 'teacher' and pl.teacher_id = public.current_user_id()))
  )
  ), false);
$$;

-- can_see_quiz: from 20261213000300_quizzes.sql; false, never null.
create or replace function public.can_see_quiz(p_quiz uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
  select exists (
    select 1 from public.quizzes q
    where q.id = p_quiz and q.deleted_at is null
      and (
        (public.my_role() = 'student' and q.status = 'published'
         and q.batch_id = any (public.my_batches()))
        or (public.my_role() in ('teacher', 'admin', 'super_admin')
            and public.can_see_lecture(q.branch_id, q.batch_id, q.subject_id, q.created_by))
      )
  )
  ), false);
$$;

-- can_see_exam: from 20261213000400_exams.sql; false, never null.
create or replace function public.can_see_exam(p_exam uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
  select exists (
    select 1 from public.exams e
    where e.id = p_exam and e.deleted_at is null
      and case public.my_role()
        when 'super_admin' then true
        when 'admin' then e.branch_id = any (public.my_branches())
        when 'teacher' then exists (
          select 1 from public.teacher_assignments a
          where a.teacher_id = public.current_user_id() and a.batch_id = e.batch_id
            and coalesce(a.ends_on, 'infinity'::date) >= public.today_ist())
        when 'student' then e.results_published_at is not null
          and e.batch_id = any (public.my_batches())
        else false
      end
  )
  ), false);
$$;

-- can_see_doubt: from 20261213000600_doubt_forum.sql; false, never null.
create or replace function public.can_see_doubt(p_doubt uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
  select public.feature_on('doubtForum') and exists (
    select 1 from public.doubts d
    where d.id = p_doubt and d.deleted_at is null
      and (
        (public.my_role() = 'student' and d.batch_id = any (public.my_batches())
         and (d.hidden_at is null or d.student_id = public.current_user_id()))
        or (public.my_role() in ('teacher', 'admin', 'super_admin')
            and public.can_see_lecture(d.branch_id, d.batch_id, d.subject_id, null))
      )
  )
  ), false);
$$;

-- can_view_doubt_file: from 20261213000600_doubt_forum.sql; false, never null.
create or replace function public.can_view_doubt_file(p_file uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
  select exists (
    select 1 from public.doubts d
    where d.file_id = p_file and public.can_see_doubt(d.id)
  ) or exists (
    select 1 from public.doubt_replies r
    where r.file_id = p_file and public.can_see_doubt(r.doubt_id)
      and (r.hidden_at is null or public.my_role() <> 'student')
  )
  ), false);
$$;

-- ---------------------------------------------------------------------
-- 3. Entry points: no role, no call
-- ---------------------------------------------------------------------

-- save_announcement: from 20261211001500_announcements.sql, with the gate guard.
create or replace function public.save_announcement(
  p_id uuid,
  p_branch uuid,
  p_class uuid,
  p_batch uuid,
  p_role text,
  p_title text,
  p_body text,
  p_file uuid,
  p_action text,
  p_publish_at timestamptz
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.current_user_id();
  v_role text := public.my_role();
  v_row public.announcements;
  v_branch uuid := p_branch;
  v_title text := btrim(coalesce(p_title, ''));
  v_body text := btrim(coalesce(p_body, ''));
  v_year uuid := (select y.id from public.academic_years y where y.is_current);
  v_status text;
begin
  if public.my_role() is null then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if me is null or v_role not in ('super_admin', 'admin', 'teacher') then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_action is null or p_action not in ('draft', 'submit', 'publish', 'schedule')
     or (v_role = 'teacher' and p_action not in ('draft', 'submit'))
     or (v_role <> 'teacher' and p_action = 'submit') then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if length(v_title) not between 1 and 120 or length(v_body) not between 1 and 4000 then
    raise exception 'bad title or message' using errcode = '23514', hint = 'text';
  end if;
  if p_role is null or p_role not in ('everyone', 'students', 'teachers')
     or (p_class is not null and p_batch is not null) then
    raise exception 'bad audience' using errcode = '23514', hint = 'audience';
  end if;

  -- The batch or class decides the branch.
  if p_batch is not null then
    select b.branch_id into v_branch from public.batches b where b.id = p_batch and b.is_active;
  elsif p_class is not null then
    select c.branch_id into v_branch from public.classes c where c.id = p_class;
  end if;
  if (p_batch is not null or p_class is not null) and v_branch is null then
    raise exception 'bad audience' using errcode = '23514', hint = 'audience';
  end if;

  -- Who may address this audience.
  if v_role = 'teacher' then
    if p_batch is null or not (p_batch = any (public.my_batches())) or p_role <> 'students' then
      raise exception 'teachers post to one of their batches' using errcode = '23514', hint = 'audience';
    end if;
  elsif v_branch is null then
    if v_role <> 'super_admin' then
      raise exception 'not allowed' using errcode = '42501';
    end if;
  elsif not public.can_act('announcements', v_branch) then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  if p_action = 'schedule'
     and (p_publish_at is null or p_publish_at < now() + interval '5 minutes'
          or p_publish_at > now() + interval '60 days') then
    raise exception 'bad time' using errcode = '23514', hint = 'publish_at';
  end if;

  v_status := case p_action
    when 'draft' then 'draft'
    when 'submit' then 'pending'
    when 'schedule' then 'scheduled'
    else 'draft' -- 'publish' saves first, then publishes below
  end;

  if p_id is null then
    if p_file is not null then
      perform public.check_announcement_file(p_file);
    end if;
    insert into public.announcements (branch_id, class_id, batch_id, audience_role, academic_year_id,
                                      title, body, file_id, status, publish_at, created_by)
    values (v_branch, case when p_batch is null then p_class end, p_batch, p_role, v_year,
            v_title, v_body, p_file, v_status,
            case when v_status = 'scheduled' then p_publish_at end, me)
    returning * into v_row;
  else
    select * into v_row from public.announcements a where a.id = p_id and a.deleted_at is null for update;
    -- The author (not once published), or an Admin who may post to the
    -- post's branch (drafts, waiting, scheduled and rejected posts).
    if not found or v_row.status = 'published'
       or not (
         (v_row.created_by = me and (v_role <> 'teacher' or v_row.status in ('draft', 'pending', 'rejected')))
         or (v_role <> 'teacher'
             and (v_role = 'super_admin' or public.can_act('announcements', v_row.branch_id)))
       ) then
      raise exception 'not allowed' using errcode = '42501';
    end if;
    if p_file is not null and p_file is distinct from v_row.file_id then
      perform public.check_announcement_file(p_file);
    end if;
    if v_row.file_id is not null and p_file is distinct from v_row.file_id then
      update public.files set deleted_at = now() where id = v_row.file_id;
    end if;
    update public.announcements
    set branch_id = v_branch, class_id = case when p_batch is null then p_class end,
        batch_id = p_batch, audience_role = p_role, title = v_title, body = v_body,
        file_id = p_file, status = v_status,
        publish_at = case when v_status = 'scheduled' then p_publish_at end,
        reject_reason = null,
        decided_by = case when p_action = 'publish' and v_row.created_by <> me then me end,
        decided_at = case when p_action = 'publish' and v_row.created_by <> me then now() end
    where id = p_id
    returning * into v_row;
  end if;

  if p_action = 'publish' then
    perform public.publish_announcement(v_row.id);
  elsif p_action = 'submit' then
    perform public.notify(sb.user_id, 'announcement_pending',
      left('Waiting for approval: ' || v_title, 120),
      (select p.full_name from public.profiles p where p.id = me) || ' wrote a post for '
        || (select b.name from public.batches b where b.id = p_batch) || '.',
      jsonb_build_object('screen', '/staff/announcements?tab=approvals'), v_branch, false)
    from public.staff_branches sb
    join public.profiles p on p.id = sb.user_id and p.role = 'admin' and p.is_active
    join public.admin_permissions ap on ap.user_id = sb.user_id and ap.permission = 'announcements'
    where sb.branch_id = v_branch;
  end if;
  return v_row.id;
end;
$$;

-- delete_announcement: from 20261211001500_announcements.sql, with the gate guard.
create or replace function public.delete_announcement(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.announcements;
begin
  if public.my_role() is null then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select * into v_row from public.announcements a where a.id = p_id and a.deleted_at is null for update;
  if not found or not (
    (v_row.created_by = public.current_user_id() and v_row.status <> 'published')
    or public.my_role() = 'super_admin'
    or (v_row.branch_id is not null and public.can_act('announcements', v_row.branch_id))
  ) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  update public.announcements set deleted_at = now() where id = p_id;
  if v_row.file_id is not null then
    update public.files set deleted_at = now() where id = v_row.file_id;
  end if;
end;
$$;

-- student_attendance: from 20261211000600_leave_requests.sql, with the gate guard.
create or replace function public.student_attendance(p_student uuid, p_from date, p_to date)
returns table (
  lecture_id uuid,
  starts_at timestamptz,
  subject_name text,
  batch_name text,
  status text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if public.my_role() is null then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 366 then
    raise exception 'Choose at most a year' using errcode = 'check_violation', hint = 'range_too_long';
  end if;
  if not (
    (p_student = public.current_user_id() and public.my_role() = 'student')
    or public.my_role() = 'super_admin'
    or (public.my_role() = 'admin' and exists (
      select 1 from public.students st
      where st.id = p_student and st.branch_id = any (public.my_branches())
    ))
  ) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;

  return query
  select l.id, l.starts_at, s.name, b.name,
         coalesce(a.status, case when public.on_leave(p_student, l.starts_at) then 'on_leave' end)
  from public.enrolments e
  join public.lectures l on l.batch_id = e.batch_id
  join public.subjects s on s.id = l.subject_id
  join public.batches b on b.id = l.batch_id
  left join public.attendance a on a.lecture_id = l.id and a.student_id = p_student
  where e.student_id = p_student
    and l.status = 'scheduled'
    and l.starts_at <= now()
    and l.starts_at >= (p_from::timestamp at time zone 'Asia/Kolkata')
    and l.starts_at < ((p_to + 1)::timestamp at time zone 'Asia/Kolkata')
    and (l.starts_at at time zone 'Asia/Kolkata')::date >= e.starts_on
    and (l.starts_at at time zone 'Asia/Kolkata')::date <= coalesce(e.ends_on, 'infinity'::date)
    and not public.lecture_on_holiday(l.batch_id, l.starts_at)
  order by l.starts_at desc;
end;
$$;

-- save_attendance: from 20261211000600_leave_requests.sql, with the gate guard.
create or replace function public.save_attendance(
  p_lecture uuid,
  p_absent uuid[] default '{}',
  p_late uuid[] default '{}'
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lecture public.lectures;
  v_absent uuid[] := coalesce(p_absent, '{}');
  v_late uuid[] := coalesce(p_late, '{}');
  v_roster uuid[];
begin
  if public.my_role() is null then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select * into v_lecture from public.lectures l where l.id = p_lecture for update;
  if not found then
    raise exception 'Lecture not found' using errcode = 'no_data_found';
  end if;
  if not public.can_mark_attendance(v_lecture.branch_id, v_lecture.teacher_id) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if v_lecture.status <> 'scheduled' then
    raise exception 'A cancelled lecture takes no attendance'
      using errcode = 'check_violation', hint = 'attendance_cancelled';
  end if;
  if public.lecture_on_holiday(v_lecture.batch_id, v_lecture.starts_at) then
    raise exception 'A lecture on a holiday takes no attendance'
      using errcode = 'check_violation', hint = 'attendance_holiday';
  end if;
  if v_lecture.starts_at > now() then
    raise exception 'Attendance opens when the lecture starts'
      using errcode = 'check_violation', hint = 'attendance_early';
  end if;
  if not public.can_act('academics', v_lecture.branch_id)
     and now() > v_lecture.ends_at + interval '48 hours' then
    raise exception 'Attendance closes 48 hours after the lecture'
      using errcode = 'check_violation', hint = 'attendance_closed';
  end if;
  if v_absent && v_late then
    raise exception 'A student cannot be both absent and late' using errcode = 'check_violation';
  end if;

  select coalesce(array_agg(r.student_id), '{}') into v_roster
  from public.lecture_roster(p_lecture) r;
  if not (v_absent || v_late) <@ v_roster then
    raise exception 'A student is not in this batch on the lecture''s day'
      using errcode = 'check_violation', hint = 'attendance_not_in_batch';
  end if;

  insert into public.attendance (lecture_id, student_id, batch_id, status, marked_by)
  select p_lecture, s, v_lecture.batch_id,
         case when public.on_leave(s, v_lecture.starts_at) then 'on_leave'
              when s = any (v_absent) then 'absent'
              when s = any (v_late) then 'late'
              else 'present' end,
         public.current_user_id()
  from unnest(v_roster) s
  on conflict (lecture_id, student_id) do update
    set status = excluded.status, marked_by = excluded.marked_by, marked_at = now()
    where public.attendance.status is distinct from excluded.status;

  return cardinality(v_roster);
end;
$$;

-- attendance_sheet: from 20261211000600_leave_requests.sql, with the gate guard.
create or replace function public.attendance_sheet(p_lecture uuid)
returns table (
  student_id uuid,
  full_name text,
  admission_no text,
  status text,
  marked_at timestamptz,
  on_leave boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_lecture public.lectures;
begin
  if public.my_role() is null then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select * into v_lecture from public.lectures l where l.id = p_lecture;
  if not found
     or coalesce(public.my_role(), '') not in ('super_admin', 'admin', 'teacher')
     or not public.can_see_lecture(v_lecture.branch_id, v_lecture.batch_id,
                                   v_lecture.subject_id, v_lecture.teacher_id) then
    raise exception 'Lecture not found' using errcode = 'no_data_found';
  end if;

  return query
  select r.student_id, p.full_name, s.admission_no,
         coalesce(a.status, case when lv.on_leave then 'on_leave' end),
         a.marked_at, lv.on_leave
  from public.lecture_roster(p_lecture) r
  join public.profiles p on p.id = r.student_id
  join public.students s on s.id = r.student_id
  cross join lateral (select public.on_leave(r.student_id, v_lecture.starts_at) as on_leave) lv
  left join public.attendance a on a.lecture_id = p_lecture and a.student_id = r.student_id
  order by lower(p.full_name), s.admission_no;
end;
$$;

-- attendance_board: from 20261211000600_leave_requests.sql, with the gate guard.
create or replace function public.attendance_board(
  p_day date,
  p_branch uuid default null,
  p_teacher uuid default null
)
returns table (
  lecture_id uuid,
  batch_id uuid,
  batch_name text,
  subject_name text,
  teacher_id uuid,
  teacher_name text,
  room_name text,
  starts_at timestamptz,
  ends_at timestamptz,
  status text,
  on_holiday boolean,
  students integer,
  marked boolean,
  present integer,
  late integer,
  absent integer,
  on_leave integer
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if public.my_role() is null then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if coalesce(public.my_role(), '') not in ('super_admin', 'admin', 'teacher') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;

  return query
  select l.id, l.batch_id, b.name, s.name, l.teacher_id, p.full_name, r.name,
         l.starts_at, l.ends_at, l.status,
         public.lecture_on_holiday(l.batch_id, l.starts_at),
         (select count(*)::int from public.lecture_roster(l.id)),
         exists (select 1 from public.attendance a where a.lecture_id = l.id),
         (select count(*)::int from public.attendance a where a.lecture_id = l.id and a.status = 'present'),
         (select count(*)::int from public.attendance a where a.lecture_id = l.id and a.status = 'late'),
         (select count(*)::int from public.attendance a where a.lecture_id = l.id and a.status = 'absent'),
         (select count(*)::int from public.lecture_roster(l.id) rr
          where public.on_leave(rr.student_id, l.starts_at))
  from public.lectures l
  join public.batches b on b.id = l.batch_id
  join public.subjects s on s.id = l.subject_id
  join public.profiles p on p.id = l.teacher_id
  left join public.rooms r on r.id = l.room_id
  where l.starts_at >= (p_day::timestamp at time zone 'Asia/Kolkata')
    and l.starts_at < ((p_day + 1)::timestamp at time zone 'Asia/Kolkata')
    and (p_branch is null or l.branch_id = p_branch)
    and (p_teacher is null or l.teacher_id = p_teacher)
    and public.can_see_lecture(l.branch_id, l.batch_id, l.subject_id, l.teacher_id)
  order by l.starts_at, b.name;
end;
$$;

-- decide_teacher_leave: from 20261212000100_teacher_leave.sql, with the gate guard.
create or replace function public.decide_teacher_leave(p_id uuid, p_approve boolean, p_note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.teacher_leaves;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_allowed boolean;
begin
  if public.my_role() is null then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select * into v_row from public.teacher_leaves tl where tl.id = p_id for update;
  if not found or not (
    public.my_role() = 'super_admin'
    or (public.my_role() = 'admin' and public.teacher_in_my_branches(v_row.teacher_id))
  ) then
    raise exception 'Request not found' using errcode = 'no_data_found';
  end if;
  select public.my_role() = 'super_admin' or exists (
    select 1 from public.staff_branches sb
    where sb.user_id = v_row.teacher_id and public.can_act('academics', sb.branch_id)
  ) into v_allowed;
  if not v_allowed then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if v_row.status <> 'pending' then
    raise exception 'This request was already decided or withdrawn'
      using errcode = 'check_violation', hint = 'leave_decided';
  end if;
  if p_approve is null then
    raise exception 'Approve or reject' using errcode = 'check_violation';
  end if;
  if not p_approve and v_note is null then
    raise exception 'Write why it is not approved'
      using errcode = 'check_violation', hint = 'decision_note_required';
  end if;
  if length(v_note) > 300 then
    raise exception 'At most 300 characters' using errcode = 'check_violation';
  end if;

  update public.teacher_leaves set
    status = case when p_approve then 'approved' else 'rejected' end,
    decision_note = v_note,
    decided_by = public.current_user_id(),
    decided_at = now()
  where id = p_id;

  perform public.notify(v_row.teacher_id,
    case when p_approve then 'teacher_leave_approved' else 'teacher_leave_rejected' end,
    case when p_approve then 'Leave approved' else 'Leave not approved' end,
    left(public.leave_days(v_row.from_date, v_row.to_date)
      || coalesce('. ' || v_note, ''), 1000),
    jsonb_build_object('screen', '/teacher/leave'),
    null, true);
end;
$$;

-- substitute_options: from 20261212000100_teacher_leave.sql, with the gate guard.
create or replace function public.substitute_options(p_lecture uuid)
returns table (
  teacher_id uuid,
  full_name text,
  teaches_subject boolean,
  busy boolean,
  on_leave boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_lecture public.lectures;
begin
  if public.my_role() is null then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select * into v_lecture from public.lectures l where l.id = p_lecture;
  if not found or not (
    public.my_role() = 'super_admin'
    or (public.my_role() = 'admin' and v_lecture.branch_id = any (public.my_branches()))
  ) then
    raise exception 'Lecture not found' using errcode = 'no_data_found';
  end if;

  return query
  select x.id, x.full_name, x.teaches, x.busy, x.on_leave
  from (
    select p.id, p.full_name,
           exists (select 1 from public.teacher_subjects ts
                   where ts.teacher_id = p.id and ts.subject_id = v_lecture.subject_id) as teaches,
           exists (select 1 from public.lectures o
                   where o.teacher_id = p.id and o.status = 'scheduled' and o.id <> v_lecture.id
                     and tstzrange(o.starts_at, o.ends_at) && tstzrange(v_lecture.starts_at, v_lecture.ends_at)) as busy,
           public.teacher_on_leave(p.id, v_lecture.starts_at) as on_leave
    from public.staff_branches sb
    join public.profiles p on p.id = sb.user_id and p.role = 'teacher'
      and p.is_active and p.deleted_at is null and p.anonymised_at is null
    where sb.branch_id = v_lecture.branch_id and p.id <> v_lecture.teacher_id
  ) x
  order by (x.busy or x.on_leave), not x.teaches, lower(x.full_name);
end;
$$;

-- lecture_for_change: from 20261211000400_lecture_changes.sql, with the gate guard.
create or replace function public.lecture_for_change(p_id uuid)
returns public.lectures
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lecture public.lectures;
begin
  if public.my_role() is null then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select * into v_lecture from public.lectures l where l.id = p_id for update;
  if not found then
    raise exception 'Lecture not found' using errcode = 'no_data_found';
  end if;
  if not public.can_change_lecture(v_lecture.branch_id, v_lecture.teacher_id) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if v_lecture.starts_at <= now() then
    raise exception 'A lecture that has started cannot change'
      using errcode = 'check_violation', hint = 'lecture_past';
  end if;
  return v_lecture;
end;
$$;

-- begin_upload: from 20261211001000_org_logo.sql, with the gate guard.
create or replace function public.begin_upload(
  p_area text,
  p_branch uuid,
  p_mime text,
  p_size integer,
  p_name text
)
returns table (id uuid, object_key text)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  me uuid := public.current_user_id();
  ext text := public.file_extension(p_mime);
  new_id uuid := gen_random_uuid();
  key text;
begin
  if public.my_role() is null then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if me is null or not public.can_upload_file(p_area, p_branch) then
    raise exception 'not allowed to upload here' using errcode = '42501';
  end if;
  if p_area <> 'org_logo'
     and not exists (select 1 from public.branches b where b.id = p_branch and b.is_active) then
    raise exception 'branch not found' using errcode = '42501';
  end if;
  if ext is null
     or (p_area in ('logo', 'org_logo') and p_mime not in ('image/jpeg', 'image/png', 'image/webp')) then
    raise exception 'file type not allowed' using errcode = '23514';
  end if;
  if p_size is null or p_size not between 1 and 10485760 then
    raise exception 'file too large' using errcode = '23514';
  end if;
  if p_name is null or length(btrim(p_name)) not between 1 and 200 then
    raise exception 'bad file name' using errcode = '23514';
  end if;
  if (select count(*) from public.files f
      where f.created_by = me and f.created_at > now() - interval '1 hour') >= 30 then
    raise exception 'too many uploads' using errcode = 'P0429';
  end if;

  -- Logos have no year; areas tied to a year will use
  -- {branch}/{year}/{area}/{id}.{ext}.
  -- The organisation logo belongs to no branch: org/logo/{id}.{ext}.
  key := case when p_area = 'org_logo' then 'org/logo/'
              else p_branch::text || '/' || p_area || '/' end
         || new_id::text || '.' || ext;

  insert into public.files (id, branch_id, area, object_key, mime_type, size_bytes,
                            original_name, created_by)
  values (new_id, case when p_area = 'org_logo' then null else p_branch end, p_area, key,
          p_mime, p_size, btrim(p_name), me);

  return query select new_id, key;
end;
$$;

-- ask_doubt: from 20261213000600_doubt_forum.sql, with the gate guard.
create or replace function public.ask_doubt(
  p_batch uuid,
  p_subject uuid,
  p_body text,
  p_file uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.current_user_id();
  v_body text := btrim(coalesce(p_body, ''));
  v_branch uuid;
  v_id uuid;
  v_name text;
begin
  if public.my_role() is null then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  perform public.require_doubt_forum();
  if public.my_role() <> 'student' or not (p_batch = any (public.my_batches()))
     or not exists (select 1 from public.batch_subjects bs
                    where bs.batch_id = p_batch and bs.subject_id = p_subject) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if length(v_body) not between 1 and 2000 then
    raise exception 'bad text' using errcode = '23514', hint = 'text';
  end if;
  if (select count(*) from public.doubts d
      where d.student_id = v_me and d.created_at > now() - interval '1 day') >= 10 then
    raise exception 'too many doubts' using errcode = 'P0429';
  end if;
  select b.branch_id into v_branch from public.batches b where b.id = p_batch;
  if p_file is not null then
    perform public.check_doubt_file(p_file, v_branch);
  end if;
  insert into public.doubts (batch_id, subject_id, student_id, body, file_id)
  values (p_batch, p_subject, v_me, v_body, p_file)
  returning id into v_id;

  select pr.full_name into v_name from public.profiles pr where pr.id = v_me;
  perform public.notify(a.teacher_id, 'doubt_new',
    left('New doubt in ' || s.name || ', ' || b.name, 120),
    left(v_name || ': ' || v_body, 200),
    jsonb_build_object('screen', '/teacher/classes/doubt/' || v_id),
    v_branch, false)
  from (select distinct ta.teacher_id from public.teacher_assignments ta
        where ta.batch_id = p_batch and ta.subject_id = p_subject
          and coalesce(ta.ends_on, 'infinity'::date) >= public.today_ist()) a,
       public.subjects s, public.batches b
  where s.id = p_subject and b.id = p_batch;
  return v_id;
end;
$$;

-- username_available: from 20261210000400_accounts.sql, with the gate guard.
create or replace function public.username_available(p_username text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if public.my_role() is null then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if not (public.my_role() = 'super_admin' or (public.my_role() = 'admin' and public.has_perm('accounts'))) then
    raise exception 'Not allowed' using errcode = 'insufficient_privilege';
  end if;
  if p_username is null or p_username !~ '^[A-Za-z0-9][A-Za-z0-9._-]{2,29}$' then
    return false;
  end if;
  return not exists (
    select 1 from public.profiles p where lower(p.username) = lower(btrim(p_username))
  );
end;
$$;

-- find_teacher: from 20261210000600_teacher_branches.sql, with the gate guard.
create or replace function public.find_teacher(p_username text)
returns table (id uuid, full_name text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if public.my_role() is null then
    raise exception 'not allowed' using errcode = '42501';
  end if;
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

-- report_card_targets: from 20261213000500_report_cards.sql, with the gate guard.
create or replace function public.report_card_targets(p_exam uuid, p_students uuid[] default null)
returns setof uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_exam public.exams;
begin
  if public.my_role() is null then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select * into v_exam from public.exams e where e.id = p_exam and e.deleted_at is null;
  if not found or not public.can_act('academics', v_exam.branch_id) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if v_exam.results_published_at is null then
    raise exception 'results not published' using errcode = '23514', hint = 'exam_not_published';
  end if;
  if public.my_role() <> 'super_admin' and exists (
    select 1 from public.academic_years y
    where y.id = v_exam.academic_year_id and y.ends_on < current_date
  ) then
    raise exception 'Past academic years are read-only'
      using errcode = '23514', hint = 'past_year';
  end if;
  if p_students is not null and (
    cardinality(p_students) = 0 or cardinality(p_students) > 200
    or exists (select 1 from unnest(p_students) s(id)
               where s.id not in (select public.exam_students(p_exam)))
  ) then
    raise exception 'student not in the exam' using errcode = '23514', hint = 'not_in_batch';
  end if;
  return query
    select x.id from public.exam_students(p_exam) x(id)
    where p_students is null or x.id = any (p_students);
end;
$$;
