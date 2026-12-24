-- Unit 15: cancel, restore and reschedule a lecture, and tell the people
-- it affects. See context/specs/15-lecture-changes.md.
--   * notify() gets p_email (default true); lecture changes go to the
--     inbox and push only (Resend's free plan allows 100 emails a day).
--   * The lecture's teacher (unless app setting teachers_change_lectures
--     is false) and Admins with the Academics switch change lectures that
--     have not started.
--   * Every change to an upcoming lecture (these functions or the Admin
--     editor) notifies the batch's students, the teachers involved and,
--     when a teacher made it, the branch's Academics Admins.

-- ---------------------------------------------------------------------
-- 1. notify() with an email switch
-- ---------------------------------------------------------------------

drop function public.notify(uuid, text, text, text, jsonb, uuid);

create function public.notify(
  p_user uuid,
  p_kind text,
  p_title text,
  p_body text,
  p_data jsonb default '{}'::jsonb,
  p_branch uuid default null,
  p_email boolean default true
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_id uuid;
  muted boolean;
begin
  if not exists (
    select 1 from public.profiles p
    where p.id = p_user and p.is_active and p.deleted_at is null and p.anonymised_at is null
  ) then
    return null;
  end if;

  insert into public.notifications (user_id, branch_id, kind, title, body, data)
  values (p_user, p_branch, p_kind, btrim(p_title), p_body, coalesce(p_data, '{}'::jsonb))
  returning id into new_id;

  muted := p_kind = 'announcement' and coalesce(
    (select s.mute_announcements from public.notification_settings s where s.user_id = p_user),
    false);
  if muted then
    return new_id;
  end if;

  if p_email and public.email_of(p_user) is not null then
    insert into public.notification_outbox (notification_id, user_id, channel)
    values (new_id, p_user, 'email');
  end if;
  if exists (select 1 from public.push_tokens t where t.user_id = p_user) then
    insert into public.notification_outbox (notification_id, user_id, channel)
    values (new_id, p_user, 'push');
  end if;
  return new_id;
end;
$$;

revoke execute on function public.notify(uuid, text, text, text, jsonb, uuid, boolean) from public, anon, authenticated;
grant execute on function public.notify(uuid, text, text, text, jsonb, uuid, boolean) to service_role;

-- ---------------------------------------------------------------------
-- 2. Who may change a lecture
-- ---------------------------------------------------------------------

create or replace function public.can_change_lecture(p_branch uuid, p_teacher uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.can_act('academics', p_branch)
    or (
      public.my_role() = 'teacher'
      and p_teacher = public.current_user_id()
      and not exists (
        select 1 from public.app_settings s
        where s.key = 'teachers_change_lectures' and s.value = 'false'::jsonb
      )
    );
$$;

revoke execute on function public.can_change_lecture(uuid, uuid) from public, anon;
grant execute on function public.can_change_lecture(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------
-- 3. Notifications for a changed lecture
-- ---------------------------------------------------------------------

-- "Mon 14 Dec, 4:00 pm" in IST.
create or replace function public.ist_moment(p_at timestamptz)
returns text
language sql
stable
set search_path = ''
as $$
  select to_char(p_at at time zone 'Asia/Kolkata', 'Dy FMDD Mon, FMHH12:MI am');
$$;

revoke execute on function public.ist_moment(timestamptz) from public, anon;
grant execute on function public.ist_moment(timestamptz) to authenticated, service_role;

create or replace function public.notify_lecture_change(
  p_new public.lectures,
  p_old public.lectures,
  p_kinds text[],
  p_reason text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_subject text;
  v_batch text;
  v_room text;
  v_teacher text;
  v_kind text;
  v_title text;
  v_body text;
  v_me uuid := public.current_user_id();
begin
  select s.name into v_subject from public.subjects s where s.id = p_new.subject_id;
  select b.name into v_batch from public.batches b where b.id = p_new.batch_id;
  select coalesce((select r.name from public.rooms r where r.id = p_new.room_id), 'Online') into v_room;
  select p.full_name into v_teacher from public.profiles p where p.id = p_new.teacher_id;

  if 'cancelled' = any (p_kinds) then
    v_kind := 'lecture_cancelled';
    v_title := v_subject || ' cancelled';
    v_body := public.ist_moment(p_old.starts_at) || ' · ' || v_batch
      || coalesce('. Reason: ' || nullif(p_reason, ''), '');
  elsif 'restored' = any (p_kinds) then
    v_kind := 'lecture_restored';
    v_title := v_subject || ' is on again';
    v_body := public.ist_moment(p_new.starts_at) || ' · ' || v_batch || ' · ' || v_room;
  else
    v_kind := 'lecture_changed';
    v_title := v_subject || ' changed';
    v_body := 'Now ' || public.ist_moment(p_new.starts_at) || ' · ' || v_room || ' · ' || v_teacher
      || case when 'time' = any (p_kinds)
           then ' (was ' || public.ist_moment(p_old.starts_at) || ')' else '' end
      || ' · ' || v_batch
      || coalesce('. Reason: ' || nullif(p_reason, ''), '');
  end if;
  v_title := left(v_title, 120);
  v_body := left(v_body, 1000);

  -- Students of the batch.
  perform public.notify(e.student_id, v_kind, v_title, v_body,
    jsonb_build_object('screen', '/student/timetable/lecture/' || p_new.id),
    p_new.branch_id, false)
  from public.enrolments e
  where e.batch_id = p_new.batch_id and e.status = 'active';

  -- The teachers involved, except the person who made the change.
  perform public.notify(t.id, v_kind, v_title, v_body,
    jsonb_build_object('screen', '/teacher/timetable/lecture/' || p_new.id),
    p_new.branch_id, false)
  from (select distinct unnest(array[p_new.teacher_id, p_old.teacher_id]) as id) t
  where t.id is distinct from v_me;

  -- A teacher's change also goes to the branch's Academics Admins.
  if public.my_role() = 'teacher' then
    perform public.notify(sb.user_id, v_kind, v_title, v_body,
      jsonb_build_object('screen', '/staff/timetable?batch=' || p_new.batch_id),
      p_new.branch_id, false)
    from public.staff_branches sb
    join public.profiles p on p.id = sb.user_id and p.role = 'admin'
    join public.admin_permissions ap on ap.user_id = sb.user_id and ap.permission = 'academics'
    where sb.branch_id = p_new.branch_id;
  end if;
end;
$$;

revoke execute on function public.notify_lecture_change(public.lectures, public.lectures, text[], text) from public, anon, authenticated;

-- The change log trigger (Unit 13) now also notifies, for lectures that
-- had not started.
create or replace function public.log_lecture_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_kinds text[] := '{}';
  v_reason text := nullif(current_setting('app.change_reason', true), '');
begin
  if new.status <> old.status then
    v_kinds := v_kinds || case new.status when 'cancelled' then 'cancelled' else 'restored' end;
  end if;
  if new.starts_at <> old.starts_at or new.ends_at <> old.ends_at then
    v_kinds := v_kinds || 'time'::text;
  end if;
  if new.room_id is distinct from old.room_id then
    v_kinds := v_kinds || 'room'::text;
  end if;
  if new.teacher_id <> old.teacher_id then
    v_kinds := v_kinds || 'teacher'::text;
  end if;
  if new.meet_link is distinct from old.meet_link then
    v_kinds := v_kinds || 'link'::text;
  end if;
  if cardinality(v_kinds) = 0 then
    return null;
  end if;

  insert into public.lecture_changes (lecture_id, branch_id, changed_by, kinds, reason, before, after)
  values (
    new.id,
    new.branch_id,
    public.current_user_id(),
    v_kinds,
    v_reason,
    jsonb_build_object(
      'status', old.status, 'starts_at', old.starts_at, 'ends_at', old.ends_at,
      'room_id', old.room_id, 'teacher_id', old.teacher_id, 'meet_link', old.meet_link
    ),
    jsonb_build_object(
      'status', new.status, 'starts_at', new.starts_at, 'ends_at', new.ends_at,
      'room_id', new.room_id, 'teacher_id', new.teacher_id, 'meet_link', new.meet_link
    )
  );

  if old.starts_at > now()
     and v_kinds && array['cancelled', 'restored', 'time', 'room', 'teacher'] then
    perform public.notify_lecture_change(new, old, v_kinds, v_reason);
  end if;
  return null;
end;
$$;

revoke execute on function public.log_lecture_change() from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 4. Cancel, restore, reschedule
-- ---------------------------------------------------------------------

-- The lecture, locked, after checking the caller may change it and it
-- has not started.
create or replace function public.lecture_for_change(p_id uuid)
returns public.lectures
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lecture public.lectures;
begin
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

revoke execute on function public.lecture_for_change(uuid) from public, anon, authenticated;

create or replace function public.cancel_lecture(p_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lecture public.lectures := public.lecture_for_change(p_id);
  v_reason text := btrim(coalesce(p_reason, ''));
begin
  if v_lecture.status <> 'scheduled' then
    raise exception 'The lecture is already cancelled'
      using errcode = 'check_violation', hint = 'lecture_not_scheduled';
  end if;
  if length(v_reason) not between 1 and 300 then
    raise exception 'Give a reason (up to 300 characters)'
      using errcode = 'check_violation', hint = 'reason_required';
  end if;
  perform set_config('app.change_reason', v_reason, true);
  update public.lectures
  set status = 'cancelled', cancel_reason = v_reason, is_custom = series_id is not null or is_custom
  where id = p_id;
  perform set_config('app.change_reason', '', true);
end;
$$;

revoke execute on function public.cancel_lecture(uuid, text) from public, anon;
grant execute on function public.cancel_lecture(uuid, text) to authenticated;

create or replace function public.restore_lecture(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lecture public.lectures := public.lecture_for_change(p_id);
begin
  if v_lecture.status <> 'cancelled' then
    raise exception 'The lecture is not cancelled'
      using errcode = 'check_violation', hint = 'lecture_not_cancelled';
  end if;
  update public.lectures set status = 'scheduled', cancel_reason = null where id = p_id;
end;
$$;

revoke execute on function public.restore_lecture(uuid) from public, anon;
grant execute on function public.restore_lecture(uuid) to authenticated;

-- Moves a lecture that has not started to a later time and/or another
-- room (empty: online). Clashes are refused (SQLSTATE 23P01).
create or replace function public.reschedule_lecture(
  p_id uuid,
  p_starts_at timestamptz,
  p_ends_at timestamptz,
  p_room uuid,
  p_reason text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lecture public.lectures := public.lecture_for_change(p_id);
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  if v_lecture.status <> 'scheduled' then
    raise exception 'A cancelled lecture cannot be moved'
      using errcode = 'check_violation', hint = 'lecture_not_scheduled';
  end if;
  if p_starts_at <= now() then
    raise exception 'Pick a time that has not passed'
      using errcode = 'check_violation', hint = 'lecture_past';
  end if;
  if length(v_reason) > 300 then
    raise exception 'The reason is too long' using errcode = 'check_violation';
  end if;
  perform set_config('app.change_reason', coalesce(v_reason, ''), true);
  update public.lectures
  set starts_at = p_starts_at, ends_at = p_ends_at, room_id = p_room,
      is_custom = series_id is not null or is_custom
  where id = p_id;
  perform set_config('app.change_reason', '', true);
end;
$$;

revoke execute on function public.reschedule_lecture(uuid, timestamptz, timestamptz, uuid, text) from public, anon;
grant execute on function public.reschedule_lecture(uuid, timestamptz, timestamptz, uuid, text) to authenticated;
