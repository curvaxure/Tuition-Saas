-- Unit 27a: teacher leave and substitutes. See context/specs/27-teacher-leave.md.
--   * A teacher asks for leave (today up to 60 days ahead, at most 14
--     days). Academics Admins of the teacher's branches are told and one
--     of them approves or rejects.
--   * An Academics Admin picks a substitute per lecture (with or without
--     a leave). The lecture's teacher becomes the substitute; the Unit 15
--     change trigger tells the students and both teachers.

-- ---------------------------------------------------------------------
-- 1. Tables
-- ---------------------------------------------------------------------

create table public.teacher_leaves (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.teachers (id) on delete restrict,
  from_date date not null,
  to_date date not null,
  reason text not null check (length(btrim(reason)) between 3 and 300),
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected', 'withdrawn')),
  decision_note text check (decision_note is null or length(btrim(decision_note)) between 1 and 300),
  decided_by uuid references public.profiles (id) on delete set null,
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint teacher_leaves_dates_check check (to_date >= from_date and to_date - from_date <= 13),
  constraint teacher_leaves_decision_check check (
    (status in ('approved', 'rejected')) = (decided_at is not null)
  )
);

comment on table public.teacher_leaves is
  'Teacher leave. Written only by request_teacher_leave(), withdraw_teacher_leave() and decide_teacher_leave().';

create index teacher_leaves_teacher_idx on public.teacher_leaves (teacher_id, from_date);
create index teacher_leaves_status_idx on public.teacher_leaves (status, from_date);
create index teacher_leaves_decided_by_idx on public.teacher_leaves (decided_by);

create trigger teacher_leaves_set_updated_at
  before update on public.teacher_leaves
  for each row execute function public.set_updated_at();
-- No branch column: the audit row has no branch (SuperAdmin sees it).
create trigger teacher_leaves_audit
  after insert or update or delete on public.teacher_leaves
  for each row execute function public.audit_row('id', 'branch_id');

-- True when the teacher works in one of the caller's branches (Admin).
create or replace function public.teacher_in_my_branches(p_teacher uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.staff_branches sb
    where sb.user_id = p_teacher and sb.branch_id = any (public.my_branches())
  );
$$;

revoke execute on function public.teacher_in_my_branches(uuid) from public, anon;
grant execute on function public.teacher_in_my_branches(uuid) to authenticated;

alter table public.teacher_leaves enable row level security;
revoke all on table public.teacher_leaves from anon, authenticated;
grant select on table public.teacher_leaves to authenticated;

create policy teacher_leaves_select on public.teacher_leaves
  for select to authenticated
  using (
    (teacher_id = public.current_user_id() and public.my_role() = 'teacher')
    or public.my_role() = 'super_admin'
    or (public.my_role() = 'admin' and public.teacher_in_my_branches(teacher_id))
  );

create table public.substitutions (
  id uuid primary key default gen_random_uuid(),
  lecture_id uuid not null unique references public.lectures (id) on delete cascade,
  branch_id uuid not null references public.branches (id) on delete restrict,
  original_teacher_id uuid not null references public.teachers (id) on delete restrict,
  substitute_teacher_id uuid not null references public.teachers (id) on delete restrict,
  leave_id uuid references public.teacher_leaves (id) on delete set null,
  set_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint substitutions_different_check check (original_teacher_id <> substitute_teacher_id)
);

comment on table public.substitutions is
  'A lecture taken by another teacher. Written only by set_substitute() and remove_substitute().';

create index substitutions_branch_idx on public.substitutions (branch_id);
create index substitutions_original_idx on public.substitutions (original_teacher_id);
create index substitutions_substitute_idx on public.substitutions (substitute_teacher_id);
create index substitutions_leave_idx on public.substitutions (leave_id);
create index substitutions_set_by_idx on public.substitutions (set_by);

create trigger substitutions_set_updated_at
  before update on public.substitutions
  for each row execute function public.set_updated_at();
create trigger substitutions_audit
  after insert or update or delete on public.substitutions
  for each row execute function public.audit_row();

alter table public.substitutions enable row level security;
revoke all on table public.substitutions from anon, authenticated;
grant select on table public.substitutions to authenticated;

create policy substitutions_select on public.substitutions
  for select to authenticated
  using (
    public.my_role() = 'super_admin'
    or (public.my_role() = 'admin' and branch_id = any (public.my_branches()))
    or (public.my_role() = 'teacher'
        and public.current_user_id() in (original_teacher_id, substitute_teacher_id))
  );

