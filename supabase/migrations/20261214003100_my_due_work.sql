-- Student Home (owner request 2026-12-14): the assignments of the
-- student's batch they have not turned in and still can, soonest due
-- first. Those overdue but open are included (they can turn in late).

create or replace function public.my_due_work()
returns table (
  id uuid,
  title text,
  subject_name text,
  due_at timestamptz,
  closes_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select a.id, a.title, s.name, a.due_at, a.closes_at
  from public.assignments a
  join public.subjects s on s.id = a.subject_id
  where public.my_role() = 'student'
    and a.batch_id = any (public.my_batches())
    and a.deleted_at is null
    and (a.closes_at is null or a.closes_at > now())
    and not exists (select 1 from public.submissions x
                    where x.assignment_id = a.id and x.student_id = public.current_user_id())
  order by a.due_at, a.title
  limit 20;
$$;

revoke execute on function public.my_due_work() from public, anon;
grant execute on function public.my_due_work() to authenticated;
