-- Unit 31a: exams and marks. See context/specs/31-exams-marks.md.
--   * An exam belongs to a batch: name, start and end dates, 1-20
--     subjects of the batch with maximum and pass marks and an optional
--     date. Academics Admins (and the SuperAdmin) manage exams.
--   * Marks per student and subject: 0 to the maximum in halves, or
--     absent. Entered by Academics Admins and the subject's assigned
--     teachers.
--   * Students see their own marks once results are published (which
--     tells them). Marks only, no grades.
--   * Written only by the functions below. Past years are read-only.

-- ---------------------------------------------------------------------
-- 1. Tables
-- ---------------------------------------------------------------------

create table public.exams (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references public.batches (id) on delete restrict,
  -- Copied from the batch.
  branch_id uuid not null references public.branches (id) on delete restrict,
  academic_year_id uuid not null references public.academic_years (id) on delete restrict,
  name text not null check (length(btrim(name)) between 1 and 80),
  starts_on date not null,
  ends_on date not null,
  results_published_at timestamptz,
  results_published_by uuid references public.profiles (id) on delete set null,
  created_by uuid not null references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint exams_dates_check check (ends_on >= starts_on and ends_on - starts_on <= 60)
);

comment on table public.exams is
  'An exam of a batch. Written only by save_exam(), delete_exam() and publish_exam_results().';

create table public.exam_subjects (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.exams (id) on delete cascade,
  subject_id uuid not null references public.subjects (id) on delete restrict,
  max_marks integer not null check (max_marks between 1 and 1000),
  pass_marks integer not null check (pass_marks >= 0),
  exam_date date,
  position smallint not null check (position between 1 and 20),
  constraint exam_subjects_one_per_subject unique (exam_id, subject_id),
  constraint exam_subjects_pass_check check (pass_marks <= max_marks)
);

comment on table public.exam_subjects is
  'The subjects of an exam with their maximum and pass marks. Written only by save_exam().';

create table public.exam_marks (
  exam_subject_id uuid not null references public.exam_subjects (id) on delete restrict,
  student_id uuid not null references public.students (id) on delete restrict,
  -- Copied from the exam (for scope and the past-year guard).
  batch_id uuid not null references public.batches (id) on delete restrict,
  branch_id uuid not null references public.branches (id) on delete restrict,
  academic_year_id uuid not null references public.academic_years (id) on delete restrict,
  marks numeric(6, 1) check (marks is null or (marks >= 0 and marks * 2 = trunc(marks * 2))),
  absent boolean not null default false,
  entered_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (exam_subject_id, student_id),
  constraint exam_marks_value_check check (absent = (marks is null))
);

comment on table public.exam_marks is
  'One student''s marks (or absent) in one subject of an exam. Written only by save_exam_marks().';

create index exams_batch_idx on public.exams (batch_id, starts_on desc);
create index exams_branch_year_idx on public.exams (branch_id, academic_year_id);
create index exams_academic_year_id_idx on public.exams (academic_year_id);
create index exams_created_by_idx on public.exams (created_by);
create index exams_results_published_by_idx on public.exams (results_published_by);
create index exam_subjects_subject_id_idx on public.exam_subjects (subject_id);
create index exam_marks_student_id_idx on public.exam_marks (student_id);
create index exam_marks_batch_id_idx on public.exam_marks (batch_id);
create index exam_marks_branch_year_idx on public.exam_marks (branch_id, academic_year_id);
create index exam_marks_academic_year_id_idx on public.exam_marks (academic_year_id);
create index exam_marks_entered_by_idx on public.exam_marks (entered_by);

create trigger exams_set_updated_at before update on public.exams
  for each row execute function public.set_updated_at();
create trigger exams_10_scope before insert or update on public.exams
  for each row execute function public.set_batch_scope();
create trigger exams_30_past_year before insert or update or delete on public.exams
  for each row execute function public.guard_past_year();
create trigger exams_audit after insert or update or delete on public.exams
  for each row execute function public.audit_row();

create trigger exam_marks_set_updated_at before update on public.exam_marks
  for each row execute function public.set_updated_at();
create trigger exam_marks_10_scope before insert or update on public.exam_marks
  for each row execute function public.set_batch_scope();
create trigger exam_marks_30_past_year before insert or update or delete on public.exam_marks
  for each row execute function public.guard_past_year();
create trigger exam_marks_audit after insert or update or delete on public.exam_marks
  for each row execute function public.audit_row();

