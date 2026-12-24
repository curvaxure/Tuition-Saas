-- Owner follow-up (2026-12-14): a draft left after undo turn in becomes
-- "turned in" at the exact due time for whoever looks, not only when the
-- 5-minute job runs. The app calls settle_assignment() when an assignment
-- is opened after its due time (and at the due time on an open screen);
-- the job stays as the backup for assignments nobody opens.

-- turn_in_due_drafts (20261214002800_answer_draft_cleanup.sql), for one
-- assignment or (null) all.
create or replace function public.turn_in_due_drafts_of(p_assignment uuid)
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
      and (p_assignment is null or dr.assignment_id = p_assignment)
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

revoke execute on function public.turn_in_due_drafts_of(uuid) from public, anon, authenticated;
grant execute on function public.turn_in_due_drafts_of(uuid) to service_role;

create or replace function public.turn_in_due_drafts()
returns integer
language sql
security definer
set search_path = ''
as $$
  select public.turn_in_due_drafts_of(null);
$$;

-- Anyone who may see the assignment: turns in its due drafts now.
-- Returns how many were turned in (0 before the due time).
create or replace function public.settle_assignment(p_assignment uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_asg public.assignments;
begin
  select * into v_asg from public.assignments a where a.id = p_assignment and a.deleted_at is null;
  if not found or public.my_role() is null
     or not public.can_see_lecture(v_asg.branch_id, v_asg.batch_id, v_asg.subject_id, v_asg.created_by) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if v_asg.due_at > now() then
    return 0;
  end if;
  return public.turn_in_due_drafts_of(p_assignment);
end;
$$;

revoke execute on function public.settle_assignment(uuid) from public, anon;
grant execute on function public.settle_assignment(uuid) to authenticated;
