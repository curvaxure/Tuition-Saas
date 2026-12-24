-- Unit 13: timetable backend.
--   teacher_assignments  who teaches which subject to which batch, when
--   lecture_series       the weekly timetable: one row per weekly slot
--   lectures             one row per dated lecture (made by a series, or
--                        a one-off)
--   lecture_changes      what changed in a single lecture, and who did it
-- Clashes (room, teacher, batch) are refused by exclusion constraints.
-- Lectures inside a batch holiday are kept and marked when read.
-- Writes go through functions (Academics switch); see
-- context/specs/13-timetable-backend.md.

-- ---------------------------------------------------------------------
-- 1. Helpers
-- ---------------------------------------------------------------------

-- The business date (the centre works in IST only).
create or replace function public.today_ist()
returns date
language sql
stable
set search_path = ''
as $$
  select (now() at time zone 'Asia/Kolkata')::date;
$$;

grant execute on function public.today_ist() to authenticated, service_role;

-- ---------------------------------------------------------------------
-- 2. Teacher assignments
-- ---------------------------------------------------------------------

create table public.teacher_assignments (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.teachers (id) on delete restrict,
  batch_id uuid not null references public.batches (id) on delete restrict,
  subject_id uuid not null references public.subjects (id) on delete restrict,
  -- Copied from the batch.
  branch_id uuid not null references public.branches (id) on delete restrict,
  academic_year_id uuid not null references public.academic_years (id) on delete restrict,
  starts_on date not null,
  -- Empty: until the end of the academic year.
  ends_on date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint teacher_assignments_dates_check check (ends_on is null or ends_on >= starts_on),
  constraint teacher_assignments_no_overlap exclude using gist (
    teacher_id with =, batch_id with =, subject_id with =,
    daterange(starts_on, ends_on, '[]') with &&
  )
);

comment on table public.teacher_assignments is
  'Who teaches which subject to which batch, from and to a date. Current and upcoming assignments can coexist.';

create index teacher_assignments_teacher_idx on public.teacher_assignments (teacher_id);
create index teacher_assignments_batch_idx on public.teacher_assignments (batch_id);
create index teacher_assignments_subject_idx on public.teacher_assignments (subject_id);
create index teacher_assignments_branch_year_idx on public.teacher_assignments (branch_id, academic_year_id);
create index teacher_assignments_year_idx on public.teacher_assignments (academic_year_id);

-- The subject is one of the batch's, the teacher teaches it, and the
-- dates lie inside the batch's academic year.
create or replace function public.check_teacher_assignment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and (
    new.teacher_id is distinct from old.teacher_id
    or new.batch_id is distinct from old.batch_id
    or new.subject_id is distinct from old.subject_id
  ) then
    raise exception 'Only the dates of an assignment can change'
      using errcode = 'check_violation';
  end if;
  if not exists (
    select 1 from public.batch_subjects bs
    where bs.batch_id = new.batch_id and bs.subject_id = new.subject_id
  ) then
    raise exception 'The subject is not taught in this batch'
      using errcode = 'check_violation', hint = 'subject_not_in_batch';
  end if;
  if not exists (
    select 1 from public.teacher_subjects ts
    where ts.teacher_id = new.teacher_id and ts.subject_id = new.subject_id
  ) then
    raise exception 'The teacher does not teach this subject'
      using errcode = 'check_violation', hint = 'teacher_subject';
  end if;
  if not exists (
    select 1 from public.academic_years y
    where y.id = new.academic_year_id
      and new.starts_on between y.starts_on and y.ends_on
      and coalesce(new.ends_on, y.ends_on) <= y.ends_on
  ) then
    raise exception 'The dates are outside the batch''s academic year'
      using errcode = 'check_violation', hint = 'outside_year';
  end if;
  return new;
end;
$$;

revoke execute on function public.check_teacher_assignment() from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 3. Weekly timetable and lectures
-- ---------------------------------------------------------------------

