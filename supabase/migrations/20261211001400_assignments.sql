-- Unit 21a: assignments and submissions. See context/specs/21-assignments.md.
--   * An assignment belongs to a batch and subject: title, optional
--     instructions, due date and time, marks out of N (1-1000) and an
--     optional worksheet file (area 'content'). Posted by the same people
--     as content (can_post_content); read by the same people
--     (can_see_lecture). Students of the batch get an inbox item and push.
--   * A student submits 1-5 files (area 'submission', their own uploads)
--     and an optional note. They may replace it until it is graded; after
--     the due time it is still accepted and marked late.
--   * Teachers who may post there (and Academics Admins) grade: marks and
--     an optional reply. The student gets an inbox item and push. A grade
--     may be changed.
--   * Written only by save_assignment, delete_assignment,
--     submit_assignment and grade_submission. Past years are read-only.

-- ---------------------------------------------------------------------
-- 1. Files learn area 'submission' (students upload answers)
-- ---------------------------------------------------------------------

alter table public.files drop constraint files_area_check;
alter table public.files add constraint files_area_check
  check (area in ('logo', 'org_logo', 'receipt', 'content', 'submission'));

create or replace function public.can_upload_file(p_area text, p_branch uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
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
    else false
  end;
$$;

-- ---------------------------------------------------------------------
-- 2. Tables
-- ---------------------------------------------------------------------

create table public.assignments (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references public.batches (id) on delete restrict,
  subject_id uuid not null references public.subjects (id) on delete restrict,
  -- Copied from the batch.
  branch_id uuid not null references public.branches (id) on delete restrict,
  academic_year_id uuid not null references public.academic_years (id) on delete restrict,
  title text not null check (length(btrim(title)) between 1 and 120),
  instructions text check (instructions is null or length(btrim(instructions)) between 1 and 4000),
  due_at timestamptz not null,
  max_marks integer not null check (max_marks between 1 and 1000),
  -- An optional worksheet (area 'content').
  file_id uuid unique references public.files (id) on delete restrict,
  created_by uuid not null references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

comment on table public.assignments is
  'Homework for a batch and subject. Written only by save_assignment() and delete_assignment().';

create table public.submissions (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references public.assignments (id) on delete restrict,
  student_id uuid not null references public.students (id) on delete restrict,
  -- Copied from the assignment.
  batch_id uuid not null references public.batches (id) on delete restrict,
  branch_id uuid not null references public.branches (id) on delete restrict,
  academic_year_id uuid not null references public.academic_years (id) on delete restrict,
  note text check (note is null or length(btrim(note)) between 1 and 500),
  submitted_at timestamptz not null default now(),
  marks numeric(6, 1) check (marks is null or marks >= 0),
  reply text check (reply is null or length(btrim(reply)) between 1 and 1000),
  graded_by uuid references public.profiles (id) on delete set null,
  graded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint submissions_one_per_student unique (assignment_id, student_id),
  constraint submissions_graded_check check ((marks is null) = (graded_at is null))
);

comment on table public.submissions is
  'A student''s answer to an assignment, and its grade. Written only by submit_assignment() and grade_submission().';

create table public.submission_files (
  submission_id uuid not null references public.submissions (id) on delete cascade,
  file_id uuid not null unique references public.files (id) on delete restrict,
  position smallint not null check (position between 1 and 5),
  primary key (submission_id, position)
);

comment on table public.submission_files is
  'The files of a submission, in order (1-5).';

create index assignments_batch_subject_idx on public.assignments (batch_id, subject_id, due_at desc);
create index assignments_subject_id_idx on public.assignments (subject_id);
create index assignments_branch_year_idx on public.assignments (branch_id, academic_year_id);
create index assignments_academic_year_id_idx on public.assignments (academic_year_id);
create index assignments_created_by_idx on public.assignments (created_by);
create index submissions_student_id_idx on public.submissions (student_id);
create index submissions_batch_id_idx on public.submissions (batch_id);
create index submissions_branch_year_idx on public.submissions (branch_id, academic_year_id);
create index submissions_academic_year_id_idx on public.submissions (academic_year_id);
create index submissions_graded_by_idx on public.submissions (graded_by);

create trigger assignments_set_updated_at before update on public.assignments
  for each row execute function public.set_updated_at();
create trigger assignments_10_scope before insert or update on public.assignments
  for each row execute function public.set_batch_scope();
create trigger assignments_30_past_year before insert or update or delete on public.assignments
  for each row execute function public.guard_past_year();
create trigger assignments_audit after insert or update or delete on public.assignments
  for each row execute function public.audit_row();

create trigger submissions_set_updated_at before update on public.submissions
  for each row execute function public.set_updated_at();
create trigger submissions_10_scope before insert or update on public.submissions
  for each row execute function public.set_batch_scope();
create trigger submissions_30_past_year before insert or update or delete on public.submissions
  for each row execute function public.guard_past_year();
create trigger submissions_audit after insert or update or delete on public.submissions
  for each row execute function public.audit_row();

alter table public.assignments enable row level security;
alter table public.submissions enable row level security;
alter table public.submission_files enable row level security;
revoke all on table public.assignments, public.submissions, public.submission_files from anon, authenticated;
grant select on table public.assignments, public.submissions, public.submission_files to authenticated;
grant select, insert, update, delete on table public.assignments, public.submissions, public.submission_files
  to service_role;

-- Same readers as the lecture.
create policy assignments_select on public.assignments
  for select to authenticated
  using (deleted_at is null
         and public.can_see_lecture(branch_id, batch_id, subject_id, created_by));

-- Who may read a submission: its student; staff who can read the
-- assignment (not other students).
create or replace function public.can_see_submission(p_student uuid, p_assignment uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.assignments a
    where a.id = p_assignment and a.deleted_at is null
      and (
        (public.my_role() = 'student' and p_student = public.current_user_id()
         and a.batch_id = any (public.my_batches()))
        or (public.my_role() in ('teacher', 'admin', 'super_admin')
            and public.can_see_lecture(a.branch_id, a.batch_id, a.subject_id, a.created_by))
      )
  );
$$;

revoke execute on function public.can_see_submission(uuid, uuid) from public, anon;
grant execute on function public.can_see_submission(uuid, uuid) to authenticated;

create policy submissions_select on public.submissions
  for select to authenticated
  using (public.can_see_submission(student_id, assignment_id));

create policy submission_files_select on public.submission_files
  for select to authenticated
  using (exists (
    select 1 from public.submissions s
    where s.id = submission_id and public.can_see_submission(s.student_id, s.assignment_id)
  ));

-- ---------------------------------------------------------------------
-- 3. Files: worksheets like content, answers like their submission
-- ---------------------------------------------------------------------

create or replace function public.can_view_content_file(p_file uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
      select 1 from public.notes n
      where n.file_id = p_file and n.deleted_at is null
        and public.can_see_lecture(n.branch_id, n.batch_id, n.subject_id, n.created_by)
    )
    or exists (
      select 1 from public.class_notes c
      where c.file_id = p_file and c.deleted_at is null
        and public.can_see_lecture(c.branch_id, c.batch_id, c.subject_id, c.created_by)
    )
    or exists (
      select 1 from public.assignments a
      where a.file_id = p_file and a.deleted_at is null
        and public.can_see_lecture(a.branch_id, a.batch_id, a.subject_id, a.created_by)
    );
$$;

create or replace function public.can_view_submission_file(p_file uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.submission_files sf
    join public.submissions s on s.id = sf.submission_id
    where sf.file_id = p_file and public.can_see_submission(s.student_id, s.assignment_id)
  );
$$;

revoke execute on function public.can_view_submission_file(uuid) from public, anon;
grant execute on function public.can_view_submission_file(uuid) to authenticated;

-- The whole policy (latest: 20261211001200_content_files_fix) plus answers.
drop policy files_select on public.files;
create policy files_select on public.files
  for select to authenticated
  using (
    deleted_at is null
    and (
      (status = 'ready' and public.can_view_file(area, branch_id))
      or (status = 'ready' and area = 'receipt' and public.my_role() = 'student' and exists (
        select 1 from public.receipts r
        where r.file_id = files.id and r.student_id = public.current_user_id()
      ))
      or (status = 'ready' and area = 'content'
          and (created_by = public.current_user_id() or public.can_view_content_file(id)))
      or (status = 'ready' and area = 'submission'
          and (created_by = public.current_user_id() or public.can_view_submission_file(id)))
      or (status = 'pending' and created_by = public.current_user_id())
    )
  );

-- A content file may now also be an assignment's worksheet.
create or replace function public.check_content_file(p_file uuid, p_branch uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.files f
    where f.id = p_file and f.area = 'content' and f.status = 'ready'
      and f.deleted_at is null and f.branch_id = p_branch
      and f.created_by = public.current_user_id()
  ) then
    raise exception 'file not found' using errcode = '23514', hint = 'file';
  end if;
  if exists (select 1 from public.notes n where n.file_id = p_file)
     or exists (select 1 from public.class_notes c where c.file_id = p_file)
     or exists (select 1 from public.assignments a where a.file_id = p_file) then
    raise exception 'file already used' using errcode = '23514', hint = 'file';
  end if;
end;
$$;

-- ---------------------------------------------------------------------
-- 4. Teachers: post, change, delete, grade
-- ---------------------------------------------------------------------

-- Adds an assignment (p_id null) or changes one. A new assignment tells
-- the batch's students. p_file is the worksheet (optional); a replaced or
-- removed worksheet is soft-deleted. The due time may be in the past only
-- when changing (to correct a typo after the fact).
create or replace function public.save_assignment(
  p_id uuid,
  p_batch uuid,
  p_subject uuid,
  p_title text,
  p_instructions text,
  p_due_at timestamptz,
  p_max_marks integer,
  p_file uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.assignments;
  v_branch uuid;
  v_title text := btrim(coalesce(p_title, ''));
  v_text text := nullif(btrim(coalesce(p_instructions, '')), '');
  v_subject text;
begin
  if public.current_user_id() is null then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if length(v_title) not between 1 and 120 or length(coalesce(v_text, '')) > 4000 then
    raise exception 'bad title or instructions' using errcode = '23514', hint = 'text';
  end if;
  if p_max_marks is null or p_max_marks not between 1 and 1000 then
    raise exception 'bad marks' using errcode = '23514', hint = 'marks';
  end if;
  if p_due_at is null or p_due_at > now() + interval '1 year' then
    raise exception 'bad due date' using errcode = '23514', hint = 'due';
  end if;

  if p_id is null then
    if p_due_at < now() then
      raise exception 'due date passed' using errcode = '23514', hint = 'due';
    end if;
    v_branch := public.content_target(p_batch, p_subject);
    if p_file is not null then
      perform public.check_content_file(p_file, v_branch);
    end if;
    insert into public.assignments (batch_id, subject_id, title, instructions, due_at, max_marks,
                                    file_id, created_by)
    values (p_batch, p_subject, v_title, v_text, p_due_at, p_max_marks, p_file,
            public.current_user_id())
    returning * into v_row;

    select s.name into v_subject from public.subjects s where s.id = p_subject;
    perform public.notify(e.student_id, 'assignment_new',
      left('New assignment: ' || v_title, 120),
      v_subject || ' · due ' || public.ist_moment(p_due_at),
      jsonb_build_object('screen', '/student/classroom/assignment/' || v_row.id),
      v_row.branch_id, false)
    from public.enrolments e
    where e.batch_id = p_batch and e.status = 'active';
    return v_row.id;
  end if;

  select * into v_row from public.assignments a where a.id = p_id and a.deleted_at is null for update;
  if not found
     or not public.can_edit_content(v_row.branch_id, v_row.batch_id, v_row.subject_id, v_row.created_by) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if exists (select 1 from public.submissions s where s.assignment_id = p_id and s.marks is not null)
     and p_max_marks < (select max(s.marks) from public.submissions s where s.assignment_id = p_id) then
    raise exception 'marks below a grade' using errcode = '23514', hint = 'marks';
  end if;
  if p_file is not null and p_file is distinct from v_row.file_id then
    perform public.check_content_file(p_file, v_row.branch_id);
  end if;
  if v_row.file_id is not null and p_file is distinct from v_row.file_id then
    update public.files set deleted_at = now() where id = v_row.file_id;
  end if;
  update public.assignments
  set title = v_title, instructions = v_text, due_at = p_due_at, max_marks = p_max_marks,
      file_id = p_file
  where id = p_id;
  return p_id;
end;
$$;

-- Soft-deletes an assignment (and its worksheet). Its submissions stay
-- for the record but are hidden with it.
create or replace function public.delete_assignment(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.assignments;
begin
  select * into v_row from public.assignments a where a.id = p_id and a.deleted_at is null for update;
  if not found
     or not public.can_edit_content(v_row.branch_id, v_row.batch_id, v_row.subject_id, v_row.created_by) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  update public.assignments set deleted_at = now() where id = p_id;
  if v_row.file_id is not null then
    update public.files set deleted_at = now() where id = v_row.file_id;
  end if;
end;
$$;

-- Grades a submission (or changes the grade): marks from 0 to the
-- assignment's maximum (halves allowed), optional reply. Tells the
-- student.
create or replace function public.grade_submission(p_submission uuid, p_marks numeric, p_reply text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sub public.submissions;
  v_asg public.assignments;
  v_reply text := nullif(btrim(coalesce(p_reply, '')), '');
begin
  select * into v_sub from public.submissions s where s.id = p_submission for update;
  if found then
    select * into v_asg from public.assignments a
    where a.id = v_sub.assignment_id and a.deleted_at is null;
  end if;
  if v_asg.id is null
     or not public.can_post_content(v_asg.branch_id, v_asg.batch_id, v_asg.subject_id) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_marks is null or p_marks < 0 or p_marks > v_asg.max_marks or p_marks * 2 <> trunc(p_marks * 2) then
    raise exception 'bad marks' using errcode = '23514', hint = 'marks';
  end if;
  if length(coalesce(v_reply, '')) > 1000 then
    raise exception 'reply too long' using errcode = '23514', hint = 'text';
  end if;

  update public.submissions
  set marks = p_marks, reply = v_reply, graded_by = public.current_user_id(), graded_at = now()
  where id = p_submission;

  perform public.notify(v_sub.student_id, 'assignment_graded',
    left('Marks for ' || v_asg.title, 120),
    case when p_marks = trunc(p_marks) then trunc(p_marks)::text else to_char(p_marks, 'FM9990.0') end
      || ' / ' || v_asg.max_marks
      || coalesce(' · ' || left(v_reply, 200), ''),
    jsonb_build_object('screen', '/student/classroom/assignment/' || v_asg.id),
    v_asg.branch_id, false);
end;
$$;

-- ---------------------------------------------------------------------
-- 5. Students: submit
-- ---------------------------------------------------------------------

-- Submits (or replaces) the caller's answer: 1-5 of their own ready
-- 'submission' uploads, in order, and an optional note. Not once graded.
create or replace function public.submit_assignment(p_assignment uuid, p_files uuid[], p_note text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.current_user_id();
  v_asg public.assignments;
  v_sub public.submissions;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_files uuid[] := coalesce(p_files, '{}');
  v_file uuid;
  i integer := 0;
begin
  select * into v_asg from public.assignments a where a.id = p_assignment and a.deleted_at is null;
  if not found or public.my_role() is distinct from 'student'
     or not (v_asg.batch_id = any (public.my_batches())) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if cardinality(v_files) not between 1 and 5
     or (select count(distinct f) from unnest(v_files) f) <> cardinality(v_files) then
    raise exception 'one to five files' using errcode = '23514', hint = 'files';
  end if;
  if length(coalesce(v_note, '')) > 500 then
    raise exception 'note too long' using errcode = '23514', hint = 'text';
  end if;

  select * into v_sub from public.submissions s
  where s.assignment_id = p_assignment and s.student_id = me
  for update;
  if v_sub.marks is not null then
    raise exception 'already graded' using errcode = '23514', hint = 'graded';
  end if;

  -- Each file: the caller's ready answer upload in this branch, not used
  -- by another submission (this one's own files may stay).
  foreach v_file in array v_files loop
    if not exists (
      select 1 from public.files f
      where f.id = v_file and f.area = 'submission' and f.status = 'ready'
        and f.deleted_at is null and f.branch_id = v_asg.branch_id and f.created_by = me
    ) or exists (
      select 1 from public.submission_files sf
      where sf.file_id = v_file and sf.submission_id is distinct from v_sub.id
    ) then
      raise exception 'file not found' using errcode = '23514', hint = 'file';
    end if;
  end loop;

  if v_sub.id is null then
    insert into public.submissions (assignment_id, student_id, batch_id, note)
    values (p_assignment, me, v_asg.batch_id, v_note)
    returning * into v_sub;
  else
    -- Files dropped from the answer are soft-deleted.
    update public.files set deleted_at = now()
    where id in (select sf.file_id from public.submission_files sf where sf.submission_id = v_sub.id)
      and not (id = any (v_files));
    delete from public.submission_files where submission_id = v_sub.id;
    update public.submissions set note = v_note, submitted_at = now() where id = v_sub.id;
  end if;

  foreach v_file in array v_files loop
    i := i + 1;
    insert into public.submission_files (submission_id, file_id, position) values (v_sub.id, v_file, i);
  end loop;
  return v_sub.id;
end;
$$;

-- ---------------------------------------------------------------------
-- 6. Read
-- ---------------------------------------------------------------------

-- The assignments of a batch and subject, latest due first. Staff get
-- counts (students, submitted, graded); a student gets their own status.
create or replace function public.assignment_list(p_batch uuid, p_subject uuid)
returns table (
  id uuid,
  title text,
  instructions text,
  due_at timestamptz,
  max_marks integer,
  file_id uuid,
  file_name text,
  file_mime text,
  file_size integer,
  author_name text,
  created_at timestamptz,
  can_edit boolean,
  students integer,
  submitted integer,
  graded integer,
  my_submitted_at timestamptz,
  my_marks numeric
)
language sql
stable
security definer
set search_path = ''
as $$
  select a.id, a.title, a.instructions, a.due_at, a.max_marks, a.file_id,
         f.original_name, f.mime_type, f.size_bytes, p.full_name, a.created_at,
         public.can_edit_content(a.branch_id, a.batch_id, a.subject_id, a.created_by),
         case when public.my_role() <> 'student' then
           (select count(*)::int from public.enrolments e
            where e.batch_id = a.batch_id and e.status = 'active') end,
         case when public.my_role() <> 'student' then
           (select count(*)::int from public.submissions s where s.assignment_id = a.id) end,
         case when public.my_role() <> 'student' then
           (select count(*)::int from public.submissions s
            where s.assignment_id = a.id and s.marks is not null) end,
         (select s.submitted_at from public.submissions s
          where s.assignment_id = a.id and s.student_id = public.current_user_id()),
         (select s.marks from public.submissions s
          where s.assignment_id = a.id and s.student_id = public.current_user_id())
  from public.assignments a
  join public.profiles p on p.id = a.created_by
  left join public.files f on f.id = a.file_id
  where a.batch_id = p_batch and a.subject_id = p_subject and a.deleted_at is null
    and public.can_see_lecture(a.branch_id, a.batch_id, a.subject_id, a.created_by)
  order by a.due_at desc, a.created_at desc;
$$;

-- One assignment with its batch and subject names, for its own page.
create or replace function public.assignment_detail(p_id uuid)
returns table (
  id uuid,
  batch_id uuid,
  batch_name text,
  subject_id uuid,
  subject_name text,
  branch_id uuid,
  title text,
  instructions text,
  due_at timestamptz,
  max_marks integer,
  file_id uuid,
  author_name text,
  created_at timestamptz,
  can_edit boolean,
  can_grade boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select a.id, a.batch_id, b.name, a.subject_id, s.name, a.branch_id, a.title, a.instructions,
         a.due_at, a.max_marks, a.file_id, p.full_name, a.created_at,
         public.can_edit_content(a.branch_id, a.batch_id, a.subject_id, a.created_by),
         public.can_post_content(a.branch_id, a.batch_id, a.subject_id)
  from public.assignments a
  join public.batches b on b.id = a.batch_id
  join public.subjects s on s.id = a.subject_id
  join public.profiles p on p.id = a.created_by
  where a.id = p_id and a.deleted_at is null
    and public.can_see_lecture(a.branch_id, a.batch_id, a.subject_id, a.created_by);
$$;

-- Staff: every student of the batch with their submission (or none),
-- waiting first, then graded; files as a JSON array in order.
create or replace function public.grading_queue(p_assignment uuid)
returns table (
  student_id uuid,
  full_name text,
  admission_no text,
  submission_id uuid,
  submitted_at timestamptz,
  late boolean,
  note text,
  marks numeric,
  reply text,
  graded_at timestamptz,
  files jsonb
)
language sql
stable
security definer
set search_path = ''
as $$
  with asg as (
    select a.* from public.assignments a
    where a.id = p_assignment and a.deleted_at is null
      and public.my_role() in ('teacher', 'admin', 'super_admin')
      and public.can_see_lecture(a.branch_id, a.batch_id, a.subject_id, a.created_by)
  ),
  people as (
    -- Students of the batch now, and anyone who submitted (moved since).
    select e.student_id from public.enrolments e, asg
    where e.batch_id = asg.batch_id and e.status = 'active'
    union
    select s.student_id from public.submissions s, asg where s.assignment_id = asg.id
  )
  select pe.student_id, pr.full_name, st.admission_no, s.id, s.submitted_at,
         s.submitted_at > asg.due_at, s.note, s.marks, s.reply, s.graded_at,
         coalesce((
           select jsonb_agg(jsonb_build_object('id', f.id, 'name', f.original_name,
                                               'mime', f.mime_type, 'size', f.size_bytes)
                            order by sf.position)
           from public.submission_files sf join public.files f on f.id = sf.file_id
           where sf.submission_id = s.id), '[]'::jsonb)
  from people pe
  cross join asg
  join public.profiles pr on pr.id = pe.student_id
  join public.students st on st.id = pe.student_id
  left join public.submissions s on s.assignment_id = asg.id and s.student_id = pe.student_id
  order by (s.id is not null and s.marks is null) desc, (s.id is null), pr.full_name;
$$;

-- A student's own submission of an assignment, with files in order.
create or replace function public.my_submission(p_assignment uuid)
returns table (
  submission_id uuid,
  submitted_at timestamptz,
  late boolean,
  note text,
  marks numeric,
  reply text,
  graded_at timestamptz,
  files jsonb
)
language sql
stable
security definer
set search_path = ''
as $$
  select s.id, s.submitted_at, s.submitted_at > a.due_at, s.note, s.marks, s.reply, s.graded_at,
         coalesce((
           select jsonb_agg(jsonb_build_object('id', f.id, 'name', f.original_name,
                                               'mime', f.mime_type, 'size', f.size_bytes)
                            order by sf.position)
           from public.submission_files sf join public.files f on f.id = sf.file_id
           where sf.submission_id = s.id), '[]'::jsonb)
  from public.submissions s
  join public.assignments a on a.id = s.assignment_id and a.deleted_at is null
  where s.assignment_id = p_assignment and s.student_id = public.current_user_id();
$$;

-- content_subjects also counts assignments (the subject page has a tab).
drop function public.content_subjects(uuid, uuid);
create function public.content_subjects(p_branch uuid default null, p_year uuid default null)
returns table (
  branch_id uuid,
  batch_id uuid,
  batch_name text,
  subject_id uuid,
  subject_name text,
  notes integer,
  recordings integer,
  class_notes integer,
  assignments integer,
  last_posted_at timestamptz,
  can_post boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  with pairs as (
    select bs.batch_id, bs.subject_id, bs.branch_id
    from public.batch_subjects bs
    where (public.my_role() = 'student' and bs.batch_id = any (public.my_batches()))
       or (public.my_role() in ('admin', 'super_admin')
           and bs.branch_id = p_branch
           and (public.my_role() = 'super_admin' or p_branch = any (public.my_branches()))
           and bs.academic_year_id = coalesce(
             p_year, (select y.id from public.academic_years y where y.is_current)))
    union
    select a.batch_id, a.subject_id, a.branch_id
    from public.teacher_assignments a
    where public.my_role() = 'teacher'
      and a.teacher_id = public.current_user_id()
      and coalesce(a.ends_on, 'infinity'::date) >= public.today_ist()
  )
  select p.branch_id, p.batch_id, b.name, p.subject_id, s.name,
    (select count(*)::int from public.notes n
     where n.batch_id = p.batch_id and n.subject_id = p.subject_id and n.deleted_at is null),
    (select count(*)::int from public.recordings r
     where r.batch_id = p.batch_id and r.subject_id = p.subject_id and r.deleted_at is null),
    (select count(*)::int from public.class_notes c
     where c.batch_id = p.batch_id and c.subject_id = p.subject_id and c.deleted_at is null),
    (select count(*)::int from public.assignments x
     where x.batch_id = p.batch_id and x.subject_id = p.subject_id and x.deleted_at is null),
    (select max(t.at) from (
       select max(n.created_at) as at from public.notes n
       where n.batch_id = p.batch_id and n.subject_id = p.subject_id and n.deleted_at is null
       union all
       select max(r.created_at) from public.recordings r
       where r.batch_id = p.batch_id and r.subject_id = p.subject_id and r.deleted_at is null
       union all
       select max(c.created_at) from public.class_notes c
       where c.batch_id = p.batch_id and c.subject_id = p.subject_id and c.deleted_at is null
       union all
       select max(x.created_at) from public.assignments x
       where x.batch_id = p.batch_id and x.subject_id = p.subject_id and x.deleted_at is null
     ) t),
    public.can_post_content(p.branch_id, p.batch_id, p.subject_id)
  from pairs p
  join public.batches b on b.id = p.batch_id
  join public.subjects s on s.id = p.subject_id
  order by b.name, s.name;
$$;

-- Teacher: submissions waiting for a grade across their assignments
-- (for Today's "To grade"). Admins: none.
create or replace function public.to_grade()
returns table (
  assignment_id uuid,
  title text,
  batch_name text,
  subject_name text,
  waiting integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select a.id, a.title, b.name, s.name, count(*)::int
  from public.assignments a
  join public.submissions x on x.assignment_id = a.id and x.marks is null
  join public.batches b on b.id = a.batch_id
  join public.subjects s on s.id = a.subject_id
  where a.deleted_at is null
    and public.my_role() = 'teacher'
    and public.can_post_content(a.branch_id, a.batch_id, a.subject_id)
  group by a.id, a.title, b.name, s.name, a.due_at
  order by a.due_at;
$$;

revoke execute on function public.save_assignment(uuid, uuid, uuid, text, text, timestamptz, integer, uuid) from public, anon;
revoke execute on function public.delete_assignment(uuid) from public, anon;
revoke execute on function public.grade_submission(uuid, numeric, text) from public, anon;
revoke execute on function public.submit_assignment(uuid, uuid[], text) from public, anon;
revoke execute on function public.assignment_list(uuid, uuid) from public, anon;
revoke execute on function public.assignment_detail(uuid) from public, anon;
revoke execute on function public.grading_queue(uuid) from public, anon;
revoke execute on function public.my_submission(uuid) from public, anon;
revoke execute on function public.content_subjects(uuid, uuid) from public, anon;
revoke execute on function public.to_grade() from public, anon;
grant execute on function public.save_assignment(uuid, uuid, uuid, text, text, timestamptz, integer, uuid) to authenticated;
grant execute on function public.delete_assignment(uuid) to authenticated;
grant execute on function public.grade_submission(uuid, numeric, text) to authenticated;
grant execute on function public.submit_assignment(uuid, uuid[], text) to authenticated;
grant execute on function public.assignment_list(uuid, uuid) to authenticated;
grant execute on function public.assignment_detail(uuid) to authenticated;
grant execute on function public.grading_queue(uuid) to authenticated;
grant execute on function public.my_submission(uuid) to authenticated;
grant execute on function public.content_subjects(uuid, uuid) to authenticated;
grant execute on function public.to_grade() to authenticated;
