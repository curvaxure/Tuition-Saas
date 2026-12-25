-- M5b: centre policies (roles doc "Centre policies (the Centre head's switches)").
--
-- One row per centre with the 12 policies; a centre without a row uses the
-- roles doc defaults. centre_policy(key) returns a policy's value as text
-- for the caller's centre; centre_policies_get() returns all of them as
-- jsonb for the screen; set_centre_policies(jsonb) is the Centre head's save.
--
-- Wired here into the features that exist: attendance marking (and the
-- teacher's window), students asking for absence in advance, teachers
-- cancelling or moving their own lecture (with a request queue for "needs
-- approval"), teachers' announcements, names on classmates' doubts and the
-- teachers' shared content library. Chat (M4) and parent logins (M3) read
-- the chat and fee-alert policies with centre_policy().

create table public.centre_policies (
  centre_id uuid primary key default public.centre_default() references public.centres (id) on delete restrict,
  attendance_marking text not null default 'office'
    check (attendance_marking in ('office', 'teacher_window', 'teacher_any')),
  attendance_window_hours smallint not null default 24 check (attendance_window_hours between 1 and 168),
  student_self_absence text not null default 'off' check (student_self_absence in ('off', 'approval')),
  teacher_lecture_changes text not null default 'approval'
    check (teacher_lecture_changes in ('off', 'approval', 'allowed')),
  teacher_announcements text not null default 'approval'
    check (teacher_announcements in ('off', 'approval', 'allowed')),
  teacher_chat_groups text not null default 'approval'
    check (teacher_chat_groups in ('off', 'approval', 'allowed')),
  -- Fixed off for now (roles doc: "disabled"); kept as a column so the
  -- screen shows it and a later plan can open it.
  student_chat_groups text not null default 'off' check (student_chat_groups in ('off')),
  students_message_students text not null default 'off' check (students_message_students in ('off', 'on')),
  parents_message_parents text not null default 'off' check (parents_message_parents in ('off', 'on')),
  parents_message_teachers text not null default 'on' check (parents_message_teachers in ('off', 'on')),
  doubts_without_names text not null default 'on' check (doubts_without_names in ('off', 'on')),
  teacher_content_library text not null default 'all' check (teacher_content_library in ('own_subjects', 'all')),
  student_fee_alerts text not null default 'off' check (student_fee_alerts in ('off', 'on')),
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles (id) on delete set null
);

comment on table public.centre_policies is
  'The Centre head''s 12 workflow policies (roles doc). No row = defaults. Written only by set_centre_policies().';

create index centre_policies_updated_by_idx on public.centre_policies (updated_by);

create policy centre_policies_select on public.centre_policies
  for select to authenticated using (true);

select internal.tenant_table('public.centre_policies');

create trigger centre_policies_set_updated_at
  before update on public.centre_policies
  for each row execute function public.set_updated_at();

create trigger centre_policies_audit
  after insert or update or delete on public.centre_policies
  for each row execute function public.audit_row();

revoke all on table public.centre_policies from anon, authenticated;
grant select on table public.centre_policies to authenticated;
grant select on table public.centre_policies to service_role;

-- Every policy with its value for the caller's centre (defaults filled).
-- The defaults here match the column defaults above.
create or replace function public.centre_policies_get()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
      'attendance_marking', 'office',
      'attendance_window_hours', 24,
      'student_self_absence', 'off',
      'teacher_lecture_changes', 'approval',
      'teacher_announcements', 'approval',
      'teacher_chat_groups', 'approval',
      'student_chat_groups', 'off',
      'students_message_students', 'off',
      'parents_message_parents', 'off',
      'parents_message_teachers', 'on',
      'doubts_without_names', 'on',
      'teacher_content_library', 'all',
      'student_fee_alerts', 'off')
    || coalesce((
      select to_jsonb(cp) - 'centre_id' - 'updated_at' - 'updated_by'
      from public.centre_policies cp where cp.centre_id = public.my_centre()), '{}'::jsonb);
$$;

-- One policy's value as text ('off', 'approval', '24', ...).
create or replace function public.centre_policy(p_key text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select public.centre_policies_get() ->> p_key;
$$;

-- The Centre head saves some or all policies; keys left out keep their value.
create or replace function public.set_centre_policies(p_policies jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.centre_policies;
  v_key text;
begin
  if public.my_role() is distinct from 'super_admin' then
    raise exception 'Only the Centre head changes centre policies'
      using errcode = 'insufficient_privilege';
  end if;
  if jsonb_typeof(coalesce(p_policies, '{}')) <> 'object' then
    raise exception 'Policies must be an object' using errcode = 'check_violation';
  end if;
  for v_key in select jsonb_object_keys(p_policies) loop
    if v_key not in ('attendance_marking', 'attendance_window_hours', 'student_self_absence',
                     'teacher_lecture_changes', 'teacher_announcements', 'teacher_chat_groups',
                     'student_chat_groups', 'students_message_students', 'parents_message_parents',
                     'parents_message_teachers', 'doubts_without_names', 'teacher_content_library',
                     'student_fee_alerts') then
      raise exception 'Unknown policy %', v_key using errcode = 'check_violation';
    end if;
  end loop;

  v_row := jsonb_populate_record(
    null::public.centre_policies,
    public.centre_policies_get() || p_policies
      || jsonb_build_object('centre_id', public.my_centre(), 'updated_by', public.current_user_id(),
                            'updated_at', now()));

  insert into public.centre_policies select v_row.*
  on conflict (centre_id) do update set
    attendance_marking = excluded.attendance_marking,
    attendance_window_hours = excluded.attendance_window_hours,
    student_self_absence = excluded.student_self_absence,
    teacher_lecture_changes = excluded.teacher_lecture_changes,
    teacher_announcements = excluded.teacher_announcements,
    teacher_chat_groups = excluded.teacher_chat_groups,
    student_chat_groups = excluded.student_chat_groups,
    students_message_students = excluded.students_message_students,
    parents_message_parents = excluded.parents_message_parents,
    parents_message_teachers = excluded.parents_message_teachers,
    doubts_without_names = excluded.doubts_without_names,
    teacher_content_library = excluded.teacher_content_library,
    student_fee_alerts = excluded.student_fee_alerts,
    updated_by = excluded.updated_by;
  return public.centre_policies_get();
end;
$$;

revoke execute on function public.centre_policies_get(), public.centre_policy(text),
  public.set_centre_policies(jsonb) from public, anon;
grant execute on function public.centre_policies_get(), public.centre_policy(text),
  public.set_centre_policies(jsonb) to authenticated;
grant execute on function public.centre_policies_get(), public.centre_policy(text) to service_role;

-- ---------------------------------------------------------------------
-- Lecture change requests ("Teachers cancel or move their own lecture:
-- needs approval"). The teacher asks; office staff with the timetable
-- permission (or the Centre head) approve, which runs the normal cancel or
-- move as them, or decline with a reason.
-- ---------------------------------------------------------------------

create table public.lecture_change_requests (
  id uuid primary key default gen_random_uuid(),
  lecture_id uuid not null references public.lectures (id) on delete restrict,
  branch_id uuid not null references public.branches (id) on delete restrict,
  teacher_id uuid not null references public.profiles (id) on delete restrict,
  kind text not null check (kind in ('cancel', 'move')),
  new_starts_at timestamptz,
  new_ends_at timestamptz,
  new_room_id uuid references public.rooms (id) on delete set null,
  reason text not null check (length(btrim(reason)) between 3 and 500),
  status text not null default 'pending' check (status in ('pending', 'approved', 'declined', 'withdrawn')),
  decided_by uuid references public.profiles (id) on delete set null,
  decided_at timestamptz,
  decision_note text check (decision_note is null or length(decision_note) <= 500),
  created_at timestamptz not null default now(),
  check (kind = 'cancel' or (new_starts_at is not null and new_ends_at > new_starts_at))
);

create index lecture_change_requests_lecture_idx on public.lecture_change_requests (lecture_id);
create index lecture_change_requests_branch_idx on public.lecture_change_requests (branch_id, status);
create index lecture_change_requests_teacher_idx on public.lecture_change_requests (teacher_id);
create index lecture_change_requests_room_idx on public.lecture_change_requests (new_room_id);
create index lecture_change_requests_decided_by_idx on public.lecture_change_requests (decided_by);
create unique index lecture_change_requests_one_open on public.lecture_change_requests (lecture_id)
  where status = 'pending';

create policy lecture_change_requests_select on public.lecture_change_requests
  for select to authenticated
  using (teacher_id = (select public.current_user_id()) or public.can_act('timetable:view', branch_id));

select internal.tenant_table('public.lecture_change_requests');

create trigger lecture_change_requests_audit
  after insert or update or delete on public.lecture_change_requests
  for each row execute function public.audit_row();

revoke all on table public.lecture_change_requests from anon, authenticated;
grant select on table public.lecture_change_requests to authenticated;
grant select on table public.lecture_change_requests to service_role;

create or replace function public.request_lecture_change(
  p_lecture uuid, p_kind text, p_reason text,
  p_starts_at timestamptz default null, p_ends_at timestamptz default null, p_room uuid default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lecture public.lectures;
  v_id uuid;
begin
  if public.my_role() is distinct from 'teacher' then
    raise exception 'Only teachers ask for a lecture change' using errcode = '42501';
  end if;
  if public.centre_policy('teacher_lecture_changes') <> 'approval' then
    raise exception 'Your centre does not take lecture change requests'
      using errcode = 'check_violation', hint = 'lecture_requests_off';
  end if;
  select * into v_lecture from public.lectures l where l.id = p_lecture;
  if not found or v_lecture.teacher_id <> public.current_user_id()
     or not public.is_staff_of(v_lecture.branch_id) then
    raise exception 'Lecture not found' using errcode = 'no_data_found';
  end if;
  if v_lecture.status <> 'scheduled' or v_lecture.starts_at <= now() then
    raise exception 'A lecture that has started cannot change'
      using errcode = 'check_violation', hint = 'lecture_past';
  end if;
  if p_kind = 'move' and (p_starts_at is null or p_starts_at <= now()) then
    raise exception 'Choose a new time in the future' using errcode = 'check_violation', hint = 'lecture_time';
  end if;
  insert into public.lecture_change_requests
    (lecture_id, branch_id, teacher_id, kind, new_starts_at, new_ends_at, new_room_id, reason)
  values (p_lecture, v_lecture.branch_id, public.current_user_id(), p_kind,
          case when p_kind = 'move' then p_starts_at end,
          case when p_kind = 'move' then p_ends_at end,
          case when p_kind = 'move' then p_room end,
          btrim(coalesce(p_reason, '')))
  returning id into v_id;

  perform public.notify(x.user_id, 'lecture_change_request',
    'Lecture change request',
    left((select full_name from public.profiles where id = public.current_user_id())
      || case p_kind when 'cancel' then ' asks to cancel ' else ' asks to move ' end
      || 'the lecture on ' || public.ist_moment(v_lecture.starts_at) || '.', 1000),
    jsonb_build_object('screen', '/staff/timetable', 'request', v_id),
    v_lecture.branch_id, false)
  from (
    select p.id as user_id from public.profiles p
    where p.is_active and p.deleted_at is null
      and (p.role = 'super_admin'
           or (p.role = 'admin'
               and exists (select 1 from public.staff_branches sb
                           where sb.user_id = p.id and sb.branch_id = v_lecture.branch_id)
               and public.staff_level('timetable', p.id) >= 2))
  ) x;
  return v_id;
end;
$$;

create or replace function public.decide_lecture_change(p_id uuid, p_approve boolean, p_note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_req public.lecture_change_requests;
begin
  select * into v_req from public.lecture_change_requests r where r.id = p_id for update;
  if not found then
    raise exception 'Request not found' using errcode = 'no_data_found';
  end if;
  if not public.can_act('timetable', v_req.branch_id) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if v_req.status <> 'pending' then
    raise exception 'This request was already handled' using errcode = 'check_violation', hint = 'request_handled';
  end if;
  if p_approve then
    if v_req.kind = 'cancel' then
      perform public.cancel_lecture(v_req.lecture_id, v_req.reason);
    else
      perform public.reschedule_lecture(v_req.lecture_id, v_req.new_starts_at, v_req.new_ends_at,
                                        v_req.new_room_id, v_req.reason);
    end if;
  elsif length(btrim(coalesce(p_note, ''))) < 3 then
    raise exception 'Write a reason' using errcode = 'check_violation', hint = 'reason_required';
  end if;
  update public.lecture_change_requests
  set status = case when p_approve then 'approved' else 'declined' end,
      decided_by = public.current_user_id(), decided_at = now(),
      decision_note = nullif(btrim(coalesce(p_note, '')), '')
  where id = p_id;
  perform public.notify(v_req.teacher_id, 'lecture_change_decided',
    case when p_approve then 'Lecture change approved' else 'Lecture change declined' end,
    left(case when p_approve then 'Your request was approved.'
              else 'Your request was declined. Reason: ' || btrim(p_note) end, 1000),
    jsonb_build_object('screen', '/teacher/timetable'),
    v_req.branch_id, false);
end;
$$;

create or replace function public.withdraw_lecture_change(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.lecture_change_requests
  set status = 'withdrawn', decided_at = now()
  where id = p_id and teacher_id = public.current_user_id() and status = 'pending';
  if not found then
    raise exception 'Request not found' using errcode = 'no_data_found';
  end if;
end;
$$;

revoke execute on function public.request_lecture_change(uuid, text, text, timestamptz, timestamptz, uuid),
  public.decide_lecture_change(uuid, boolean, text), public.withdraw_lecture_change(uuid) from public, anon;
grant execute on function public.request_lecture_change(uuid, text, text, timestamptz, timestamptz, uuid),
  public.decide_lecture_change(uuid, boolean, text), public.withdraw_lecture_change(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- Wire the policies into existing functions (bodies read from the live
-- database; each replacement must find its text or the migration fails).
-- ---------------------------------------------------------------------
create temporary table m5_policy_edits (fn text, find text, put text);

insert into m5_policy_edits values
  -- Who marks attendance: teachers only when the policy lets them.
  ('can_mark_attendance',
   $x$(public.my_role() = 'teacher' and p_teacher = public.current_user_id()$x$,
   $x$(public.my_role() = 'teacher' and public.centre_policy('attendance_marking') <> 'office'
        and p_teacher = public.current_user_id()$x$),
  -- The teacher's window: the policy's hours, or none for "any time".
  ('save_attendance',
   $x$and now() > v_lecture.ends_at + interval '48 hours' then
    raise exception 'Attendance closes 48 hours after the lecture'$x$,
   $x$and public.centre_policy('attendance_marking') = 'teacher_window'
     and now() > v_lecture.ends_at + make_interval(hours => public.centre_policy('attendance_window_hours')::int) then
    raise exception 'Attendance has closed for this lecture'$x$),
  -- Students mark themselves absent in advance only when the policy is on.
  ('request_leave',
   $x$if not public.feature_on('selfAbsence') then$x$,
   $x$if not public.feature_on('selfAbsence')
     or (public.my_role() = 'student' and public.centre_policy('student_self_absence') = 'off') then$x$),
  -- Teachers change their own lecture directly only when "allowed".
  ('can_change_lecture',
   $x$and not exists (
        select 1 from public.app_settings s
        where s.key = 'teachers_change_lectures' and s.value = 'false'::jsonb
      )$x$,
   $x$and public.centre_policy('teacher_lecture_changes') = 'allowed'$x$),
  -- Teachers' announcements: off, needs approval (submit), or allowed (publish).
  ('save_announcement',
   $x$or (v_role = 'teacher' and p_action not in ('draft', 'submit'))$x$,
   $x$or (v_role = 'teacher' and public.centre_policy('teacher_announcements') = 'off')
     or (v_role = 'teacher' and p_action not in ('draft', 'submit', 'publish'))
     or (v_role = 'teacher' and p_action = 'publish'
         and public.centre_policy('teacher_announcements') <> 'allowed')$x$),
  -- Classmates see each other's doubts without names.
  ('doubt_list',
   $x$select d.id, d.body, d.student_id, pr.full_name,$x$,
   $x$select d.id, d.body, d.student_id,
           case when public.my_role() = 'student' and d.student_id <> public.current_user_id()
                     and public.centre_policy('doubts_without_names') = 'on' then null
                else pr.full_name end,$x$),
  ('doubt_detail',
   $x$'student_id', d.student_id, 'student_name', pr.full_name,$x$,
   $x$'student_id', d.student_id,
    'student_name', case when public.my_role() = 'student' and d.student_id <> public.current_user_id()
                              and public.centre_policy('doubts_without_names') = 'on' then null
                         else pr.full_name end,$x$),
  ('doubt_detail',
   $x$'author_id', r.author_id, 'author_name', ap.full_name,$x$,
   $x$'author_id', r.author_id,
        'author_name', case when public.my_role() = 'student' and ap.role = 'student'
                                 and r.author_id <> public.current_user_id()
                                 and public.centre_policy('doubts_without_names') = 'on' then null
                            else ap.full_name end,$x$),
  -- Teachers see other teachers' notes and recordings in their branches
  -- when the shared library is "all".
  ('content_list',
   $x$and public.can_see_lecture(i.branch_id, i.batch_id, i.subject_id, i.created_by)$x$,
   $x$and (public.can_see_lecture(i.branch_id, i.batch_id, i.subject_id, i.created_by)
         or (i.kind in ('note', 'recording') and public.can_see_library(i.branch_id)))$x$),
  ('can_view_content_file',
   $x$where n.file_id = p_file and n.deleted_at is null
        and public.can_see_lecture(n.branch_id, n.batch_id, n.subject_id, n.created_by)$x$,
   $x$where n.file_id = p_file and n.deleted_at is null
        and (public.can_see_lecture(n.branch_id, n.batch_id, n.subject_id, n.created_by)
             or public.can_see_library(n.branch_id))$x$);

create or replace function public.can_see_library(p_branch uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select public.my_role() = 'teacher'
       and public.is_staff_of(p_branch)
       and public.centre_policy('teacher_content_library') = 'all'
  ), false);
$$;

revoke execute on function public.can_see_library(uuid) from public, anon;
grant execute on function public.can_see_library(uuid) to authenticated;

do $$
declare
  e record;
  v_def text;
begin
  for e in select * from m5_policy_edits loop
    v_def := pg_get_functiondef(format('public.%I', e.fn)::regproc);
    if position(e.find in v_def) = 0 then
      raise exception 'm5: % does not contain the expected text', e.fn;
    end if;
    execute replace(v_def, e.find, e.put);
  end loop;
end;
$$;

drop table m5_policy_edits;

select public.adopt_definer_functions();