create table public.lecture_series (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references public.batches (id) on delete restrict,
  subject_id uuid not null references public.subjects (id) on delete restrict,
  teacher_id uuid not null references public.teachers (id) on delete restrict,
  -- Empty for an online-only class.
  room_id uuid references public.rooms (id) on delete restrict,
  branch_id uuid not null references public.branches (id) on delete restrict,
  academic_year_id uuid not null references public.academic_years (id) on delete restrict,
  -- ISO weekday: 1 = Monday ... 7 = Sunday.
  weekday smallint not null check (weekday between 1 and 7),
  starts_at time not null,
  ends_at time not null,
  meet_link text check (meet_link ~ '^https://[^\s]{4,}$' and length(meet_link) <= 300),
  starts_on date not null,
  ends_on date not null,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint lecture_series_times_check
    check (ends_at - starts_at between interval '15 minutes' and interval '4 hours'),
  constraint lecture_series_dates_check check (ends_on >= starts_on)
);

comment on table public.lecture_series is
  'The weekly timetable: one row per weekly slot of a batch. Saving it writes the dated lectures.';

create index lecture_series_batch_idx on public.lecture_series (batch_id);
create index lecture_series_subject_idx on public.lecture_series (subject_id);
create index lecture_series_teacher_idx on public.lecture_series (teacher_id);
create index lecture_series_room_idx on public.lecture_series (room_id);
create index lecture_series_branch_year_idx on public.lecture_series (branch_id, academic_year_id);
create index lecture_series_year_idx on public.lecture_series (academic_year_id);
create index lecture_series_created_by_idx on public.lecture_series (created_by);

create table public.lectures (
  id uuid primary key default gen_random_uuid(),
  series_id uuid references public.lecture_series (id) on delete set null,
  -- The weekly slot's date this lecture came from (kept when it moves).
  series_date date,
  batch_id uuid not null references public.batches (id) on delete restrict,
  subject_id uuid not null references public.subjects (id) on delete restrict,
  teacher_id uuid not null references public.teachers (id) on delete restrict,
  room_id uuid references public.rooms (id) on delete restrict,
  branch_id uuid not null references public.branches (id) on delete restrict,
  academic_year_id uuid not null references public.academic_years (id) on delete restrict,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  meet_link text check (meet_link ~ '^https://[^\s]{4,}$' and length(meet_link) <= 300),
  status text not null default 'scheduled' check (status in ('scheduled', 'cancelled')),
  cancel_reason text check (length(cancel_reason) <= 300),
  -- Changed on its own: editing the weekly slot leaves it alone.
  is_custom boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint lectures_times_check
    check (ends_at - starts_at between interval '15 minutes' and interval '4 hours'),
  -- A lecture of a weekly slot knows the slot's date (kept if the slot
  -- is removed later and series_id becomes empty).
  constraint lectures_series_date_check check (series_id is null or series_date is not null),
  constraint lectures_series_slot_key unique (series_id, series_date),
  constraint lectures_room_clash exclude using gist (
    room_id with =, tstzrange(starts_at, ends_at) with &&
  ) where (status = 'scheduled'),
  constraint lectures_teacher_clash exclude using gist (
    teacher_id with =, tstzrange(starts_at, ends_at) with &&
  ) where (status = 'scheduled'),
  constraint lectures_batch_clash exclude using gist (
    batch_id with =, tstzrange(starts_at, ends_at) with &&
  ) where (status = 'scheduled')
);

comment on table public.lectures is
  'One row per dated lecture. Scheduled lectures never overlap in a room, for a teacher or for a batch.';

create index lectures_batch_starts_idx on public.lectures (batch_id, starts_at);
create index lectures_teacher_starts_idx on public.lectures (teacher_id, starts_at);
create index lectures_room_starts_idx on public.lectures (room_id, starts_at);
create index lectures_branch_starts_idx on public.lectures (branch_id, starts_at);
create index lectures_subject_idx on public.lectures (subject_id);
create index lectures_year_idx on public.lectures (academic_year_id);

