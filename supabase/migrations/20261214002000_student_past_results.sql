-- Owner decision (2026-12-14): students see published results and report
-- cards of past years. A student may now see a published exam of a batch
-- they have left when they have marks in it (entered or absent).
-- can_see_exam: from 20261214000100_gate_fail_closed.sql.
create or replace function public.can_see_exam(p_exam uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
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
          and (e.batch_id = any (public.my_batches())
               or exists (select 1 from public.exam_marks m
                          join public.exam_subjects es on es.id = m.exam_subject_id
                          where es.exam_id = e.id and m.student_id = public.current_user_id()))
        else false
      end
  )
  ), false);
$$;
