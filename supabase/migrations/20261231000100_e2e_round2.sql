-- End-to-end test round 2 fixes (2026-12-31). Additive: create or replace
-- of functions, one recreated policy per fix, one new internal table and
-- one new daily job. No data is changed.
--
-- 1. R2SEC-1: a parent read every student's exam marks in the batch. The
--    exam_marks select policy and exam_marks_sheet() narrowed only
--    students; a parent now reads only their own children's marks (as
--    student_exam_results already did), and the staff-only reads
--    (exam_marks_sheet, exam_detail, exam_list counts) leave parents out.
-- 2. R2SEC-5: receipt_for_pdf() read "the" org_branding row, one per
--    centre since tenancy; record-payment calls it with the service role,
--    which sees every centre, so it failed once a second centre existed.
--    It now reads the receipt's centre. set_org_logo() and feature_on()
--    name the caller's centre too instead of leaning on RLS.

-- 1 -------------------------------------------------------------------
drop policy if exists exam_marks_select on public.exam_marks;
create policy exam_marks_select on public.exam_marks
  for select to authenticated
  using (
    exists (select 1 from public.exam_subjects s
            where s.id = exam_marks.exam_subject_id and public.can_see_exam(s.exam_id))
    and (public.my_role() not in ('student', 'parent')
         or student_id = public.current_user_id()
         or public.is_parent_of(student_id))
    and public.can_see_subject_marks(exam_subject_id)
  );

-- The whole batch's marks sheet: staff only.
select internal.patch_function(
  'public.exam_marks_sheet(uuid)'::regprocedure,
  $o$public.my_role() <> 'student' and public.can_see_exam(e.id)$o$,
  $n$public.my_role() not in ('student', 'parent') and public.can_see_exam(e.id)$n$);

-- Subject averages and entry counts for the exam page: staff only (the
-- parent app reads results through student_exam_results).
select internal.patch_function(
  'public.exam_detail(uuid)'::regprocedure,
  $o$public.my_role() <> 'student' and public.can_see_exam(e.id)$o$,
  $n$public.my_role() not in ('student', 'parent') and public.can_see_exam(e.id)$n$);

-- Marks entered / expected counts: staff only.
create or replace function public.exam_list(p_branch uuid default null, p_year uuid default null)
returns table (
  id uuid,
  batch_id uuid,
  batch_name text,
  branch_id uuid,
  name text,
  starts_on date,
  ends_on date,
  results_published_at timestamptz,
  subjects integer,
  students integer,
  marks_entered integer,
  marks_expected integer,
  can_manage boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  return query
  select e.id, e.batch_id, b.name, e.branch_id, e.name, e.starts_on, e.ends_on,
         e.results_published_at,
         (select count(*)::int from public.exam_subjects es where es.exam_id = e.id),
         (select count(*)::int from public.enrolments en
          where en.batch_id = e.batch_id and en.status = 'active'),
         case when public.my_role() not in ('student', 'parent') then
           (select count(*)::int from public.exam_marks m
            join public.exam_subjects es on es.id = m.exam_subject_id where es.exam_id = e.id) end,
         case when public.my_role() not in ('student', 'parent') then
           (select count(*)::int from public.exam_subjects es where es.exam_id = e.id)
           * (select count(*)::int from public.enrolments en
              where en.batch_id = e.batch_id and en.status = 'active') end,
         public.can_act('content:view', e.branch_id)
  from public.exams e
  join public.batches b on b.id = e.batch_id
  where e.deleted_at is null
    and public.can_see_exam(e.id)
    and (p_branch is null or e.branch_id = p_branch)
    and e.academic_year_id = coalesce(
      p_year, (select y.id from public.academic_years y where y.is_current))
  order by e.starts_on desc, b.name;
end;
$$;

-- 2 -------------------------------------------------------------------
select internal.patch_function(
  'public.receipt_for_pdf(uuid)'::regprocedure,
  $o$(select o.logo_file_id from public.org_branding o where o.id))$o$,
  $n$(select o.logo_file_id from public.org_branding o where o.centre_id = r.centre_id))$n$);

select internal.patch_function(
  'public.set_org_logo(uuid)'::regprocedure,
  $o$select o.logo_file_id into old_file from public.org_branding o where o.id;$o$,
  $n$select o.logo_file_id into old_file from public.org_branding o
  where o.centre_id = public.my_centre();$n$);
select internal.patch_function(
  'public.set_org_logo(uuid)'::regprocedure,
  $o$update public.org_branding set logo_file_id = p_file where id;$o$,
  $n$update public.org_branding set logo_file_id = p_file where centre_id = public.my_centre();$n$);

-- Feature switches of the caller's centre (false with no centre, as for
-- the service role, instead of failing on more than one row).
create or replace function public.feature_on(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select (s.value ->> p_name)::boolean from public.app_settings s
    where s.key = 'features' and s.centre_id = public.my_centre()
  ), false);
$$;

select public.adopt_definer_functions();