create table public.lecture_changes (
  id uuid primary key default gen_random_uuid(),
  lecture_id uuid not null references public.lectures (id) on delete cascade,
  branch_id uuid not null references public.branches (id) on delete restrict,
  changed_by uuid references public.profiles (id) on delete set null,
  -- Any of: cancelled, restored, time, room, teacher, link.
  kinds text[] not null,
  reason text check (length(reason) <= 300),
  before jsonb not null,
  after jsonb not null,
  created_at timestamptz not null default now()
);

comment on table public.lecture_changes is
  'What changed in a single lecture (time, room, teacher, link, cancelled), who changed it and why.';

create index lecture_changes_lecture_idx on public.lecture_changes (lecture_id, created_at);
create index lecture_changes_branch_idx on public.lecture_changes (branch_id);
create index lecture_changes_changed_by_idx on public.lecture_changes (changed_by);

-- A series' subject is the batch's, its teacher teaches it, its room is
-- an active room of the branch, its dates lie in the academic year.
create or replace function public.check_lecture_series()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.batch_id is distinct from old.batch_id then
    raise exception 'The batch of a weekly lecture cannot change'
      using errcode = 'check_violation';
  end if;
  if not exists (
    select 1 from public.batch_subjects bs
    where bs.batch_id = new.batch_id and bs.subject_id = new.subject_id
  ) then
    raise exception 'The subject is not taught in this batch'
      using errcode = 'check_violation', hint = 'subject_not_in_batch';
  end if;
  if not exists (
    select 1 from public.teacher_subjects ts
    where ts.teacher_id = new.teacher_id and ts.subject_id = new.subject_id
  ) then
    raise exception 'The teacher does not teach this subject'
      using errcode = 'check_violation', hint = 'teacher_subject';
  end if;
  if new.room_id is not null and not exists (
    select 1 from public.rooms r
    where r.id = new.room_id and r.branch_id = new.branch_id and r.is_active
  ) then
    raise exception 'The room is not an active room of this branch'
      using errcode = 'check_violation', hint = 'room_not_available';
  end if;
  if not exists (
    select 1 from public.academic_years y
    where y.id = new.academic_year_id
      and new.starts_on >= y.starts_on and new.ends_on <= y.ends_on
  ) then
    raise exception 'The dates are outside the batch''s academic year'
      using errcode = 'check_violation', hint = 'outside_year';
  end if;
  return new;
end;
$$;

revoke execute on function public.check_lecture_series() from public, anon, authenticated;

-- A lecture's subject is the batch's, its teacher is assigned to the
-- batch and subject on that day, its room is an active room of the
-- branch, and it lies on one day inside the academic year. Checked when
-- the lecture is made and when those fields change.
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

-- An assignment may not be shortened or removed while lectures that need
-- it are still to come (end the weekly lectures first).
create or replace function public.guard_assignment_lectures()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1 from public.lectures l
    where l.teacher_id = old.teacher_id
      and l.batch_id = old.batch_id
      and l.subject_id = old.subject_id
      and l.status = 'scheduled'
      and l.starts_at > now()
      and not (
        tg_op = 'UPDATE'
        and (l.starts_at at time zone 'Asia/Kolkata')::date
            between new.starts_on and coalesce(new.ends_on, 'infinity'::date)
      )
      and not exists (
        select 1 from public.teacher_assignments a
        where a.id <> old.id
          and a.teacher_id = l.teacher_id
          and a.batch_id = l.batch_id
          and a.subject_id = l.subject_id
          and (l.starts_at at time zone 'Asia/Kolkata')::date
              between a.starts_on and coalesce(a.ends_on, 'infinity'::date)
      )
  ) then
    raise exception 'Lectures still to come need this assignment'
      using errcode = 'check_violation', hint = 'assignment_has_lectures';
  end if;
  return coalesce(new, old);
end;
$$;

revoke execute on function public.guard_assignment_lectures() from public, anon, authenticated;

