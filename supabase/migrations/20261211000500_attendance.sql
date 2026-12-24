-- Unit 16a: attendance per lecture (present, absent, late).
-- See context/specs/16-attendance.md.
--   * One row per student per lecture, written only by save_attendance()
--     (the whole sheet at once, so a sheet saved offline and sent later
--     is simply saved again).
--   * The lecture's teacher marks from the start of the lecture until 48
--     hours after it ends; Admins with the Academics switch any time in a
--     current year. Cancelled and holiday lectures take no attendance.
--   * The sheet lists the students enrolled in the batch on the
--     lecture's day.

-- ---------------------------------------------------------------------
-- 1. Table
-- ---------------------------------------------------------------------

create table public.attendance (
  lecture_id uuid not null references public.lectures (id) on delete restrict,
  student_id uuid not null references public.students (id) on delete restrict,
  -- Copied from the lecture's batch.
  batch_id uuid not null references public.batches (id) on delete restrict,
  branch_id uuid not null references public.branches (id) on delete restrict,
  academic_year_id uuid not null references public.academic_years (id) on delete restrict,
  status text not null check (status in ('present', 'absent', 'late')),
  marked_by uuid references public.profiles (id) on delete set null,
  marked_at timestamptz not null default now(),
  primary key (lecture_id, student_id)
);

comment on table public.attendance is
  'Attendance per lecture and student. Written only by save_attendance().';

create index attendance_student_id_idx on public.attendance (student_id);
create index attendance_batch_id_idx on public.attendance (batch_id);
create index attendance_branch_id_idx on public.attendance (branch_id);
create index attendance_academic_year_id_idx on public.attendance (academic_year_id);
create index attendance_marked_by_idx on public.attendance (marked_by);

create trigger attendance_10_scope before insert or update on public.attendance
  for each row execute function public.set_batch_scope();
create trigger attendance_30_past_year before insert or update or delete on public.attendance
  for each row execute function public.guard_past_year();
-- Corrections are audited; first marking is not (40 rows per lecture).
create trigger attendance_audit after update on public.attendance
  for each row when (old.status is distinct from new.status)
  execute function public.audit_row('lecture_id', 'branch_id');

alter table public.attendance enable row level security;
revoke all on table public.attendance from anon, authenticated;
grant select on table public.attendance to authenticated;

-- Students read their own; Admins their branches; teachers the lectures
-- they can see (their own, or batches and subjects they teach).
create policy attendance_select on public.attendance
  for select to authenticated
  using (
    (student_id = public.current_user_id() and public.my_role() = 'student')
    or public.my_role() = 'super_admin'
    or (public.my_role() = 'admin' and branch_id = any (public.my_branches()))
    or (
      public.my_role() = 'teacher'
      and exists (
        select 1 from public.lectures l
        where l.id = lecture_id
          and public.can_see_lecture(l.branch_id, l.batch_id, l.subject_id, l.teacher_id)
      )
    )
  );

-- ---------------------------------------------------------------------
-- 2. Helpers
-- ---------------------------------------------------------------------

-- The students on a lecture's sheet: enrolled in its batch on its day
-- (IST), not deleted.
create or replace function public.lecture_roster(p_lecture uuid)
returns table (student_id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  select e.student_id
  from public.lectures l
  join public.enrolments e on e.batch_id = l.batch_id
  join public.profiles p on p.id = e.student_id
  where l.id = p_lecture
    and e.starts_on <= (l.starts_at at time zone 'Asia/Kolkata')::date
    and coalesce(e.ends_on, 'infinity'::date) >= (l.starts_at at time zone 'Asia/Kolkata')::date
    and p.deleted_at is null
    and p.anonymised_at is null;
$$;

revoke execute on function public.lecture_roster(uuid) from public, anon, authenticated;

-- True when the batch has a holiday on the lecture's day.
create or replace function public.lecture_on_holiday(p_batch uuid, p_starts_at timestamptz)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.batch_holidays bh
    where bh.batch_id = p_batch
      and (p_starts_at at time zone 'Asia/Kolkata')::date between bh.starts_on and bh.ends_on
  );
$$;

revoke execute on function public.lecture_on_holiday(uuid, timestamptz) from public, anon, authenticated;

-- Who may mark attendance for a lecture (time rules are in save_attendance).
create or replace function public.can_mark_attendance(p_branch uuid, p_teacher uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.can_act('academics', p_branch)
    or (public.my_role() = 'teacher' and p_teacher = public.current_user_id());
$$;

revoke execute on function public.can_mark_attendance(uuid, uuid) from public, anon;
grant execute on function public.can_mark_attendance(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------
-- 3. Save a sheet
-- ---------------------------------------------------------------------

-- Saves the whole sheet: the students in p_absent are absent, those in
-- p_late late, everyone else on the sheet present. Rows whose status
-- does not change are left alone (they keep who marked them and when).
-- Returns the number of students on the sheet.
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
         case when s = any (v_absent) then 'absent'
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

revoke execute on function public.save_attendance(uuid, uuid[], uuid[]) from public, anon;
grant execute on function public.save_attendance(uuid, uuid[], uuid[]) to authenticated;

-- ---------------------------------------------------------------------
-- 4. Reads
-- ---------------------------------------------------------------------

-- The sheet of one lecture: its students with their mark (null: not
-- marked yet), by name. For staff who can see the lecture.
create or replace function public.attendance_sheet(p_lecture uuid)
returns table (
  student_id uuid,
  full_name text,
  admission_no text,
  status text,
  marked_at timestamptz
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
     or public.my_role() not in ('super_admin', 'admin', 'teacher')
     or not public.can_see_lecture(v_lecture.branch_id, v_lecture.batch_id,
                                   v_lecture.subject_id, v_lecture.teacher_id) then
    raise exception 'Lecture not found' using errcode = 'no_data_found';
  end if;

  return query
  select r.student_id, p.full_name, s.admission_no, a.status, a.marked_at
  from public.lecture_roster(p_lecture) r
  join public.profiles p on p.id = r.student_id
  join public.students s on s.id = r.student_id
  left join public.attendance a on a.lecture_id = p_lecture and a.student_id = r.student_id
  order by lower(p.full_name), s.admission_no;
end;
$$;

revoke execute on function public.attendance_sheet(uuid) from public, anon;
grant execute on function public.attendance_sheet(uuid) to authenticated;

-- One day's lectures with their attendance counts: for an Admin's
-- branch (p_branch) or a teacher's own lectures (p_teacher). `marked` is
-- false until the sheet is saved; `students` counts the sheet.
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
  absent integer
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if public.my_role() not in ('super_admin', 'admin', 'teacher') then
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
         (select count(*)::int from public.attendance a where a.lecture_id = l.id and a.status = 'absent')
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

-- A student's lectures that have started, from p_from to p_to (at most
-- 366 days), with their mark (null: not marked). Cancelled and holiday
-- lectures are left out. For the student, and Admins of their branch.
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
  select l.id, l.starts_at, s.name, b.name, a.status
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

revoke execute on function public.student_attendance(uuid, date, date) from public, anon;
grant execute on function public.student_attendance(uuid, date, date) to authenticated;