alter table public.exams enable row level security;
alter table public.exam_subjects enable row level security;
alter table public.exam_marks enable row level security;
revoke all on table public.exams, public.exam_subjects, public.exam_marks from anon, authenticated;
grant select on table public.exams, public.exam_subjects, public.exam_marks to authenticated;
grant select, insert, update, delete on table public.exams, public.exam_subjects, public.exam_marks
  to service_role;

-- Who may read an exam: SuperAdmin; Admins of the branch; teachers
-- assigned to the batch (any subject); students of the batch once the
-- results are published.
create or replace function public.can_see_exam(p_exam uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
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
  );
$$;

revoke execute on function public.can_see_exam(uuid) from public, anon;
grant execute on function public.can_see_exam(uuid) to authenticated;

create policy exams_select on public.exams
  for select to authenticated using (public.can_see_exam(id));
create policy exam_subjects_select on public.exam_subjects
  for select to authenticated using (public.can_see_exam(exam_id));
create policy exam_marks_select on public.exam_marks
  for select to authenticated
  using (exists (select 1 from public.exam_subjects s
                 where s.id = exam_subject_id and public.can_see_exam(s.exam_id))
         and (public.my_role() <> 'student' or student_id = public.current_user_id()));

-- ---------------------------------------------------------------------
-- 2. Manage exams (Academics)
-- ---------------------------------------------------------------------