-- Writes one lecture_changes row when a lecture's time, room, teacher,
-- link or status changes. Functions may pass a reason in the setting
-- app.change_reason (Unit 15).
create or replace function public.log_lecture_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_kinds text[] := '{}';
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
    nullif(current_setting('app.change_reason', true), ''),
    jsonb_build_object(
      'status', old.status, 'starts_at', old.starts_at, 'ends_at', old.ends_at,
      'room_id', old.room_id, 'teacher_id', old.teacher_id, 'meet_link', old.meet_link
    ),
    jsonb_build_object(
      'status', new.status, 'starts_at', new.starts_at, 'ends_at', new.ends_at,
      'room_id', new.room_id, 'teacher_id', new.teacher_id, 'meet_link', new.meet_link
    )
  );
  return null;
end;
$$;

revoke execute on function public.log_lecture_change() from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 4. Triggers
-- ---------------------------------------------------------------------

create trigger teacher_assignments_set_updated_at before update on public.teacher_assignments
  for each row execute function public.set_updated_at();
create trigger lecture_series_set_updated_at before update on public.lecture_series
  for each row execute function public.set_updated_at();
create trigger lectures_set_updated_at before update on public.lectures
  for each row execute function public.set_updated_at();

create trigger teacher_assignments_10_scope before insert or update on public.teacher_assignments
  for each row execute function public.set_batch_scope();
create trigger teacher_assignments_20_check before insert or update on public.teacher_assignments
  for each row execute function public.check_teacher_assignment();
create trigger teacher_assignments_25_lectures before update or delete on public.teacher_assignments
  for each row execute function public.guard_assignment_lectures();
create trigger teacher_assignments_30_past_year before insert or update or delete on public.teacher_assignments
  for each row execute function public.guard_past_year();

create trigger lecture_series_10_scope before insert or update on public.lecture_series
  for each row execute function public.set_batch_scope();
create trigger lecture_series_20_check before insert or update on public.lecture_series
  for each row execute function public.check_lecture_series();
create trigger lecture_series_30_past_year before insert or update or delete on public.lecture_series
  for each row execute function public.guard_past_year();

create trigger lectures_10_scope before insert or update on public.lectures
  for each row execute function public.set_batch_scope();
create trigger lectures_20_check before insert or update on public.lectures
  for each row execute function public.check_lecture();
create trigger lectures_30_past_year before insert or update or delete on public.lectures
  for each row execute function public.guard_past_year();
create trigger lectures_40_log_change after update on public.lectures
  for each row execute function public.log_lecture_change();

create trigger teacher_assignments_audit after insert or update or delete on public.teacher_assignments
  for each row execute function public.audit_row();
create trigger lecture_series_audit after insert or update or delete on public.lecture_series
  for each row execute function public.audit_row();
-- Lectures written (and rewritten) by a weekly slot are covered by the
-- slot's audit row; single lectures and every change to one are logged.
create trigger lectures_audit after update on public.lectures
  for each row execute function public.audit_row();
create trigger lectures_audit_delete after delete on public.lectures
  for each row when (old.series_id is null or old.is_custom) execute function public.audit_row();
create trigger lectures_audit_one_off after insert on public.lectures
  for each row when (new.series_id is null) execute function public.audit_row();

-- ---------------------------------------------------------------------
-- 5. Access helpers
-- ---------------------------------------------------------------------

-- Student: the batch of the active enrolment. Teacher: batches of
-- assignments that have not ended. Others: none (they use branches).
create or replace function public.my_batches()
returns uuid[]
language sql
stable
security definer
set search_path = ''
as $$
  select case public.my_role()
    when 'student' then
      coalesce((select array_agg(e.batch_id) from public.enrolments e
                where e.student_id = public.current_user_id() and e.status = 'active'), '{}')
    when 'teacher' then
      coalesce((select array_agg(distinct a.batch_id) from public.teacher_assignments a
                where a.teacher_id = public.current_user_id()
                  and coalesce(a.ends_on, 'infinity'::date) >= public.today_ist()), '{}')
    else '{}'::uuid[]
  end;
$$;

revoke execute on function public.my_batches() from public, anon;
grant execute on function public.my_batches() to authenticated;

