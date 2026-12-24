-- Owner follow-up (2026-12-14) to undo turn in:
-- 1. A file the student removes from an answer that is not turned in is
--    deleted at once (it no longer waits for the next turn in).
-- 2. A draft left after undo turn in is turned in again automatically at
--    the due time, as it stood, so the work is not left empty. It counts
--    as on time (it was turned in on time before), and the student is
--    told. A draft with no files left stays a draft: the student can
--    still turn in late.

-- The caller removes one of their answer files that is not part of a
-- turned-in answer: it leaves the draft and is deleted.
create or replace function public.remove_answer_file(p_assignment uuid, p_file uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.current_user_id();
  v_asg public.assignments;
begin
  select * into v_asg from public.assignments a where a.id = p_assignment and a.deleted_at is null;
  if not found or public.my_role() is distinct from 'student'
     or not (v_asg.batch_id = any (public.my_batches())) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if v_asg.closes_at is not null and now() > v_asg.closes_at then
    raise exception 'closed' using errcode = '23514', hint = 'closed';
  end if;
  if not exists (
    select 1 from public.files f
    where f.id = p_file and f.area = 'submission' and f.created_by = me and f.deleted_at is null
  ) or exists (select 1 from public.submission_files sf where sf.file_id = p_file) then
    raise exception 'file not found' using errcode = '23514', hint = 'file';
  end if;

  update public.submission_drafts d
  set file_ids = array_remove(d.file_ids, p_file), updated_at = now()
  where d.assignment_id = p_assignment and d.student_id = me;
  update public.files set deleted_at = now() where id = p_file;
end;
$$;

revoke execute on function public.remove_answer_file(uuid, uuid) from public, anon;
grant execute on function public.remove_answer_file(uuid, uuid) to authenticated;

-- Turns in, at the due time, every draft whose assignment is due, that
-- still has files and whose student is still in the batch. Returns how
-- many were turned in. One failing draft does not stop the others.
create or replace function public.turn_in_due_drafts()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  d record;
  v_sub uuid;
  v_files uuid[];
  n integer := 0;
begin
  for d in
    select dr.assignment_id, dr.student_id, dr.note, dr.file_ids,
           a.due_at, a.batch_id, a.branch_id, a.title
    from public.submission_drafts dr
    join public.assignments a on a.id = dr.assignment_id and a.deleted_at is null
    where a.due_at <= now()
      and not exists (select 1 from public.submissions s
                      where s.assignment_id = dr.assignment_id and s.student_id = dr.student_id)
      and exists (select 1 from public.enrolments e
                  where e.student_id = dr.student_id and e.batch_id = a.batch_id and e.status = 'active')
      and exists (select 1 from public.files f
                  where f.id = any (dr.file_ids) and f.deleted_at is null and f.status = 'ready'
                    and f.created_by = dr.student_id)
    for update of dr skip locked
  loop
    begin
      select array_agg(x.id order by x.n) into v_files
      from unnest(d.file_ids) with ordinality x(id, n)
      join public.files f on f.id = x.id
      where f.deleted_at is null and f.status = 'ready' and f.created_by = d.student_id
        and not exists (select 1 from public.submission_files sf where sf.file_id = x.id);
      if coalesce(cardinality(v_files), 0) = 0 then
        continue;
      end if;
      insert into public.submissions (assignment_id, student_id, batch_id, note, submitted_at)
      values (d.assignment_id, d.student_id, d.batch_id, d.note, d.due_at)
      returning id into v_sub;
      insert into public.submission_files (submission_id, file_id, position)
      select v_sub, x.id, x.n from unnest(v_files[1:5]) with ordinality x(id, n);
      delete from public.submission_drafts dr
      where dr.assignment_id = d.assignment_id and dr.student_id = d.student_id;
      perform public.notify(d.student_id, 'assignment_turned_in',
        left('Turned in: ' || d.title, 120),
        'Your answer was turned in at the due time, as you left it.',
        jsonb_build_object('screen', '/student/classroom/assignment/' || d.assignment_id),
        d.branch_id, false);
      n := n + 1;
    exception when others then
      raise warning 'turn_in_due_drafts: % for assignment %, student %', sqlerrm, d.assignment_id, d.student_id;
    end;
  end loop;
  return n;
end;
$$;

revoke execute on function public.turn_in_due_drafts() from public, anon, authenticated;
grant execute on function public.turn_in_due_drafts() to service_role;

-- Every 5 minutes.
do $cron$
begin
  perform cron.schedule('turn-in-due-drafts', '*/5 * * * *', 'select public.turn_in_due_drafts()');
end
$cron$;


-- ---------------------------------------------------------------------
-- Close date (owner decision 2026-12-14, Teams-style): the teacher
-- chooses whether late turn-ins are allowed, allowed until a close date,
-- or not allowed (close date = due date). After the close date a student
-- cannot turn in, undo a turn in or change files; grading goes on.
-- ---------------------------------------------------------------------

alter table public.assignments add column closes_at timestamptz;
alter table public.assignments add constraint assignments_closes_after_due
  check (closes_at is null or closes_at >= due_at);
comment on column public.assignments.closes_at is
  'No turn-ins after this time; null = late turn-ins any time; equal to due_at = no late turn-ins.';

-- save_assignment: from 20261211001400_assignments.sql, with the close date.
drop function public.save_assignment(uuid, uuid, uuid, text, text, timestamptz, integer, uuid);
create or replace function public.save_assignment(
  p_id uuid,
  p_batch uuid,
  p_subject uuid,
  p_title text,
  p_instructions text,
  p_due_at timestamptz,
  p_max_marks integer,
  p_file uuid,
  p_closes_at timestamptz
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
  -- Close date: null = late turn-ins any time; = due = no late turn-ins.
  if p_closes_at is not null and (p_closes_at < p_due_at or p_closes_at > p_due_at + interval '1 year') then
    raise exception 'bad close date' using errcode = '23514', hint = 'closes';
  end if;

  if p_id is null then
    if p_due_at < now() then
      raise exception 'due date passed' using errcode = '23514', hint = 'due';
    end if;
    v_branch := public.content_target(p_batch, p_subject);
    if p_file is not null then
      perform public.check_content_file(p_file, v_branch);
    end if;
    insert into public.assignments (batch_id, subject_id, title, instructions, due_at, closes_at, max_marks,
                                    file_id, created_by)
    values (p_batch, p_subject, v_title, v_text, p_due_at, p_closes_at, p_max_marks, p_file,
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
  set title = v_title, instructions = v_text, due_at = p_due_at, closes_at = p_closes_at, max_marks = p_max_marks,
      file_id = p_file
  where id = p_id;
  return p_id;
end;
$$;

revoke execute on function public.save_assignment(uuid, uuid, uuid, text, text, timestamptz, integer, uuid, timestamptz) from public, anon;
grant execute on function public.save_assignment(uuid, uuid, uuid, text, text, timestamptz, integer, uuid, timestamptz) to authenticated;

-- assignment_list and assignment_detail: from 20261211001400_assignments.sql, with closes_at.
drop function public.assignment_list(uuid, uuid);
create function public.assignment_list(p_batch uuid, p_subject uuid)
returns table (
  id uuid,
  title text,
  instructions text,
  due_at timestamptz,
  closes_at timestamptz,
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
  select a.id, a.title, a.instructions, a.due_at, a.closes_at, a.max_marks, a.file_id,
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

drop function public.assignment_detail(uuid);
create function public.assignment_detail(p_id uuid)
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
  closes_at timestamptz,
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
         a.due_at, a.closes_at, a.max_marks, a.file_id, p.full_name, a.created_at,
         public.can_edit_content(a.branch_id, a.batch_id, a.subject_id, a.created_by),
         public.can_post_content(a.branch_id, a.batch_id, a.subject_id)
  from public.assignments a
  join public.batches b on b.id = a.batch_id
  join public.subjects s on s.id = a.subject_id
  join public.profiles p on p.id = a.created_by
  where a.id = p_id and a.deleted_at is null
    and public.can_see_lecture(a.branch_id, a.batch_id, a.subject_id, a.created_by);
$$;

revoke execute on function public.assignment_list(uuid, uuid) from public, anon;
revoke execute on function public.assignment_detail(uuid) from public, anon;
grant execute on function public.assignment_list(uuid, uuid) to authenticated;
grant execute on function public.assignment_detail(uuid) to authenticated;

-- submit_assignment and undo_turn_in: from 20261214002200_undo_turn_in.sql,
-- refused after the close date.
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
  if v_asg.closes_at is not null and now() > v_asg.closes_at then
    raise exception 'closed' using errcode = '23514', hint = 'closed';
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

  update public.files set deleted_at = now()
  where id in (select unnest(d.file_ids) from public.submission_drafts d
               where d.assignment_id = p_assignment and d.student_id = me)
    and not (id = any (v_files)) and created_by = me;
  delete from public.submission_drafts d where d.assignment_id = p_assignment and d.student_id = me;
  return v_sub.id;
end;
$$;

create or replace function public.undo_turn_in(p_assignment uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.current_user_id();
  v_asg public.assignments;
  v_sub public.submissions;
  v_files uuid[];
begin
  select * into v_asg from public.assignments a where a.id = p_assignment and a.deleted_at is null;
  if not found or public.my_role() is distinct from 'student'
     or not (v_asg.batch_id = any (public.my_batches())) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if v_asg.closes_at is not null and now() > v_asg.closes_at then
    raise exception 'closed' using errcode = '23514', hint = 'closed';
  end if;
  select * into v_sub from public.submissions s
  where s.assignment_id = p_assignment and s.student_id = me
  for update;
  if not found then
    raise exception 'not turned in' using errcode = '23514', hint = 'not_turned_in';
  end if;
  if v_sub.marks is not null then
    raise exception 'already graded' using errcode = '23514', hint = 'graded';
  end if;

  select coalesce(array_agg(sf.file_id order by sf.position), '{}') into v_files
  from public.submission_files sf where sf.submission_id = v_sub.id;
  insert into public.submission_drafts (assignment_id, student_id, note, file_ids)
  values (p_assignment, me, v_sub.note, v_files)
  on conflict (assignment_id, student_id) do update
    set note = excluded.note, file_ids = excluded.file_ids, updated_at = now();
  -- The files stay (the caller's own uploads); only the hand-in goes.
  delete from public.submissions where id = v_sub.id;
  return public.my_answer_draft(p_assignment);
end;
$$;
