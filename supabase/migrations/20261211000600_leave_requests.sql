-- Unit 17a: student self absence as a leave request.
-- See context/specs/17-self-absence.md.
--   * A student asks for one or more days off (today up to 60 days
--     ahead, at most 14 days) with a reason. The branch's Academics
--     Admins get an inbox item and push.
--   * The Admin calls the parent, writes a call note and approves or
--     rejects. The student gets an inbox item, push and email.
--   * Approved: the student is "on leave" for the batch's lectures on
--     those days. The sheet locks them, and attendance stores 'on_leave'.
--     Lectures already marked absent in the range become 'on_leave'.
--   * A student can withdraw a request while it waits. Decisions are
--     final.

-- ---------------------------------------------------------------------
-- 1. Table
-- ---------------------------------------------------------------------

create table public.leave_requests (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete restrict,
  -- The student's batch when asking; branch and year copied from it.
  batch_id uuid not null references public.batches (id) on delete restrict,
  branch_id uuid not null references public.branches (id) on delete restrict,
  academic_year_id uuid not null references public.academic_years (id) on delete restrict,
  from_date date not null,
  to_date date not null,
  reason text not null check (length(btrim(reason)) between 3 and 300),
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected', 'withdrawn')),
  call_note text check (call_note is null or length(btrim(call_note)) between 1 and 300),
  decided_by uuid references public.profiles (id) on delete set null,
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint leave_requests_dates_check check (to_date >= from_date and to_date - from_date <= 13),
  constraint leave_requests_decision_check check (
    (status in ('approved', 'rejected')) = (decided_at is not null and call_note is not null)
  )
);

comment on table public.leave_requests is
  'Student self absence. Written only by request_leave(), withdraw_leave() and decide_leave().';

create index leave_requests_student_id_idx on public.leave_requests (student_id, from_date);
create index leave_requests_batch_id_idx on public.leave_requests (batch_id);
create index leave_requests_branch_status_idx on public.leave_requests (branch_id, status, from_date);
create index leave_requests_academic_year_id_idx on public.leave_requests (academic_year_id);
create index leave_requests_decided_by_idx on public.leave_requests (decided_by);

create trigger leave_requests_set_updated_at
  before update on public.leave_requests
  for each row execute function public.set_updated_at();
create trigger leave_requests_10_scope before insert on public.leave_requests
  for each row execute function public.set_batch_scope();
create trigger leave_requests_audit
  after insert or update or delete on public.leave_requests
  for each row execute function public.audit_row();

alter table public.leave_requests enable row level security;
revoke all on table public.leave_requests from anon, authenticated;
grant select on table public.leave_requests to authenticated;

-- Students read their own; Admins their branches. Teachers see leave
-- only through the attendance sheet.
create policy leave_requests_select on public.leave_requests
  for select to authenticated
  using (
    (student_id = public.current_user_id() and public.my_role() = 'student')
    or public.my_role() = 'super_admin'
    or (public.my_role() = 'admin' and branch_id = any (public.my_branches()))
  );

-- Admin screens listen for new requests.
alter publication supabase_realtime add table public.leave_requests;

-- ---------------------------------------------------------------------
-- 2. Attendance learns 'on_leave'
-- ---------------------------------------------------------------------

alter table public.attendance drop constraint attendance_status_check;
alter table public.attendance add constraint attendance_status_check
  check (status in ('present', 'absent', 'late', 'on_leave'));

-- True when the student has an approved leave on the lecture's day.
create or replace function public.on_leave(p_student uuid, p_starts_at timestamptz)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.leave_requests lr
    where lr.student_id = p_student
      and lr.status = 'approved'
      and (p_starts_at at time zone 'Asia/Kolkata')::date between lr.from_date and lr.to_date
  );
$$;

revoke execute on function public.on_leave(uuid, timestamptz) from public, anon, authenticated;