-- Who may read a lecture: SuperAdmin; Admins of the branch; its teacher
-- and teachers assigned (not ended) to its batch and subject; students
-- of its batch.
create or replace function public.can_see_lecture(
  p_branch uuid, p_batch uuid, p_subject uuid, p_teacher uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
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
  end;
$$;

revoke execute on function public.can_see_lecture(uuid, uuid, uuid, uuid) from public, anon;
grant execute on function public.can_see_lecture(uuid, uuid, uuid, uuid) to authenticated;

-- The dated slots of a weekly lecture from p_from to p_to that have not
-- started yet.
create or replace function public.series_slots(
  p_weekday smallint, p_starts_at time, p_ends_at time, p_from date, p_to date
)
returns table (series_date date, starts_at timestamptz, ends_at timestamptz)
language sql
stable
set search_path = ''
as $$
  select d::date,
         (d::date + p_starts_at) at time zone 'Asia/Kolkata',
         (d::date + p_ends_at) at time zone 'Asia/Kolkata'
  from generate_series(p_from::timestamp, p_to::timestamp, interval '1 day') d
  where extract(isodow from d) = p_weekday
    and ((d::date + p_starts_at) at time zone 'Asia/Kolkata') > now();
$$;

revoke execute on function public.series_slots(smallint, time, time, date, date) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 6. Row-level security and grants
-- ---------------------------------------------------------------------

alter table public.teacher_assignments enable row level security;
alter table public.lecture_series enable row level security;
alter table public.lectures enable row level security;
alter table public.lecture_changes enable row level security;

create policy teacher_assignments_select on public.teacher_assignments
  for select to authenticated
  using (
    (teacher_id = public.current_user_id() and public.my_role() is not null)
    or (public.my_role() in ('super_admin', 'admin') and branch_id = any (public.my_branches()))
  );
create policy teacher_assignments_insert on public.teacher_assignments
  for insert to authenticated with check (public.can_act('academics', branch_id));
create policy teacher_assignments_update on public.teacher_assignments
  for update to authenticated
  using (public.can_act('academics', branch_id)) with check (public.can_act('academics', branch_id));
create policy teacher_assignments_delete on public.teacher_assignments
  for delete to authenticated using (public.can_act('academics', branch_id));

create policy lecture_series_select on public.lecture_series
  for select to authenticated
  using (public.my_role() in ('super_admin', 'admin') and branch_id = any (public.my_branches()));

create policy lectures_select on public.lectures
  for select to authenticated
  using (public.can_see_lecture(branch_id, batch_id, subject_id, teacher_id));

create policy lecture_changes_select on public.lecture_changes
  for select to authenticated
  using (exists (select 1 from public.lectures l where l.id = lecture_changes.lecture_id));

-- Teachers and students also read their own batches (name, shift).
drop policy batches_select on public.batches;
create policy batches_select on public.batches
  for select to authenticated
  using (
    (public.my_role() in ('super_admin', 'admin') and branch_id = any (public.my_branches()))
    or id = any (public.my_batches())
  );

revoke all on table
  public.teacher_assignments, public.lecture_series, public.lectures, public.lecture_changes
  from anon;
grant select on table
  public.teacher_assignments, public.lecture_series, public.lectures, public.lecture_changes
  to authenticated;
grant insert (teacher_id, batch_id, subject_id, starts_on, ends_on),
      update (starts_on, ends_on), delete
  on table public.teacher_assignments to authenticated;
grant select, insert, update, delete on table
  public.teacher_assignments, public.lecture_series, public.lectures, public.lecture_changes
  to service_role;

-- ---------------------------------------------------------------------
-- 7. Clash check, saving the weekly timetable, single lectures
-- ---------------------------------------------------------------------

-- The batch's branch, after checking the caller may change its timetable.
create or replace function public.timetable_branch(p_batch uuid)
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_branch uuid;
  v_active boolean;
begin
  select b.branch_id, b.is_active into v_branch, v_active
  from public.batches b where b.id = p_batch;
  if v_branch is null or not public.can_act('academics', v_branch) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if not v_active then
    raise exception 'The batch is not active'
      using errcode = 'check_violation', hint = 'batch_inactive';
  end if;
  return v_branch;
end;
$$;

revoke execute on function public.timetable_branch(uuid) from public, anon, authenticated;

-- Scheduled lectures that would clash with lectures at these times for
-- this batch, teacher or room. Lectures of p_ignore_series that a save
-- would replace, and p_ignore_lecture, do not count. The other lecture's
-- batch and subject are named only when the caller may see them.
create or replace function public.lecture_clashes(
  p_batch uuid,
  p_teacher uuid,
  p_room uuid,
  p_ranges tstzrange[],
  p_ignore_series uuid default null,
  p_ignore_lecture uuid default null
)
returns table (
  kind text,
  lecture_id uuid,
  starts_at timestamptz,
  ends_at timestamptz,
  batch_name text,
  subject_name text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.timetable_branch(p_batch);
  if cardinality(p_ranges) > 400 then
    raise exception 'Too many lectures to check at once'
      using errcode = 'check_violation', hint = 'too_many';
  end if;

  return query
  select distinct on (l.id)
    case
      when l.batch_id = p_batch then 'batch'
      when l.teacher_id = p_teacher then 'teacher'
      else 'room'
    end,
    l.id,
    l.starts_at,
    l.ends_at,
    case when public.can_see_lecture(l.branch_id, l.batch_id, l.subject_id, l.teacher_id)
      then b.name end,
    case when public.can_see_lecture(l.branch_id, l.batch_id, l.subject_id, l.teacher_id)
      then s.name end
  from public.lectures l
  join unnest(p_ranges) r on tstzrange(l.starts_at, l.ends_at) && r
  join public.batches b on b.id = l.batch_id
  join public.subjects s on s.id = l.subject_id
  where l.status = 'scheduled'
    and (l.batch_id = p_batch or l.teacher_id = p_teacher or (p_room is not null and l.room_id = p_room))
    and (p_ignore_lecture is null or l.id <> p_ignore_lecture)
    and not (
      p_ignore_series is not null
      and l.series_id = p_ignore_series
      and not l.is_custom
      and l.starts_at > now()
    )
  order by l.id, l.starts_at;
end;
$$;

revoke execute on function public.lecture_clashes(uuid, uuid, uuid, tstzrange[], uuid, uuid) from public, anon;
grant execute on function public.lecture_clashes(uuid, uuid, uuid, tstzrange[], uuid, uuid) to authenticated;

-- Clashes a weekly lecture would cause from its start (or today) to its
-- end. Same arguments as save_series.
create or replace function public.series_clashes(
  p_id uuid,
  p_batch uuid,
  p_teacher uuid,
  p_room uuid,
  p_weekday smallint,
  p_starts_at time,
  p_ends_at time,
  p_starts_on date,
  p_ends_on date
)
returns table (
  kind text,
  lecture_id uuid,
  starts_at timestamptz,
  ends_at timestamptz,
  batch_name text,
  subject_name text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_to date := p_ends_on;
begin
  if v_to is null then
    select y.ends_on into v_to
    from public.batches b join public.academic_years y on y.id = b.academic_year_id
    where b.id = p_batch;
  end if;
  return query
  select * from public.lecture_clashes(
    p_batch, p_teacher, p_room,
    coalesce((
      select array_agg(tstzrange(sl.starts_at, sl.ends_at))
      from public.series_slots(p_weekday, p_starts_at, p_ends_at,
                               greatest(p_starts_on, public.today_ist()), v_to) sl
    ), '{}'),
    p_id, null
  );
end;
$$;

revoke execute on function public.series_clashes(uuid, uuid, uuid, uuid, smallint, time, time, date, date) from public, anon;
grant execute on function public.series_clashes(uuid, uuid, uuid, uuid, smallint, time, time, date, date) to authenticated;

-- Adds (p_id null) or changes a weekly lecture and writes its lectures
-- from its start (or today) to its end (empty: the end of the academic
-- year). On a change, lectures still to come that were not changed on
-- their own are written again; past and custom ones stay. Clashes are
-- refused (exclusion constraints, SQLSTATE 23P01). Returns the id.
create or replace function public.save_series(
  p_id uuid,
  p_batch uuid,
  p_subject uuid,
  p_teacher uuid,
  p_room uuid,
  p_weekday smallint,
  p_starts_at time,
  p_ends_at time,
  p_meet_link text,
  p_starts_on date,
  p_ends_on date default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid := p_id;
  v_old public.lecture_series;
  v_year_end date;
begin
  perform public.timetable_branch(p_batch);
  select y.ends_on into v_year_end
  from public.batches b join public.academic_years y on y.id = b.academic_year_id
  where b.id = p_batch;

  if v_id is null then
    insert into public.lecture_series (
      batch_id, subject_id, teacher_id, room_id, weekday, starts_at, ends_at,
      meet_link, starts_on, ends_on, created_by
    ) values (
      p_batch, p_subject, p_teacher, p_room, p_weekday, p_starts_at, p_ends_at,
      nullif(btrim(p_meet_link), ''), p_starts_on, coalesce(p_ends_on, v_year_end),
      public.current_user_id()
    )
    returning id into v_id;
  else
    select * into v_old from public.lecture_series s where s.id = v_id for update;
    if not found or v_old.batch_id <> p_batch then
      raise exception 'Weekly lecture not found' using errcode = 'no_data_found';
    end if;
    update public.lecture_series set
      subject_id = p_subject,
      teacher_id = p_teacher,
      room_id = p_room,
      weekday = p_weekday,
      starts_at = p_starts_at,
      ends_at = p_ends_at,
      meet_link = nullif(btrim(p_meet_link), ''),
      starts_on = p_starts_on,
      ends_on = coalesce(p_ends_on, v_year_end)
    where id = v_id;
    delete from public.lectures l
    where l.series_id = v_id and not l.is_custom and l.starts_at > now();
  end if;

  insert into public.lectures (
    series_id, series_date, batch_id, subject_id, teacher_id, room_id,
    starts_at, ends_at, meet_link
  )
  select s.id, sl.series_date, s.batch_id, s.subject_id, s.teacher_id, s.room_id,
         sl.starts_at, sl.ends_at, s.meet_link
  from public.lecture_series s
  cross join lateral public.series_slots(
    s.weekday, s.starts_at, s.ends_at, greatest(s.starts_on, public.today_ist()), s.ends_on
  ) sl
  where s.id = v_id
  on conflict (series_id, series_date) do nothing;

  return v_id;
end;
$$;

revoke execute on function public.save_series(uuid, uuid, uuid, uuid, uuid, smallint, time, time, text, date, date) from public, anon;
grant execute on function public.save_series(uuid, uuid, uuid, uuid, uuid, smallint, time, time, text, date, date) to authenticated;

-- Stops a weekly lecture after p_last_day (empty: now). Lectures still to
-- come after that, not changed on their own, are removed. A weekly
-- lecture left with no lectures at all is removed too.
create or replace function public.end_series(p_id uuid, p_last_day date default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_series public.lecture_series;
begin
  select * into v_series from public.lecture_series s where s.id = p_id for update;
  if not found then
    raise exception 'Weekly lecture not found' using errcode = 'no_data_found';
  end if;
  perform public.timetable_branch(v_series.batch_id);

  delete from public.lectures l
  where l.series_id = p_id
    and not l.is_custom
    and l.starts_at > now()
    and (p_last_day is null or l.series_date > p_last_day);

  if not exists (select 1 from public.lectures l where l.series_id = p_id) then
    delete from public.lecture_series where id = p_id;
  else
    update public.lecture_series set ends_on = greatest(
      starts_on, least(ends_on, coalesce(p_last_day, public.today_ist()))
    )
    where id = p_id;
  end if;
end;
$$;

revoke execute on function public.end_series(uuid, date) from public, anon;
grant execute on function public.end_series(uuid, date) to authenticated;

-- Adds a one-off lecture (p_id null) or changes one lecture that has not
-- ended (it then stays as it is when its weekly lecture changes).
-- Returns the id.
create or replace function public.save_lecture(
  p_id uuid,
  p_batch uuid,
  p_subject uuid,
  p_teacher uuid,
  p_room uuid,
  p_starts_at timestamptz,
  p_ends_at timestamptz,
  p_meet_link text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid := p_id;
  v_old public.lectures;
begin
  perform public.timetable_branch(p_batch);

  if v_id is null then
    insert into public.lectures (
      batch_id, subject_id, teacher_id, room_id, starts_at, ends_at, meet_link
    ) values (
      p_batch, p_subject, p_teacher, p_room, p_starts_at, p_ends_at,
      nullif(btrim(p_meet_link), '')
    )
    returning id into v_id;
    return v_id;
  end if;

  select * into v_old from public.lectures l where l.id = v_id for update;
  if not found or v_old.batch_id <> p_batch then
    raise exception 'Lecture not found' using errcode = 'no_data_found';
  end if;
  if v_old.ends_at <= now() then
    raise exception 'A lecture that has ended cannot change'
      using errcode = 'check_violation', hint = 'lecture_past';
  end if;

  update public.lectures set
    subject_id = p_subject,
    teacher_id = p_teacher,
    room_id = p_room,
    starts_at = p_starts_at,
    ends_at = p_ends_at,
    meet_link = nullif(btrim(p_meet_link), ''),
    is_custom = is_custom or series_id is not null
  where id = v_id;
  return v_id;
end;
$$;

revoke execute on function public.save_lecture(uuid, uuid, uuid, uuid, uuid, timestamptz, timestamptz, text) from public, anon;
grant execute on function public.save_lecture(uuid, uuid, uuid, uuid, uuid, timestamptz, timestamptz, text) to authenticated;

-- ---------------------------------------------------------------------
-- 8. Reading the timetable
-- ---------------------------------------------------------------------

-- Lectures from p_from to p_to (IST dates, at most 62 days) that the
-- caller may see, optionally of one batch, teacher or room, with names
-- and whether the batch has a holiday that day.
create or replace function public.timetable(
  p_from date,
  p_to date,
  p_batch uuid default null,
  p_teacher uuid default null,
  p_room uuid default null
)
returns table (
  id uuid,
  series_id uuid,
  batch_id uuid,
  batch_name text,
  subject_id uuid,
  subject_name text,
  teacher_id uuid,
  teacher_name text,
  room_id uuid,
  room_name text,
  starts_at timestamptz,
  ends_at timestamptz,
  meet_link text,
  status text,
  cancel_reason text,
  is_custom boolean,
  on_holiday boolean,
  holiday_reason text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 62 then
    raise exception 'Choose at most 62 days'
      using errcode = 'check_violation', hint = 'range_too_long';
  end if;

  return query
  select l.id, l.series_id, l.batch_id, b.name, l.subject_id, s.name,
         l.teacher_id, p.full_name, l.room_id, r.name,
         l.starts_at, l.ends_at, l.meet_link, l.status, l.cancel_reason, l.is_custom,
         h.reason is not null, h.reason
  from public.lectures l
  join public.batches b on b.id = l.batch_id
  join public.subjects s on s.id = l.subject_id
  join public.profiles p on p.id = l.teacher_id
  left join public.rooms r on r.id = l.room_id
  left join lateral (
    select bh.reason from public.batch_holidays bh
    where bh.batch_id = l.batch_id
      and (l.starts_at at time zone 'Asia/Kolkata')::date between bh.starts_on and bh.ends_on
    limit 1
  ) h on true
  where l.starts_at >= (p_from::timestamp at time zone 'Asia/Kolkata')
    and l.starts_at < ((p_to + 1)::timestamp at time zone 'Asia/Kolkata')
    and (p_batch is null or l.batch_id = p_batch)
    and (p_teacher is null or l.teacher_id = p_teacher)
    and (p_room is null or l.room_id = p_room)
    and public.can_see_lecture(l.branch_id, l.batch_id, l.subject_id, l.teacher_id)
  order by l.starts_at, b.name;
end;
$$;

revoke execute on function public.timetable(date, date, uuid, uuid, uuid) from public, anon;
grant execute on function public.timetable(date, date, uuid, uuid, uuid) to authenticated;