-- ---------------------------------------------------------------------
-- 2. A substitute needs no assignment for the batch and subject
-- ---------------------------------------------------------------------

create or replace function public.check_lecture()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_day date := (new.starts_at at time zone 'Asia/Kolkata')::date;
  v_new boolean := tg_op = 'INSERT';
begin
  if not v_new and new.batch_id is distinct from old.batch_id then
    raise exception 'The batch of a lecture cannot change'
      using errcode = 'check_violation';
  end if;
  if (new.ends_at at time zone 'Asia/Kolkata')::date <> v_day
     and (new.ends_at at time zone 'Asia/Kolkata')::time <> '00:00' then
    raise exception 'A lecture starts and ends on the same day'
      using errcode = 'check_violation', hint = 'lecture_times';
  end if;
  if (v_new or new.subject_id is distinct from old.subject_id) and not exists (
    select 1 from public.batch_subjects bs
    where bs.batch_id = new.batch_id and bs.subject_id = new.subject_id
  ) then
    raise exception 'The subject is not taught in this batch'
      using errcode = 'check_violation', hint = 'subject_not_in_batch';
  end if;
  if (
    v_new
    or new.teacher_id is distinct from old.teacher_id
    or new.subject_id is distinct from old.subject_id
    or new.starts_at is distinct from old.starts_at
  ) and not exists (
    select 1 from public.teacher_assignments a
    where a.teacher_id = new.teacher_id
      and a.batch_id = new.batch_id
      and a.subject_id = new.subject_id
      and v_day >= a.starts_on
      and v_day <= coalesce(a.ends_on, 'infinity'::date)
  ) and not (
    not v_new and exists (
      select 1 from public.substitutions su
      where su.lecture_id = new.id and su.substitute_teacher_id = new.teacher_id
    )
  ) then
    raise exception 'The teacher is not assigned to this batch and subject on %', v_day
      using errcode = 'check_violation', hint = 'not_assigned';
  end if;
  if new.room_id is not null
     and (v_new or new.room_id is distinct from old.room_id)
     and not exists (
       select 1 from public.rooms r
       where r.id = new.room_id and r.branch_id = new.branch_id and r.is_active
     ) then
    raise exception 'The room is not an active room of this branch'
      using errcode = 'check_violation', hint = 'room_not_available';
  end if;
  if (v_new or new.starts_at is distinct from old.starts_at) and not exists (
    select 1 from public.academic_years y
    where y.id = new.academic_year_id and v_day between y.starts_on and y.ends_on
  ) then
    raise exception 'The lecture is outside the batch''s academic year'
      using errcode = 'check_violation', hint = 'outside_year';
  end if;
  return new;
end;
$$;

revoke execute on function public.check_lecture() from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 3. Helpers
-- ---------------------------------------------------------------------

-- True when the teacher has an approved leave on the lecture's day.
create or replace function public.teacher_on_leave(p_teacher uuid, p_starts_at timestamptz)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.teacher_leaves tl
    where tl.teacher_id = p_teacher
      and tl.status = 'approved'
      and (p_starts_at at time zone 'Asia/Kolkata')::date between tl.from_date and tl.to_date
  );
$$;

revoke execute on function public.teacher_on_leave(uuid, timestamptz) from public, anon, authenticated;

-- Notify the Academics Admins of every branch the teacher works in.
create or replace function public.notify_teacher_admins(
  p_teacher uuid,
  p_kind text,
  p_title text,
  p_body text,
  p_screen text
)
returns void
language sql
security definer
set search_path = ''
as $$
  select public.notify(a.user_id, p_kind, p_title, p_body,
    jsonb_build_object('screen', p_screen), a.branch_id, false)
  from (
    select distinct on (sb2.user_id) sb2.user_id, sb2.branch_id
    from public.staff_branches sb
    join public.staff_branches sb2 on sb2.branch_id = sb.branch_id
    join public.profiles p on p.id = sb2.user_id and p.role = 'admin'
    join public.admin_permissions ap on ap.user_id = sb2.user_id and ap.permission = 'academics'
    where sb.user_id = p_teacher
    order by sb2.user_id, sb2.branch_id
  ) a;
$$;

