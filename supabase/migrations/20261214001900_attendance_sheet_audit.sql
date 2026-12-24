-- Owner decision (2026-12-14): the audit log gets one row per attendance
-- sheet when it is first saved (who, when, how many absent and late).
-- Corrections stay logged per student by the attendance_audit trigger.
-- save_attendance: from 20261214000100_gate_fail_closed.sql, plus that row.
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
  v_first boolean;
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

  v_first := not exists (select 1 from public.attendance a where a.lecture_id = p_lecture);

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

  if v_first and cardinality(v_roster) > 0 then
    insert into public.audit_log (actor_id, table_name, row_id, action, branch_id, after)
    select public.current_user_id(), 'attendance_sheets', p_lecture::text, 'insert',
           v_lecture.branch_id,
           jsonb_build_object(
             'lecture_id', p_lecture, 'batch_id', v_lecture.batch_id,
             'starts_at', v_lecture.starts_at, 'students', cardinality(v_roster),
             'absent', count(*) filter (where a.status = 'absent'),
             'late', count(*) filter (where a.status = 'late'),
             'on_leave', count(*) filter (where a.status = 'on_leave'))
    from public.attendance a
    where a.lecture_id = p_lecture;
  end if;

  return cardinality(v_roster);
end;
$$;