-- Same rules as Unit 16; students on leave are saved as 'on_leave'
-- whatever the sheet sent for them (a sheet saved offline before the
-- approval may still list them as absent).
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

-- The sheet gains on_leave; an unmarked student on leave shows as
-- 'on_leave'.
drop function public.attendance_sheet(uuid);

create function public.attendance_sheet(p_lecture uuid)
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

revoke execute on function public.attendance_sheet(uuid) from public, anon;
grant execute on function public.attendance_sheet(uuid) to authenticated;

-- The board gains on_leave: students on the sheet with approved leave.
drop function public.attendance_board(date, uuid, uuid);

create function public.attendance_board(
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

revoke execute on function public.attendance_board(date, uuid, uuid) from public, anon;
grant execute on function public.attendance_board(date, uuid, uuid) to authenticated;

-- A student's lectures: an unmarked lecture on an approved leave day
-- shows as 'on_leave'.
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

-- ---------------------------------------------------------------------
-- 3. Helpers
-- ---------------------------------------------------------------------

-- The batch's scheduled lectures from p_from to p_to (IST days), not on
-- a holiday.
create or replace function public.leave_lecture_count(p_batch uuid, p_from date, p_to date)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::int
  from public.lectures l
  where l.batch_id = p_batch
    and l.status = 'scheduled'
    and l.starts_at >= (p_from::timestamp at time zone 'Asia/Kolkata')
    and l.starts_at < ((p_to + 1)::timestamp at time zone 'Asia/Kolkata')
    and not public.lecture_on_holiday(l.batch_id, l.starts_at);
$$;

revoke execute on function public.leave_lecture_count(uuid, date, date) from public, anon, authenticated;

-- 'Mon 14 Dec' or 'Mon 14 Dec to Wed 16 Dec'.
create or replace function public.leave_days(p_from date, p_to date)
returns text
language sql
immutable
set search_path = ''
as $$
  select to_char(p_from, 'Dy FMDD Mon')
    || case when p_to > p_from then ' to ' || to_char(p_to, 'Dy FMDD Mon') else '' end;
$$;

revoke execute on function public.leave_days(date, date) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 4. Student: ask, preview, withdraw
-- ---------------------------------------------------------------------

-- The signed-in student's lectures from p_from to p_to that a leave
-- would cover (scheduled, not on a holiday, not started), earliest
-- first. Used to show "3 lectures" before sending.
create or replace function public.leave_preview(p_from date, p_to date)
returns table (
  lecture_id uuid,
  starts_at timestamptz,
  subject_name text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_batch uuid;
begin
  if public.my_role() is distinct from 'student' then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 13 then
    return;
  end if;
  select e.batch_id into v_batch from public.enrolments e
  where e.student_id = public.current_user_id() and e.status = 'active';

  return query
  select l.id, l.starts_at, s.name
  from public.lectures l
  join public.subjects s on s.id = l.subject_id
  where l.batch_id = v_batch
    and l.status = 'scheduled'
    and l.starts_at > now()
    and l.starts_at >= (p_from::timestamp at time zone 'Asia/Kolkata')
    and l.starts_at < ((p_to + 1)::timestamp at time zone 'Asia/Kolkata')
    and not public.lecture_on_holiday(l.batch_id, l.starts_at)
  order by l.starts_at;
end;
$$;

revoke execute on function public.leave_preview(date, date) from public, anon;
grant execute on function public.leave_preview(date, date) to authenticated;

-- The signed-in student asks for leave. Returns the request id.
create or replace function public.request_leave(p_from date, p_to date, p_reason text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.current_user_id();
  v_today date := (now() at time zone 'Asia/Kolkata')::date;
  v_batch uuid;
  v_branch uuid;
  v_name text;
  v_id uuid;
  v_reason text := btrim(coalesce(p_reason, ''));
  v_title text;
  v_body text;
begin
  if public.my_role() is distinct from 'student' then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if length(v_reason) not between 3 and 300 then
    raise exception 'Write a reason' using errcode = 'check_violation', hint = 'reason_required';
  end if;
  if p_from is null or p_to is null or p_to < p_from then
    raise exception 'Choose the days' using errcode = 'check_violation', hint = 'leave_dates';
  end if;
  if p_from < v_today then
    raise exception 'Leave cannot start in the past' using errcode = 'check_violation', hint = 'leave_past';
  end if;
  if p_from > v_today + 60 or p_to - p_from > 13 then
    raise exception 'At most 14 days, starting within 60 days'
      using errcode = 'check_violation', hint = 'leave_too_long';
  end if;

  select e.batch_id, e.branch_id into v_batch, v_branch
  from public.enrolments e
  where e.student_id = v_me and e.status = 'active';
  if v_batch is null then
    raise exception 'You are not in a batch' using errcode = 'check_violation', hint = 'leave_no_batch';
  end if;

  -- Serialise this student's requests so two taps cannot both pass the
  -- overlap check.
  perform 1 from public.students s where s.id = v_me for update;
  if exists (
    select 1 from public.leave_requests lr
    where lr.student_id = v_me
      and lr.status in ('pending', 'approved')
      and lr.from_date <= p_to and lr.to_date >= p_from
  ) then
    raise exception 'You already asked for leave on these days'
      using errcode = 'check_violation', hint = 'leave_overlap';
  end if;

  insert into public.leave_requests (student_id, batch_id, from_date, to_date, reason)
  values (v_me, v_batch, p_from, p_to, v_reason)
  returning id into v_id;

  select p.full_name into v_name from public.profiles p where p.id = v_me;
  v_title := left('Leave request: ' || v_name, 120);
  v_body := left(public.leave_days(p_from, p_to) || '. ' || v_reason, 1000);

  perform public.notify(sb.user_id, 'leave_requested', v_title, v_body,
    jsonb_build_object('screen', '/staff/leave-requests?id=' || v_id),
    v_branch, false)
  from public.staff_branches sb
  join public.profiles p on p.id = sb.user_id and p.role = 'admin'
  join public.admin_permissions ap on ap.user_id = sb.user_id and ap.permission = 'academics'
  where sb.branch_id = v_branch;

  return v_id;
end;
$$;

revoke execute on function public.request_leave(date, date, text) from public, anon;
grant execute on function public.request_leave(date, date, text) to authenticated;

-- The student takes back a request that is still waiting.
create or replace function public.withdraw_leave(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.leave_requests;
begin
  select * into v_row from public.leave_requests lr
  where lr.id = p_id and lr.student_id = public.current_user_id()
  for update;
  if not found or public.my_role() is distinct from 'student' then
    raise exception 'Request not found' using errcode = 'no_data_found';
  end if;
  if v_row.status <> 'pending' then
    raise exception 'This request was already decided'
      using errcode = 'check_violation', hint = 'leave_decided';
  end if;
  update public.leave_requests set status = 'withdrawn' where id = p_id;
end;
$$;

revoke execute on function public.withdraw_leave(uuid) from public, anon;
grant execute on function public.withdraw_leave(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- 5. Admin: list and decide
-- ---------------------------------------------------------------------

-- Requests of a branch (all the caller's branches when null): p_open
-- true lists pending ones (oldest first), false the decided and
-- withdrawn ones of the last 90 days (newest first).
create or replace function public.leave_request_list(p_branch uuid default null, p_open boolean default true)
returns table (
  id uuid,
  student_id uuid,
  full_name text,
  admission_no text,
  batch_name text,
  branch_id uuid,
  from_date date,
  to_date date,
  reason text,
  status text,
  call_note text,
  decided_by_name text,
  decided_at timestamptz,
  created_at timestamptz,
  parent_name text,
  parent_phone text,
  student_phone text,
  lectures integer
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if coalesce(public.my_role(), '') not in ('super_admin', 'admin') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;

  return query
  select lr.id, lr.student_id, p.full_name, s.admission_no, b.name, lr.branch_id,
         lr.from_date, lr.to_date, lr.reason, lr.status, lr.call_note,
         d.full_name, lr.decided_at, lr.created_at,
         s.parent_name, s.parent_phone, s.student_phone,
         public.leave_lecture_count(lr.batch_id, lr.from_date, lr.to_date)
  from public.leave_requests lr
  join public.profiles p on p.id = lr.student_id
  join public.students s on s.id = lr.student_id
  join public.batches b on b.id = lr.batch_id
  left join public.profiles d on d.id = lr.decided_by
  where (public.my_role() = 'super_admin' or lr.branch_id = any (public.my_branches()))
    and (p_branch is null or lr.branch_id = p_branch)
    and case when p_open then lr.status = 'pending'
             else lr.status <> 'pending' and lr.updated_at > now() - interval '90 days' end
  order by
    case when p_open then lr.created_at end asc,
    case when not p_open then lr.updated_at end desc;
end;
$$;

revoke execute on function public.leave_request_list(uuid, boolean) from public, anon;
grant execute on function public.leave_request_list(uuid, boolean) to authenticated;

-- An Admin with the Academics switch (or the SuperAdmin) approves or
-- rejects after calling the parent.
create or replace function public.decide_leave(p_id uuid, p_approve boolean, p_call_note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.leave_requests;
  v_note text := btrim(coalesce(p_call_note, ''));
  v_kind text;
  v_title text;
  v_body text;
begin
  select * into v_row from public.leave_requests lr where lr.id = p_id for update;
  if not found or not (
    public.my_role() = 'super_admin'
    or (public.my_role() = 'admin' and v_row.branch_id = any (public.my_branches()))
  ) then
    raise exception 'Request not found' using errcode = 'no_data_found';
  end if;
  if not public.can_act('academics', v_row.branch_id) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if v_row.status <> 'pending' then
    raise exception 'This request was already decided or withdrawn'
      using errcode = 'check_violation', hint = 'leave_decided';
  end if;
  if p_approve is null then
    raise exception 'Approve or reject' using errcode = 'check_violation';
  end if;
  if length(v_note) not between 1 and 300 then
    raise exception 'Write a call note' using errcode = 'check_violation', hint = 'call_note_required';
  end if;

  update public.leave_requests set
    status = case when p_approve then 'approved' else 'rejected' end,
    call_note = v_note,
    decided_by = public.current_user_id(),
    decided_at = now()
  where id = p_id;

  -- Sheets saved as absent before the approval now show leave.
  if p_approve then
    update public.attendance a set status = 'on_leave', marked_by = public.current_user_id(), marked_at = now()
    from public.lectures l
    where l.id = a.lecture_id
      and a.student_id = v_row.student_id
      and a.status = 'absent'
      and l.batch_id = v_row.batch_id
      and (l.starts_at at time zone 'Asia/Kolkata')::date between v_row.from_date and v_row.to_date;
  end if;

  if p_approve then
    -- The call note stays with the staff; it is not sent to the student.
    v_kind := 'leave_approved';
    v_title := 'Leave approved';
    v_body := public.leave_days(v_row.from_date, v_row.to_date) || '. You are marked on leave.';
  else
    v_kind := 'leave_rejected';
    v_title := 'Leave not approved';
    v_body := public.leave_days(v_row.from_date, v_row.to_date)
      || '. Please come to class as usual.';
  end if;
  perform public.notify(v_row.student_id, v_kind, v_title, left(v_body, 1000),
    jsonb_build_object('screen', '/student/absence'),
    v_row.branch_id, true);
end;
$$;

revoke execute on function public.decide_leave(uuid, boolean, text) from public, anon;
grant execute on function public.decide_leave(uuid, boolean, text) to authenticated;
