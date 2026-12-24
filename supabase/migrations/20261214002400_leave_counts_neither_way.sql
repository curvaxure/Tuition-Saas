-- Audit F06: one rule everywhere (Unit 17). Attended = present + late,
-- out of the lectures marked present, late or absent. Lectures on
-- approved leave count neither way: not in the total, not as attended.

-- report_attendance: from 20261213001000_reports.sql; lectures leaves out
-- approved leave, which gets its own column; percent is null when every
-- marked lecture was on leave.
drop function public.report_attendance(uuid, date, date);
create or replace function public.report_attendance(p_branch uuid, p_from date, p_to date)
returns table (
  branch_name text,
  batch_name text,
  full_name text,
  admission_no text,
  lectures integer,
  present integer,
  late integer,
  absent integer,
  percent numeric,
  on_leave integer
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  perform public.check_report_access(p_branch, false);
  perform public.check_report_range(p_from, p_to);
  return query
    select br.name, b.name, pr.full_name, s.admission_no,
           (count(*) filter (where a.status <> 'on_leave'))::int,
           count(*) filter (where a.status = 'present')::int,
           count(*) filter (where a.status = 'late')::int,
           count(*) filter (where a.status = 'absent')::int,
           round(100.0 * count(*) filter (where a.status in ('present', 'late'))
                 / nullif(count(*) filter (where a.status <> 'on_leave'), 0), 1),
           count(*) filter (where a.status = 'on_leave')::int
    from public.attendance a
    join public.lectures l on l.id = a.lecture_id
    join public.batches b on b.id = a.batch_id
    join public.branches br on br.id = a.branch_id
    join public.profiles pr on pr.id = a.student_id
    join public.students s on s.id = a.student_id
    where (p_branch is null or a.branch_id = p_branch)
      and (l.starts_at at time zone 'Asia/Kolkata')::date between p_from and p_to
      and l.status = 'scheduled'
    group by br.name, b.name, pr.full_name, s.admission_no, a.student_id
    order by br.name, b.name, lower(pr.full_name);
end;
$$;

revoke execute on function public.report_attendance(uuid, date, date) from public, anon;
grant execute on function public.report_attendance(uuid, date, date) to authenticated;

-- stat_attendance: from 20261211001600_dashboard.sql.
create or replace function public.stat_attendance(p_branch uuid, p_from date, p_to date)
returns numeric
language sql
stable
security definer
set search_path = ''
as $$
  select round(100.0 * count(*) filter (where a.status in ('present', 'late'))
               / nullif(count(*) filter (where a.status <> 'on_leave'), 0), 1)
  from public.attendance a
  join public.lectures l on l.id = a.lecture_id
  where a.branch_id = p_branch
    and l.starts_at >= (p_from::timestamp at time zone 'Asia/Kolkata')
    and l.starts_at < ((p_to + 1)::timestamp at time zone 'Asia/Kolkata');
$$;

-- report_card_for_pdf: from 20261213000500_report_cards.sql; 'marked'
-- leaves out lectures on approved leave.
create or replace function public.report_card_for_pdf(p_exam uuid, p_student uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'exam_id', e.id,
    'exam_name', e.name,
    'starts_on', e.starts_on,
    'ends_on', e.ends_on,
    'branch_id', e.branch_id,
    'academic_year_id', e.academic_year_id,
    'year_label', y.label,
    'branch_name', b.name,
    'branch_address', b.address,
    'branch_phone', b.phone,
    'logo_key', (select f.object_key from public.branding br
                 join public.files f on f.id = br.logo_file_id and f.deleted_at is null
                 where br.branch_id = e.branch_id),
    'logo_mime', (select f.mime_type from public.branding br
                  join public.files f on f.id = br.logo_file_id and f.deleted_at is null
                  where br.branch_id = e.branch_id),
    'student_id', s.id,
    'student_name', pr.full_name,
    'admission_no', s.admission_no,
    'parent_name', s.parent_name,
    'batch_name', bt.name,
    'subjects', coalesce((
      select jsonb_agg(jsonb_build_object(
        'subject_name', sj.name, 'max_marks', es.max_marks, 'pass_marks', es.pass_marks,
        'marks', m.marks, 'absent', coalesce(m.absent, false),
        'entered', m.student_id is not null,
        'class_average', (select round(avg(x.marks), 1) from public.exam_marks x
                          where x.exam_subject_id = es.id and not x.absent))
        order by es.position)
      from public.exam_subjects es
      join public.subjects sj on sj.id = es.subject_id
      left join public.exam_marks m on m.exam_subject_id = es.id and m.student_id = s.id
      where es.exam_id = e.id), '[]'::jsonb),
    -- Attendance in the batch this year, up to the last day of the exam.
    'attendance', (
      select jsonb_build_object(
        'marked', (count(*) filter (where a.status <> 'on_leave'))::int,
        'present', (count(*) filter (where a.status in ('present', 'late')))::int)
      from public.attendance a
      join public.lectures l on l.id = a.lecture_id
      where a.student_id = s.id and a.batch_id = e.batch_id
        and a.academic_year_id = e.academic_year_id
        and l.starts_at < (e.ends_on + 1)::timestamp at time zone 'Asia/Kolkata'
    )
  )
  from public.exams e
  join public.branches b on b.id = e.branch_id
  join public.academic_years y on y.id = e.academic_year_id
  join public.batches bt on bt.id = e.batch_id
  join public.students s on s.id = p_student
  join public.profiles pr on pr.id = s.id
  where e.id = p_exam;
$$;
