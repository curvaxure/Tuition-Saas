-- Teacher performance fixes (functional audit F07, F08, F18).
--   * F07: attendance keeps the time a student was first marked
--     (first_marked_at, never changed by corrections); "marked the same
--     day" uses it, so correcting a sheet the next day keeps the credit.
--   * F08: lectures on a batch holiday are not "held" (as in payroll and
--     the attendance rules).
--   * F18: homework completion counts only answers from the students who
--     were expected to answer.

-- Null until a row is first corrected: then the first marking time is
-- kept here (marked_at moves to the correction). The first time is
-- coalesce(first_marked_at, marked_at).
alter table public.attendance add column first_marked_at timestamptz;

create or replace function public.keep_first_marked_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.first_marked_at := coalesce(old.first_marked_at, old.marked_at);
  return new;
end;
$$;

revoke execute on function public.keep_first_marked_at() from public, anon, authenticated;

create trigger attendance_05_keep_first_marked_at
  before update on public.attendance
  for each row execute function public.keep_first_marked_at();

create or replace function public.report_teacher_performance(p_branch uuid, p_from date, p_to date)
returns table (
  branch_name text,
  teacher_name text,
  lectures integer,
  marked_percent numeric,
  on_time_percent numeric,
  papers integer,
  average_percent numeric,
  pass_percent numeric,
  assignments integer,
  completion_percent numeric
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
  with held as (
    select l.id, l.teacher_id, l.branch_id,
           (l.starts_at at time zone 'Asia/Kolkata')::date as day
    from public.lectures l
    where (p_branch is null or l.branch_id = p_branch)
      and l.status = 'scheduled' and l.ends_at < now()
      and (l.starts_at at time zone 'Asia/Kolkata')::date between p_from and p_to
      and not public.lecture_on_holiday(l.batch_id, l.starts_at)
  ),
  marking as (
    select h.teacher_id, h.branch_id,
           count(*)::int as lectures,
           count(m.first_at)::int as marked,
           count(*) filter (
             where (m.first_at at time zone 'Asia/Kolkata')::date <= h.day
           )::int as on_time
    from held h
    left join lateral (
      select min(coalesce(a.first_marked_at, a.marked_at)) as first_at from public.attendance a where a.lecture_id = h.id
    ) m on true
    group by h.teacher_id, h.branch_id
  ),
  papers as (
    select ta.teacher_id, e.branch_id, es.id as paper_id, es.max_marks, es.pass_marks
    from public.exams e
    join public.exam_subjects es on es.exam_id = e.id
    join public.teacher_assignments ta
      on ta.batch_id = e.batch_id and ta.subject_id = es.subject_id
     and ta.starts_on <= coalesce(es.exam_date, e.starts_on)
     and (ta.ends_on is null or ta.ends_on >= coalesce(es.exam_date, e.starts_on))
    where (p_branch is null or e.branch_id = p_branch)
      and e.deleted_at is null and e.results_published_at is not null
      and coalesce(es.exam_date, e.starts_on) between p_from and p_to
  ),
  results as (
    select p.teacher_id, p.branch_id,
           count(distinct p.paper_id)::int as papers,
           round(100.0 * sum(m.marks) / nullif(sum(p.max_marks) filter (where m.marks is not null), 0), 1)
             as average_percent,
           round(100.0 * count(*) filter (where m.marks >= p.pass_marks)
                 / nullif(count(m.marks), 0), 1) as pass_percent
    from papers p
    left join public.exam_marks m on m.exam_subject_id = p.paper_id
    group by p.teacher_id, p.branch_id
  ),
  homework as (
    select asg.created_by as teacher_id, asg.branch_id,
           count(*)::int as assignments,
           sum((select count(*) from public.enrolments en
                where en.batch_id = asg.batch_id
                  and en.starts_on <= (asg.due_at at time zone 'Asia/Kolkata')::date
                  and (en.ends_on is null or en.ends_on >= (asg.due_at at time zone 'Asia/Kolkata')::date)
                  and en.status <> 'transferred'))::bigint as expected,
           sum((select count(*) from public.submissions s
                join public.enrolments en
                  on en.student_id = s.student_id and en.batch_id = asg.batch_id
                 and en.starts_on <= (asg.due_at at time zone 'Asia/Kolkata')::date
                 and (en.ends_on is null or en.ends_on >= (asg.due_at at time zone 'Asia/Kolkata')::date)
                 and en.status <> 'transferred'
                where s.assignment_id = asg.id))::bigint
             as submitted
    from public.assignments asg
    join public.teachers t on t.id = asg.created_by
    where (p_branch is null or asg.branch_id = p_branch)
      and asg.deleted_at is null
      and (asg.due_at at time zone 'Asia/Kolkata')::date between p_from and p_to
    group by asg.created_by, asg.branch_id
  ),
  who as (
    select teacher_id, branch_id from marking
    union select teacher_id, branch_id from results
    union select teacher_id, branch_id from homework
  )
  select br.name, pr.full_name,
         coalesce(mk.lectures, 0),
         case when mk.lectures > 0 then round(100.0 * mk.marked / mk.lectures, 1) end,
         case when mk.lectures > 0 then round(100.0 * mk.on_time / mk.lectures, 1) end,
         coalesce(r.papers, 0), r.average_percent, r.pass_percent,
         coalesce(hw.assignments, 0),
         case when hw.expected > 0 then round(100.0 * least(hw.submitted, hw.expected) / hw.expected, 1) end
  from who w
  join public.branches br on br.id = w.branch_id
  join public.profiles pr on pr.id = w.teacher_id
  left join marking mk on mk.teacher_id = w.teacher_id and mk.branch_id = w.branch_id
  left join results r on r.teacher_id = w.teacher_id and r.branch_id = w.branch_id
  left join homework hw on hw.teacher_id = w.teacher_id and hw.branch_id = w.branch_id
  order by br.name, lower(pr.full_name);
end;
$$;
