-- M5e: a Centre head who also teaches (roles doc: "A solo tutor is Centre
-- head and Teacher in one login; an owner who teaches gets the Teacher view
-- for their own batches").
--
-- set_my_teaching(subjects): the Centre head picks the subjects they teach.
-- They get a teachers row (pay: fixed, 0), a staff_branches row in each
-- branch of those subjects, and exactly those teacher_subjects, so the
-- timetable can give them batches and lectures like any teacher. An empty
-- list stops teaching (the rows that lectures point at stay).
-- my_teaching(): whether the caller teaches, and which subjects.
-- staff_branches now accepts a Centre head (for teaching only; their reach
-- is still every branch through my_branches()).

create or replace function public.check_staff_branch()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  member_role text;
begin
  select p.role into member_role from public.profiles p where p.id = new.user_id;

  if member_role is null or member_role not in ('admin', 'teacher', 'super_admin') then
    raise exception 'Only admins and teachers can be linked to a branch'
      using errcode = 'check_violation';
  end if;

  if member_role = 'admin' and exists (
    select 1 from public.staff_branches sb
    where sb.user_id = new.user_id and sb.branch_id <> new.branch_id
  ) then
    raise exception 'An admin works in exactly one branch'
      using errcode = 'check_violation';
  end if;

  return new;
end;
$$;

create or replace function public.set_my_teaching(p_subjects uuid[])
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.current_user_id();
  v_subjects uuid[] := coalesce(p_subjects, '{}');
begin
  if public.my_role() is distinct from 'super_admin' then
    raise exception 'Only the Centre head sets their own teaching' using errcode = 'insufficient_privilege';
  end if;
  if exists (select 1 from unnest(v_subjects) s
             where not exists (select 1 from public.subjects x where x.id = s)) then
    raise exception 'Subject not found' using errcode = 'no_data_found';
  end if;

  if cardinality(v_subjects) > 0 then
    insert into public.teachers (id) values (v_me) on conflict (id) do nothing;
    insert into public.staff_branches (user_id, branch_id)
    select distinct v_me, x.branch_id from public.subjects x where x.id = any (v_subjects)
    on conflict do nothing;
  end if;

  delete from public.teacher_subjects ts
  where ts.teacher_id = v_me and not (ts.subject_id = any (v_subjects))
    and not exists (select 1 from public.teacher_assignments a
                    where a.teacher_id = v_me and a.subject_id = ts.subject_id
                      and coalesce(a.ends_on, 'infinity'::date) >= public.today_ist());
  insert into public.teacher_subjects (teacher_id, subject_id)
  select v_me, s from unnest(v_subjects) s
  on conflict do nothing;

  return public.my_teaching();
end;
$$;

create or replace function public.my_teaching()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'teaching', exists (select 1 from public.teacher_subjects ts where ts.teacher_id = public.current_user_id()),
    'subjects', coalesce((select jsonb_agg(ts.subject_id) from public.teacher_subjects ts
                          where ts.teacher_id = public.current_user_id()), '[]'::jsonb));
$$;

revoke execute on function public.set_my_teaching(uuid[]), public.my_teaching() from public, anon;
grant execute on function public.set_my_teaching(uuid[]), public.my_teaching() to authenticated;

-- "To grade" on the Teacher view: a Centre head sees only their own work.
do $$
declare
  v_def text := pg_get_functiondef('public.to_grade()'::regprocedure);
  v_find text := $x$and public.my_role() = 'teacher'$x$;
begin
  if position(v_find in v_def) = 0 then
    raise exception 'm5: to_grade does not contain the expected text';
  end if;
  execute replace(v_def, v_find,
    $x$and (public.my_role() = 'teacher'
         or (public.my_role() = 'super_admin' and a.created_by = public.current_user_id()))$x$);
end;
$$;

select public.adopt_definer_functions();