-- Adds an exam (p_id null) or changes one. p_subjects is a JSON array of
-- {subject_id, max_marks, pass_marks, exam_date}; it replaces the
-- subjects (a subject with marks cannot go; its maximum cannot drop below
-- a mark).
create or replace function public.save_exam(
  p_id uuid,
  p_batch uuid,
  p_name text,
  p_starts_on date,
  p_ends_on date,
  p_subjects jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_exam public.exams;
  v_batch public.batches;
  v_year public.academic_years;
  v_name text := btrim(coalesce(p_name, ''));
  v_id uuid;
  s jsonb;
  i integer := 0;
  v_subject uuid;
  v_max integer;
  v_pass integer;
  v_date date;
  v_kept uuid[] := '{}';
begin
  if p_id is null then
    select * into v_batch from public.batches b where b.id = p_batch;
  else
    select * into v_exam from public.exams e where e.id = p_id and e.deleted_at is null for update;
    select * into v_batch from public.batches b where b.id = v_exam.batch_id;
  end if;
  if v_batch.id is null or not public.can_act('academics', v_batch.branch_id) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if length(v_name) not between 1 and 80 then
    raise exception 'bad name' using errcode = '23514', hint = 'text';
  end if;
  select * into v_year from public.academic_years y where y.id = v_batch.academic_year_id;
  if p_starts_on is null or p_ends_on is null or p_ends_on < p_starts_on
     or p_ends_on - p_starts_on > 60
     or p_starts_on < v_year.starts_on or p_ends_on > v_year.ends_on then
    raise exception 'bad dates' using errcode = '23514', hint = 'exam_dates';
  end if;
  if jsonb_typeof(coalesce(p_subjects, 'null'::jsonb)) <> 'array'
     or jsonb_array_length(p_subjects) not between 1 and 20 then
    raise exception 'one to twenty subjects' using errcode = '23514', hint = 'exam_subjects';
  end if;

  if p_id is null then
    insert into public.exams (batch_id, name, starts_on, ends_on, created_by)
    values (p_batch, v_name, p_starts_on, p_ends_on, public.current_user_id())
    returning id into v_id;
  else
    v_id := p_id;
    update public.exams set name = v_name, starts_on = p_starts_on, ends_on = p_ends_on
    where id = p_id;
  end if;

  for s in select value from jsonb_array_elements(p_subjects) loop
    i := i + 1;
    v_subject := case when s ? 'subject_id' then (s ->> 'subject_id')::uuid end;
    v_max := case when jsonb_typeof(s -> 'max_marks') = 'number' then (s ->> 'max_marks')::numeric end;
    v_pass := case when jsonb_typeof(s -> 'pass_marks') = 'number' then (s ->> 'pass_marks')::numeric end;
    v_date := nullif(s ->> 'exam_date', '')::date;
    if v_subject is null or v_subject = any (v_kept)
       or not exists (select 1 from public.batch_subjects bs
                      where bs.batch_id = v_batch.id and bs.subject_id = v_subject)
       or v_max is null or v_max not between 1 and 1000
       or (s ->> 'max_marks')::numeric <> v_max
       or v_pass is null or v_pass < 0 or v_pass > v_max
       or (s ->> 'pass_marks')::numeric <> v_pass
       or (v_date is not null and v_date not between p_starts_on and p_ends_on) then
      raise exception 'bad subject' using errcode = '23514', hint = 'exam_subjects';
    end if;
    if exists (
      select 1 from public.exam_marks m join public.exam_subjects es on es.id = m.exam_subject_id
      where es.exam_id = v_id and es.subject_id = v_subject and m.marks > v_max
    ) then
      raise exception 'maximum below a mark' using errcode = '23514', hint = 'marks';
    end if;
    v_kept := v_kept || v_subject;
    insert into public.exam_subjects (exam_id, subject_id, max_marks, pass_marks, exam_date, position)
    values (v_id, v_subject, v_max, v_pass, v_date, i)
    on conflict (exam_id, subject_id) do update
      set max_marks = excluded.max_marks, pass_marks = excluded.pass_marks,
          exam_date = excluded.exam_date, position = excluded.position;
  end loop;

  if exists (
    select 1 from public.exam_subjects es join public.exam_marks m on m.exam_subject_id = es.id
    where es.exam_id = v_id and not (es.subject_id = any (v_kept))
  ) then
    raise exception 'subject has marks' using errcode = '23514', hint = 'exam_has_marks';
  end if;
  delete from public.exam_subjects es where es.exam_id = v_id and not (es.subject_id = any (v_kept));
  return v_id;
end;
$$;

-- Soft-deletes an exam; its marks stay for the record, hidden with it.
create or replace function public.delete_exam(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_exam public.exams;
begin
  select * into v_exam from public.exams e where e.id = p_id and e.deleted_at is null for update;
  if not found or not public.can_act('academics', v_exam.branch_id) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  update public.exams set deleted_at = now() where id = p_id;
end;
$$;

-- Opens the results to the batch's students and tells them.
create or replace function public.publish_exam_results(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_exam public.exams;
begin
  select * into v_exam from public.exams e where e.id = p_id and e.deleted_at is null for update;
  if not found or not public.can_act('academics', v_exam.branch_id) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if v_exam.results_published_at is not null then
    raise exception 'already published' using errcode = '23514', hint = 'exam_published';
  end if;
  update public.exams
  set results_published_at = now(), results_published_by = public.current_user_id()
  where id = p_id;
  perform public.notify(en.student_id, 'exam_results',
    left('Results: ' || v_exam.name, 120),
    'Your marks for ' || v_exam.name || ' are ready.',
    jsonb_build_object('screen', '/student/me/exams'),
    v_exam.branch_id, false)
  from public.enrolments en
  where en.batch_id = v_exam.batch_id and en.status = 'active';
end;
$$;

-- ---------------------------------------------------------------------
-- 3. Marks
-- ---------------------------------------------------------------------

-- Saves marks for one subject of an exam. p_rows is a JSON array of
-- {student_id, marks, absent}: marks (0 to the maximum, halves), or
-- absent true, or neither (clears the entry). Students must be in the
-- batch now or already have marks.
create or replace function public.save_exam_marks(p_exam_subject uuid, p_rows jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_es public.exam_subjects;
  v_exam public.exams;
  r jsonb;
  v_student uuid;
  v_marks numeric;
  v_absent boolean;
  v_count integer := 0;
begin
  select * into v_es from public.exam_subjects es where es.id = p_exam_subject;
  if found then
    select * into v_exam from public.exams e where e.id = v_es.exam_id and e.deleted_at is null;
  end if;
  if v_exam.id is null
     or not public.can_post_content(v_exam.branch_id, v_exam.batch_id, v_es.subject_id) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if jsonb_typeof(coalesce(p_rows, 'null'::jsonb)) <> 'array' then
    raise exception 'bad rows' using errcode = '23514', hint = 'marks';
  end if;

  for r in select value from jsonb_array_elements(p_rows) loop
    v_student := (r ->> 'student_id')::uuid;
    v_absent := coalesce((r ->> 'absent')::boolean, false);
    v_marks := case when jsonb_typeof(r -> 'marks') = 'number' then (r ->> 'marks')::numeric end;
    if not exists (select 1 from public.enrolments en
                   where en.batch_id = v_exam.batch_id and en.student_id = v_student
                     and en.status = 'active')
       and not exists (select 1 from public.exam_marks m
                       where m.exam_subject_id = p_exam_subject and m.student_id = v_student) then
      raise exception 'student not in batch' using errcode = '23514', hint = 'not_in_batch';
    end if;
    if (v_absent and v_marks is not null)
       or (v_marks is not null and (v_marks < 0 or v_marks > v_es.max_marks
                                    or v_marks * 2 <> trunc(v_marks * 2))) then
      raise exception 'bad marks' using errcode = '23514', hint = 'marks';
    end if;
    if not v_absent and v_marks is null then
      delete from public.exam_marks m
      where m.exam_subject_id = p_exam_subject and m.student_id = v_student;
    else
      insert into public.exam_marks (exam_subject_id, student_id, batch_id, marks, absent, entered_by)
      values (p_exam_subject, v_student, v_exam.batch_id, v_marks, v_absent, public.current_user_id())
      on conflict (exam_subject_id, student_id) do update
        set marks = excluded.marks, absent = excluded.absent, entered_by = excluded.entered_by
        where exam_marks.marks is distinct from excluded.marks
           or exam_marks.absent is distinct from excluded.absent;
    end if;
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

-- ---------------------------------------------------------------------
-- 4. Read
-- ---------------------------------------------------------------------

-- Exams the caller can see in a branch and year (newest first). Staff get
-- progress counts; teachers see the batches they teach (any branch, so
-- p_branch may be null); students see published exams of their batch.
create or replace function public.exam_list(p_branch uuid default null, p_year uuid default null)
returns table (
  id uuid,
  batch_id uuid,
  batch_name text,
  branch_id uuid,
  name text,
  starts_on date,
  ends_on date,
  results_published_at timestamptz,
  subjects integer,
  students integer,
  marks_entered integer,
  marks_expected integer,
  can_manage boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  return query
  select e.id, e.batch_id, b.name, e.branch_id, e.name, e.starts_on, e.ends_on,
         e.results_published_at,
         (select count(*)::int from public.exam_subjects es where es.exam_id = e.id),
         (select count(*)::int from public.enrolments en
          where en.batch_id = e.batch_id and en.status = 'active'),
         case when public.my_role() <> 'student' then
           (select count(*)::int from public.exam_marks m
            join public.exam_subjects es on es.id = m.exam_subject_id where es.exam_id = e.id) end,
         case when public.my_role() <> 'student' then
           (select count(*)::int from public.exam_subjects es where es.exam_id = e.id)
           * (select count(*)::int from public.enrolments en
              where en.batch_id = e.batch_id and en.status = 'active') end,
         public.can_act('academics', e.branch_id)
  from public.exams e
  join public.batches b on b.id = e.batch_id
  where e.deleted_at is null
    and public.can_see_exam(e.id)
    and (p_branch is null or e.branch_id = p_branch)
    and e.academic_year_id = coalesce(
      p_year, (select y.id from public.academic_years y where y.is_current))
  order by e.starts_on desc, b.name;
end;
$$;

-- One exam with its subjects: progress, average, and whether the caller
-- may enter marks there.
create or replace function public.exam_detail(p_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', e.id, 'batch_id', e.batch_id, 'batch_name', b.name, 'branch_id', e.branch_id,
    'name', e.name, 'starts_on', e.starts_on, 'ends_on', e.ends_on,
    'results_published_at', e.results_published_at,
    'can_manage', public.can_act('academics', e.branch_id),
    'students', (select count(*)::int from public.enrolments en
                 where en.batch_id = e.batch_id and en.status = 'active'),
    'subjects', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', es.id, 'subject_id', es.subject_id, 'subject_name', s.name,
        'max_marks', es.max_marks, 'pass_marks', es.pass_marks, 'exam_date', es.exam_date,
        'can_enter', public.can_post_content(e.branch_id, e.batch_id, es.subject_id),
        'entered', (select count(*)::int from public.exam_marks m where m.exam_subject_id = es.id),
        'average', (select round(avg(m.marks), 1) from public.exam_marks m
                    where m.exam_subject_id = es.id and not m.absent))
        order by es.position)
      from public.exam_subjects es join public.subjects s on s.id = es.subject_id
      where es.exam_id = e.id), '[]'::jsonb)
  )
  from public.exams e
  join public.batches b on b.id = e.batch_id
  where e.id = p_id and public.my_role() <> 'student' and public.can_see_exam(e.id);
$$;

-- Staff: every student of the batch (and anyone with marks) with their
-- marks in one subject of an exam, by name.
create or replace function public.exam_marks_sheet(p_exam_subject uuid)
returns table (
  student_id uuid,
  full_name text,
  admission_no text,
  marks numeric,
  absent boolean,
  entered boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  return query
  with es as (
    select x.*, e.batch_id from public.exam_subjects x
    join public.exams e on e.id = x.exam_id
    where x.id = p_exam_subject and public.my_role() <> 'student' and public.can_see_exam(e.id)
  ),
  people as (
    select en.student_id from public.enrolments en, es
    where en.batch_id = es.batch_id and en.status = 'active'
    union
    select m.student_id from public.exam_marks m, es where m.exam_subject_id = es.id
  )
  select pe.student_id, pr.full_name, st.admission_no, m.marks, coalesce(m.absent, false),
         m.student_id is not null
  from people pe
  cross join es
  join public.profiles pr on pr.id = pe.student_id
  join public.students st on st.id = pe.student_id
  left join public.exam_marks m on m.exam_subject_id = es.id and m.student_id = pe.student_id
  order by pr.full_name;
end;
$$;

-- A student's results for a year (default current), oldest exam first:
-- each exam with its subjects, marks, total and percentage. A student
-- reads their own (p_student null) and only published exams; staff who
-- can see the exam read any student of it.
create or replace function public.student_exam_results(p_student uuid default null, p_year uuid default null)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with me as (
    select coalesce(case when public.my_role() = 'student' then public.current_user_id() end,
                    p_student) as sid
  ),
  ex as (
    select e.* from public.exams e, me
    where e.deleted_at is null
      and e.academic_year_id = coalesce(
        p_year, (select y.id from public.academic_years y where y.is_current))
      and public.can_see_exam(e.id)
      and (e.results_published_at is not null or public.my_role() <> 'student')
      and (exists (select 1 from public.enrolments en
                   where en.batch_id = e.batch_id and en.student_id = me.sid)
           or exists (select 1 from public.exam_marks m
                      join public.exam_subjects es on es.id = m.exam_subject_id
                      where es.exam_id = e.id and m.student_id = me.sid))
  )
  select coalesce(jsonb_agg(x.j order by x.starts_on, x.name), '[]'::jsonb)
  from (
    select ex.starts_on, ex.name, jsonb_build_object(
      'exam_id', ex.id, 'name', ex.name, 'starts_on', ex.starts_on, 'ends_on', ex.ends_on,
      'published', ex.results_published_at is not null,
      'subjects', coalesce((
        select jsonb_agg(jsonb_build_object(
          'subject_name', s.name, 'max_marks', es.max_marks, 'pass_marks', es.pass_marks,
          'marks', m.marks, 'absent', coalesce(m.absent, false), 'entered', m.student_id is not null)
          order by es.position)
        from public.exam_subjects es
        join public.subjects s on s.id = es.subject_id
        left join public.exam_marks m on m.exam_subject_id = es.id and m.student_id = me.sid
        where es.exam_id = ex.id), '[]'::jsonb)
    ) as j
    from ex, me
  ) x;
$$;

revoke execute on function public.save_exam(uuid, uuid, text, date, date, jsonb) from public, anon;
revoke execute on function public.delete_exam(uuid) from public, anon;
revoke execute on function public.publish_exam_results(uuid) from public, anon;
revoke execute on function public.save_exam_marks(uuid, jsonb) from public, anon;
revoke execute on function public.exam_list(uuid, uuid) from public, anon;
revoke execute on function public.exam_detail(uuid) from public, anon;
revoke execute on function public.exam_marks_sheet(uuid) from public, anon;
revoke execute on function public.student_exam_results(uuid, uuid) from public, anon;
grant execute on function public.save_exam(uuid, uuid, text, date, date, jsonb) to authenticated;
grant execute on function public.delete_exam(uuid) to authenticated;
grant execute on function public.publish_exam_results(uuid) to authenticated;
grant execute on function public.save_exam_marks(uuid, jsonb) to authenticated;
grant execute on function public.exam_list(uuid, uuid) to authenticated;
grant execute on function public.exam_detail(uuid) to authenticated;
grant execute on function public.exam_marks_sheet(uuid) to authenticated;
grant execute on function public.student_exam_results(uuid, uuid) to authenticated;
