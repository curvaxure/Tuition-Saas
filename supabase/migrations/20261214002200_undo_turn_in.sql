-- Owner decision (2026-12-14): Teams-style hand-in. A student may "undo
-- turn in" until the work is graded: the answer goes back to them as a
-- draft (files and note kept), the teacher no longer sees it as turned
-- in, and the student changes the files and turns it in again.

create table public.submission_drafts (
  assignment_id uuid not null references public.assignments (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  note text,
  file_ids uuid[] not null default '{}',
  updated_at timestamptz not null default now(),
  primary key (assignment_id, student_id)
);

comment on table public.submission_drafts is
  'An answer the student took back with undo_turn_in(). Written only by undo_turn_in() and submit_assignment().';

create index submission_drafts_student_id_idx on public.submission_drafts (student_id);

alter table public.submission_drafts enable row level security;
revoke all on table public.submission_drafts from anon, authenticated;
grant select, insert, update, delete on table public.submission_drafts to service_role;

-- Takes back the caller's turned-in answer (not once graded). Returns
-- the draft: {note, files: [{id, name, mime, size}]}.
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

-- The caller's draft of an assignment, or null: the note and the files
-- that still exist, in order.
create or replace function public.my_answer_draft(p_assignment uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'note', d.note,
    'files', coalesce((
      select jsonb_agg(jsonb_build_object('id', f.id, 'name', f.original_name,
                                          'mime', f.mime_type, 'size', f.size_bytes)
                       order by x.n)
      from unnest(d.file_ids) with ordinality x(id, n)
      join public.files f on f.id = x.id
      where f.deleted_at is null and f.status = 'ready' and f.created_by = d.student_id), '[]'::jsonb))
  from public.submission_drafts d
  where d.assignment_id = p_assignment and d.student_id = public.current_user_id()
    and public.my_role() = 'student';
$$;

-- my_answer_draft is created after undo_turn_in uses it; plpgsql resolves
-- the call at run time.

revoke execute on function public.undo_turn_in(uuid) from public, anon;
revoke execute on function public.my_answer_draft(uuid) from public, anon;
grant execute on function public.undo_turn_in(uuid) to authenticated;
grant execute on function public.my_answer_draft(uuid) to authenticated;

-- submit_assignment: from 20261211001400_assignments.sql; turning in
-- clears the draft, and draft files left out are removed.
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

  update public.files set deleted_at = now()
  where id in (select unnest(d.file_ids) from public.submission_drafts d
               where d.assignment_id = p_assignment and d.student_id = me)
    and not (id = any (v_files)) and created_by = me;
  delete from public.submission_drafts d where d.assignment_id = p_assignment and d.student_id = me;
  return v_sub.id;
end;
$$;
