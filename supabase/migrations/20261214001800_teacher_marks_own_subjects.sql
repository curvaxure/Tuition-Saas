-- Owner decision (2026-12-14): a teacher sees exam marks only for the
-- subjects they teach in that batch. Academics Admins and the
-- SuperAdmin still see every subject; students see their own marks.

-- True unless the caller is a teacher who does not teach this exam
-- subject's subject in its batch (now). False, never null.
create or replace function public.can_see_subject_marks(p_exam_subject uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select case when public.my_role() = 'teacher' then exists (
             select 1 from public.teacher_assignments a
             where a.teacher_id = public.current_user_id()
               and a.batch_id = e.batch_id and a.subject_id = es.subject_id
               and coalesce(a.ends_on, 'infinity'::date) >= public.today_ist())
           else true end
    from public.exam_subjects es
    join public.exams e on e.id = es.exam_id
    where es.id = p_exam_subject
  ), false);
$$;

revoke execute on function public.can_see_subject_marks(uuid) from public, anon;
grant execute on function public.can_see_subject_marks(uuid) to authenticated;

drop policy exam_marks_select on public.exam_marks;
create policy exam_marks_select on public.exam_marks
  for select to authenticated
  using (exists (select 1 from public.exam_subjects s
                 where s.id = exam_subject_id and public.can_see_exam(s.exam_id))
         and (public.my_role() <> 'student' or student_id = public.current_user_id())
         and public.can_see_subject_marks(exam_subject_id));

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
      and public.can_see_subject_marks(x.id)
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

-- Teachers get only the subjects they teach.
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

-- Says which subjects' marks sheets the caller may open.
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
        'can_view', public.can_see_subject_marks(es.id),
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
