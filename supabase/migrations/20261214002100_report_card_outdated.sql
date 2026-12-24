-- Owner decision (2026-12-14): a report card made before a mark changed is
-- outdated until staff make it again. Staff see which cards need making
-- again; the student sees the card marked outdated; making it again
-- tells the student.

alter table public.report_cards add column outdated_at timestamptz;
comment on column public.report_cards.outdated_at is
  'Set when a mark or a subject of the exam changed after the card was made; cleared when it is made again.';

-- A mark of the student changed (entered, corrected, cleared).
create or replace function public.report_card_mark_changed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.exam_marks := coalesce(new, old);
begin
  update public.report_cards rc set outdated_at = now()
  from public.exam_subjects es
  where es.id = v_row.exam_subject_id and rc.exam_id = es.exam_id
    and rc.student_id = v_row.student_id and rc.outdated_at is null;
  return null;
end;
$$;

-- A subject of the exam changed (added, removed, new maximum or pass mark,
-- date): every card of the exam.
create or replace function public.report_card_subject_changed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and (old.max_marks, old.pass_marks, old.exam_date, old.subject_id)
                          is not distinct from (new.max_marks, new.pass_marks, new.exam_date, new.subject_id) then
    return null;
  end if;
  update public.report_cards rc set outdated_at = now()
  where rc.exam_id = (case when tg_op = 'DELETE' then old.exam_id else new.exam_id end)
    and rc.outdated_at is null;
  return null;
end;
$$;

revoke execute on function public.report_card_mark_changed() from public, anon, authenticated;
revoke execute on function public.report_card_subject_changed() from public, anon, authenticated;

create trigger exam_marks_50_report_card after insert or update or delete on public.exam_marks
  for each row execute function public.report_card_mark_changed();
create trigger exam_subjects_50_report_card after insert or update or delete on public.exam_subjects
  for each row execute function public.report_card_subject_changed();

-- attach_report_card: from 20261213000500_report_cards.sql; clears the
-- outdated mark and tells the student when a card is made again.
create or replace function public.attach_report_card(
  p_exam uuid,
  p_student uuid,
  p_key text,
  p_size integer,
  p_by uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_exam public.exams;
  v_old uuid;
  v_file uuid;
  v_no text;
begin
  select * into v_exam from public.exams e where e.id = p_exam and e.deleted_at is null;
  if not found then
    raise exception 'Exam not found' using errcode = 'no_data_found';
  end if;
  select s.admission_no into v_no from public.students s where s.id = p_student;
  insert into public.files (branch_id, academic_year_id, area, object_key, mime_type, size_bytes,
                            original_name, status, created_by)
  values (v_exam.branch_id, v_exam.academic_year_id, 'report_card', p_key, 'application/pdf',
          p_size, left('Report card ' || v_exam.name || ' ' || coalesce(v_no, ''), 150) || '.pdf',
          'ready', p_by)
  returning id into v_file;

  select rc.file_id into v_old from public.report_cards rc
  where rc.exam_id = p_exam and rc.student_id = p_student for update;
  insert into public.report_cards (exam_id, student_id, branch_id, academic_year_id, file_id,
                                   made_by, made_at)
  values (p_exam, p_student, v_exam.branch_id, v_exam.academic_year_id, v_file, p_by, now())
  on conflict (exam_id, student_id) do update
    set file_id = excluded.file_id, made_by = excluded.made_by, made_at = excluded.made_at,
        outdated_at = null;
  if v_old is not null then
    update public.files set deleted_at = now() where id = v_old;
    perform public.notify(p_student, 'report_card',
      left('Report card updated: ' || v_exam.name, 120),
      'Your report card for ' || v_exam.name || ' was updated. Download the new one.',
      jsonb_build_object('screen', '/student/me/exams'),
      v_exam.branch_id, false);
  else
    perform public.notify(p_student, 'report_card',
      left('Report card: ' || v_exam.name, 120),
      'Your report card for ' || v_exam.name || ' is ready to download.',
      jsonb_build_object('screen', '/student/me/exams'),
      v_exam.branch_id, false);
  end if;
  return v_file;
end;
$$;

drop function public.report_card_list(uuid);
create or replace function public.report_card_list(p_exam uuid)
returns table (
  student_id uuid,
  full_name text,
  admission_no text,
  file_id uuid,
  made_at timestamptz,
  outdated boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  if not exists (select 1 from public.exams e
                 where e.id = p_exam and e.deleted_at is null
                   and public.can_act('academics', e.branch_id)) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return query
    select x.id, pr.full_name, s.admission_no, rc.file_id, rc.made_at, rc.outdated_at is not null
    from public.exam_students(p_exam) x(id)
    join public.students s on s.id = x.id
    join public.profiles pr on pr.id = x.id
    left join public.report_cards rc on rc.exam_id = p_exam and rc.student_id = x.id
    order by pr.full_name, s.admission_no;
end;
$$;

revoke execute on function public.report_card_list(uuid) from public, anon;
grant execute on function public.report_card_list(uuid) to authenticated;

-- student_exam_results: from 20261214001800_teacher_marks_own_subjects.sql,
-- plus whether the report card is outdated.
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
      'report_card_file_id', (
        select rc.file_id from public.report_cards rc
        where rc.exam_id = ex.id and rc.student_id = me.sid
          and (public.can_act('academics', rc.branch_id)
               or (rc.student_id = public.current_user_id() and ex.results_published_at is not null))),
      'report_card_outdated', exists (
        select 1 from public.report_cards rc
        where rc.exam_id = ex.id and rc.student_id = me.sid and rc.outdated_at is not null),
      'subjects', coalesce((
        select jsonb_agg(jsonb_build_object(
          'subject_name', s.name, 'max_marks', es.max_marks, 'pass_marks', es.pass_marks,
          'marks', m.marks, 'absent', coalesce(m.absent, false), 'entered', m.student_id is not null)
          order by es.position)
        from public.exam_subjects es
        join public.subjects s on s.id = es.subject_id
        left join public.exam_marks m on m.exam_subject_id = es.id and m.student_id = me.sid
        where es.exam_id = ex.id and public.can_see_subject_marks(es.id)), '[]'::jsonb)
    ) as j
    from ex, me
  ) x;
$$;