revoke execute on function public.notify_teacher_admins(uuid, text, text, text, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 4. Teacher: preview, ask, withdraw
-- ---------------------------------------------------------------------

-- The signed-in teacher's lectures a leave would cover (scheduled, not
-- on a holiday, not started), earliest first.
create or replace function public.teacher_leave_preview(p_from date, p_to date)
returns table (
  lecture_id uuid,
  starts_at timestamptz,
  subject_name text,
  batch_name text,
  branch_name text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if public.my_role() is distinct from 'teacher' then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 13 then
    return;
  end if;

  return query
  select l.id, l.starts_at, s.name, b.name, br.name
  from public.lectures l
  join public.subjects s on s.id = l.subject_id
  join public.batches b on b.id = l.batch_id
  join public.branches br on br.id = l.branch_id
  where l.teacher_id = public.current_user_id()
    and l.status = 'scheduled'
    and l.starts_at > now()
    and l.starts_at >= (p_from::timestamp at time zone 'Asia/Kolkata')
    and l.starts_at < ((p_to + 1)::timestamp at time zone 'Asia/Kolkata')
    and not public.lecture_on_holiday(l.batch_id, l.starts_at)
  order by l.starts_at;
end;
$$;

revoke execute on function public.teacher_leave_preview(date, date) from public, anon;
grant execute on function public.teacher_leave_preview(date, date) to authenticated;

create or replace function public.request_teacher_leave(p_from date, p_to date, p_reason text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.current_user_id();
  v_today date := (now() at time zone 'Asia/Kolkata')::date;
  v_reason text := btrim(coalesce(p_reason, ''));
  v_id uuid;
  v_name text;
begin
  if public.my_role() is distinct from 'teacher' then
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

  perform 1 from public.teachers t where t.id = v_me for update;
  if exists (
    select 1 from public.teacher_leaves tl
    where tl.teacher_id = v_me
      and tl.status in ('pending', 'approved')
      and tl.from_date <= p_to and tl.to_date >= p_from
  ) then
    raise exception 'You already asked for leave on these days'
      using errcode = 'check_violation', hint = 'leave_overlap';
  end if;

  insert into public.teacher_leaves (teacher_id, from_date, to_date, reason)
  values (v_me, p_from, p_to, v_reason)
  returning id into v_id;

  select p.full_name into v_name from public.profiles p where p.id = v_me;
  perform public.notify_teacher_admins(v_me, 'teacher_leave_requested',
    left('Teacher leave: ' || v_name, 120),
    left(public.leave_days(p_from, p_to) || '. ' || v_reason, 1000),
    '/staff/leave-requests?who=teachers&id=' || v_id);

  return v_id;
end;
$$;

revoke execute on function public.request_teacher_leave(date, date, text) from public, anon;
grant execute on function public.request_teacher_leave(date, date, text) to authenticated;

create or replace function public.withdraw_teacher_leave(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.teacher_leaves;
begin
  select * into v_row from public.teacher_leaves tl
  where tl.id = p_id and tl.teacher_id = public.current_user_id()
  for update;
  if not found or public.my_role() is distinct from 'teacher' then
    raise exception 'Request not found' using errcode = 'no_data_found';
  end if;
  if v_row.status <> 'pending' then
    raise exception 'This request was already decided'
      using errcode = 'check_violation', hint = 'leave_decided';
  end if;
  update public.teacher_leaves set status = 'withdrawn' where id = p_id;
end;
$$;

revoke execute on function public.withdraw_teacher_leave(uuid) from public, anon;
grant execute on function public.withdraw_teacher_leave(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- 5. Admin: list, decide
-- ---------------------------------------------------------------------

-- Teachers' leaves for a branch (all the caller's branches when null).
-- p_open true: waiting, oldest first; false: decided or withdrawn in the
-- last 90 days, newest first. Lecture counts are for p_branch (or every
-- branch the caller can see).
create or replace function public.teacher_leave_list(p_branch uuid default null, p_open boolean default true)
returns table (
  id uuid,
  teacher_id uuid,
  full_name text,
  username text,
  from_date date,
  to_date date,
  reason text,
  status text,
  decision_note text,
  decided_by_name text,
  decided_at timestamptz,
  created_at timestamptz,
  lectures integer,
  needs_substitute integer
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
  select tl.id, tl.teacher_id, p.full_name, p.username, tl.from_date, tl.to_date, tl.reason,
         tl.status, tl.decision_note, d.full_name, tl.decided_at, tl.created_at,
         (select count(*)::int from public.teacher_leave_lectures(tl.id, p_branch) x),
         (select count(*)::int from public.teacher_leave_lectures(tl.id, p_branch) x
          where x.status = 'scheduled' and x.teacher_id = tl.teacher_id and not x.started)
  from public.teacher_leaves tl
  join public.profiles p on p.id = tl.teacher_id
  left join public.profiles d on d.id = tl.decided_by
  where (public.my_role() = 'super_admin' or public.teacher_in_my_branches(tl.teacher_id))
    and (p_branch is null or exists (
      select 1 from public.staff_branches sb
      where sb.user_id = tl.teacher_id and sb.branch_id = p_branch
    ))
    and case when p_open then tl.status = 'pending'
             else tl.status <> 'pending' and tl.updated_at > now() - interval '90 days' end
  order by
    case when p_open then tl.created_at end asc,
    case when not p_open then tl.updated_at end desc;
end;
$$;

revoke execute on function public.teacher_leave_list(uuid, boolean) from public, anon;
grant execute on function public.teacher_leave_list(uuid, boolean) to authenticated;

-- The lectures a leave covers in a branch (every visible branch when
-- null): the teacher's own lectures in those days, and the ones handed
-- to a substitute because of it. Not on a holiday. teacher_id is who
-- teaches it now.
create or replace function public.teacher_leave_lectures(p_leave uuid, p_branch uuid default null)
returns table (
  lecture_id uuid,
  branch_id uuid,
  starts_at timestamptz,
  ends_at timestamptz,
  subject_id uuid,
  subject_name text,
  batch_name text,
  room_name text,
  status text,
  teacher_id uuid,
  teacher_name text,
  started boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_leave public.teacher_leaves;
begin
  select * into v_leave from public.teacher_leaves tl where tl.id = p_leave;
  if not found or not (
    public.my_role() = 'super_admin'
    or (public.my_role() = 'admin' and public.teacher_in_my_branches(v_leave.teacher_id))
    or (public.my_role() = 'teacher' and v_leave.teacher_id = public.current_user_id())
  ) then
    raise exception 'Request not found' using errcode = 'no_data_found';
  end if;

  return query
  select l.id, l.branch_id, l.starts_at, l.ends_at, l.subject_id, s.name, b.name, r.name,
         l.status, l.teacher_id, p.full_name, l.starts_at <= now()
  from public.lectures l
  join public.subjects s on s.id = l.subject_id
  join public.batches b on b.id = l.batch_id
  join public.profiles p on p.id = l.teacher_id
  left join public.rooms r on r.id = l.room_id
  left join public.substitutions su on su.lecture_id = l.id
  where (l.teacher_id = v_leave.teacher_id or su.original_teacher_id = v_leave.teacher_id)
    and l.starts_at >= (v_leave.from_date::timestamp at time zone 'Asia/Kolkata')
    and l.starts_at < ((v_leave.to_date + 1)::timestamp at time zone 'Asia/Kolkata')
    and not public.lecture_on_holiday(l.batch_id, l.starts_at)
    and (p_branch is null or l.branch_id = p_branch)
    and (public.my_role() in ('super_admin', 'teacher') or l.branch_id = any (public.my_branches()))
  order by l.starts_at;
end;
$$;

revoke execute on function public.teacher_leave_lectures(uuid, uuid) from public, anon;
grant execute on function public.teacher_leave_lectures(uuid, uuid) to authenticated;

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

revoke execute on function public.decide_teacher_leave(uuid, boolean, text) from public, anon;
grant execute on function public.decide_teacher_leave(uuid, boolean, text) to authenticated;

-- ---------------------------------------------------------------------
-- 6. Substitutes
-- ---------------------------------------------------------------------

-- The lecture, locked, after checking the caller is an Academics Admin
-- of its branch and it is scheduled and has not started.
create or replace function public.lecture_for_substitute(p_id uuid)
returns public.lectures
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lecture public.lectures;
begin
  select * into v_lecture from public.lectures l where l.id = p_id for update;
  if not found or not (
    public.my_role() = 'super_admin'
    or (public.my_role() = 'admin' and v_lecture.branch_id = any (public.my_branches()))
  ) then
    raise exception 'Lecture not found' using errcode = 'no_data_found';
  end if;
  if not public.can_act('academics', v_lecture.branch_id) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if v_lecture.status <> 'scheduled' then
    raise exception 'The lecture is cancelled' using errcode = 'check_violation', hint = 'lecture_cancelled';
  end if;
  if v_lecture.starts_at <= now() then
    raise exception 'The lecture has started' using errcode = 'check_violation', hint = 'lecture_started';
  end if;
  return v_lecture;
end;
$$;

revoke execute on function public.lecture_for_substitute(uuid) from public, anon, authenticated;

-- Teachers who could take the lecture: active teachers of its branch
-- other than its own teacher, with whether they teach the subject, are
-- busy then, or are on approved leave that day. Free subject teachers first.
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

revoke execute on function public.substitute_options(uuid) from public, anon;
grant execute on function public.substitute_options(uuid) to authenticated;

create or replace function public.set_substitute(p_lecture uuid, p_teacher uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lecture public.lectures := public.lecture_for_substitute(p_lecture);
  v_original uuid;
  v_leave uuid;
  v_name text;
begin
  if p_teacher is null or p_teacher = v_lecture.teacher_id then
    raise exception 'Choose another teacher' using errcode = 'check_violation', hint = 'substitute_same';
  end if;
  if not exists (
    select 1 from public.staff_branches sb
    join public.profiles p on p.id = sb.user_id and p.role = 'teacher'
      and p.is_active and p.deleted_at is null and p.anonymised_at is null
    where sb.user_id = p_teacher and sb.branch_id = v_lecture.branch_id
  ) then
    raise exception 'The teacher does not work in this branch'
      using errcode = 'check_violation', hint = 'substitute_branch';
  end if;
  if public.teacher_on_leave(p_teacher, v_lecture.starts_at) then
    raise exception 'The teacher is on leave that day'
      using errcode = 'check_violation', hint = 'substitute_on_leave';
  end if;
  if exists (
    select 1 from public.lectures o
    where o.teacher_id = p_teacher and o.status = 'scheduled' and o.id <> v_lecture.id
      and tstzrange(o.starts_at, o.ends_at) && tstzrange(v_lecture.starts_at, v_lecture.ends_at)
  ) then
    raise exception 'The teacher has another lecture then'
      using errcode = 'check_violation', hint = 'substitute_busy';
  end if;

  select su.original_teacher_id into v_original
  from public.substitutions su where su.lecture_id = p_lecture;
  v_original := coalesce(v_original, v_lecture.teacher_id);

  if p_teacher = v_original then
    perform public.remove_substitute(p_lecture);
    return;
  end if;

  select tl.id into v_leave from public.teacher_leaves tl
  where tl.teacher_id = v_original and tl.status = 'approved'
    and (v_lecture.starts_at at time zone 'Asia/Kolkata')::date between tl.from_date and tl.to_date
  limit 1;

  insert into public.substitutions (lecture_id, branch_id, original_teacher_id, substitute_teacher_id, leave_id, set_by)
  values (p_lecture, v_lecture.branch_id, v_original, p_teacher, v_leave, public.current_user_id())
  on conflict (lecture_id) do update
    set substitute_teacher_id = excluded.substitute_teacher_id,
        leave_id = excluded.leave_id,
        set_by = excluded.set_by;

  select p.full_name into v_name from public.profiles p where p.id = v_original;
  perform set_config('app.change_reason', left('Substitute for ' || v_name, 300), true);
  update public.lectures
  set teacher_id = p_teacher, is_custom = series_id is not null or is_custom
  where id = p_lecture;
  perform set_config('app.change_reason', '', true);
end;
$$;

revoke execute on function public.set_substitute(uuid, uuid) from public, anon;
grant execute on function public.set_substitute(uuid, uuid) to authenticated;

-- Back to the original teacher (who must be free then).
create or replace function public.remove_substitute(p_lecture uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lecture public.lectures := public.lecture_for_substitute(p_lecture);
  v_sub public.substitutions;
begin
  select * into v_sub from public.substitutions su where su.lecture_id = p_lecture;
  if not found then
    raise exception 'The lecture has no substitute' using errcode = 'no_data_found';
  end if;
  if exists (
    select 1 from public.lectures o
    where o.teacher_id = v_sub.original_teacher_id and o.status = 'scheduled' and o.id <> p_lecture
      and tstzrange(o.starts_at, o.ends_at) && tstzrange(v_lecture.starts_at, v_lecture.ends_at)
  ) then
    raise exception 'The teacher has another lecture then'
      using errcode = 'check_violation', hint = 'substitute_busy';
  end if;

  perform set_config('app.change_reason', 'Substitute removed', true);
  update public.lectures set teacher_id = v_sub.original_teacher_id where id = p_lecture;
  perform set_config('app.change_reason', '', true);
  delete from public.substitutions where lecture_id = p_lecture;
end;
$$;

revoke execute on function public.remove_substitute(uuid) from public, anon;
grant execute on function public.remove_substitute(uuid) to authenticated;
