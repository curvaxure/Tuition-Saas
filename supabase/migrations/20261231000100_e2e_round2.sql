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
-- 3. R2SEC-2: restore_item('note') brings the note's file back as well.
-- 4. R2SEC-4: can_act() was true for a Centre head on any branch id; it
--    now checks that the branch belongs to the caller's centre.
-- 5. R2STAFF-1: adding a branch failed for a Centre head: the row the
--    insert returns must pass branches_select, and my_branches() (stable)
--    cannot see the row being inserted. The Centre head now reads every
--    branch of their own centre directly.
-- 6. PLAT-3 (and PLAT-2): a paused centre's people could not read why it
--    is paused, and its Centre head could not open the plan picker:
--    check_request() refused every call but my_gate and give_consent. A
--    paused gate now allows my_centre_state for everyone, and the billing
--    reads the paused, plans and return screens need for the Centre head
--    of a paused (not closed) centre.
-- 7. R2L-4: files of content deleted more than the restore window ago
--    (notes and class notes, 30 days) are queued for purge-files, so the
--    R2 object goes too. View links are also shorter now (sign-file-url).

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

-- 3 -------------------------------------------------------------------
-- Objects of deleted content queued for purge-files (section 7). A file
-- listed here is gone, or about to go, from R2 and is never restored.
create table internal.content_file_purges (
  file_id uuid primary key references public.files (id) on delete cascade,
  queued_at timestamptz not null default now()
);
revoke all on table internal.content_file_purges from public, anon, authenticated;
grant select on table internal.content_file_purges to app_definer;

create or replace function public.restore_item(p_kind text, p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_branch uuid;
  v_file uuid;
begin
  if p_kind = 'enquiry' then
    select e.branch_id into v_branch from public.enquiries e
    where e.id = p_id and e.deleted_at > now() - interval '30 days';
    if v_branch is null then
      raise exception 'Not allowed' using errcode = 'insufficient_privilege';
    end if;
    if not (public.feature_on('enquiries') and public.can_act('enquiries', v_branch)) then
      raise exception 'Not allowed' using errcode = 'insufficient_privilege';
    end if;
    update public.enquiries set deleted_at = null where id = p_id;
  elsif p_kind = 'note' then
    select n.branch_id, n.file_id into v_branch, v_file from public.notes n
    where n.id = p_id and n.deleted_at > now() - interval '30 days';
    if v_branch is null then
      raise exception 'Not allowed' using errcode = 'insufficient_privilege';
    end if;
    if not public.can_act('content', v_branch) then
      raise exception 'Not allowed' using errcode = 'insufficient_privilege';
    end if;
    update public.notes set deleted_at = null where id = p_id;
    -- delete_content() deleted the note's file with it; bring it back
    -- unless its object was already queued for purging.
    update public.files f set deleted_at = null
    where f.id = v_file and f.deleted_at is not null
      and not exists (select 1 from internal.content_file_purges q where q.file_id = f.id);
  else
    raise exception 'Unknown kind' using errcode = 'invalid_parameter_value';
  end if;
end;
$$;

-- 4 -------------------------------------------------------------------
create or replace function public.can_act(permission text, branch uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
  select case public.my_role()
    when 'super_admin' then exists (
      select 1 from public.branches b
      where b.id = can_act.branch and b.centre_id = public.my_centre())
    when 'admin' then branch = any (public.my_branches()) and public.has_perm(can_act.permission)
    else false
  end
  ), false);
$$;

-- 5 -------------------------------------------------------------------
-- my_branches() already lists every branch of the head's centre; this
-- clause also covers the row a head's insert returns.
drop policy if exists branches_select on public.branches;
create policy branches_select on public.branches
  for select to authenticated
  using (
    id = any (public.my_branches())
    or (public.my_role() = 'super_admin' and centre_id = public.my_centre())
  );

-- 6 -------------------------------------------------------------------
create or replace function public.check_request()
returns void
language plpgsql
stable
set search_path = ''
as $$
declare
  v_path text;
  v_method text;
begin
  if current_user::text <> 'authenticated' then
    return;
  end if;
  if public.current_user_id() is null or public.my_gate_ok() then
    return;
  end if;
  if public.is_platform_staff() then
    return;
  end if;
  v_path := regexp_replace(coalesce(current_setting('request.path', true), ''), '^/rest/v1', '');
  v_method := coalesce(current_setting('request.method', true), '');
  if v_path in ('/rpc/my_gate', '/rpc/give_consent')
     or (v_method in ('GET', 'HEAD') and v_path in (
       '/profiles', '/admin_permissions', '/branches', '/academic_years', '/policy_versions'))
  then
    return;
  end if;
  -- A paused (or closed) centre: everyone may read why; the Centre head
  -- of a paused centre may also pick a plan and pay (the paused, plans
  -- and return screens, and billing-checkout as the caller).
  if public.my_gate() = 'paused' then
    if v_path = '/rpc/my_centre_state' then
      return;
    end if;
    if public.my_account_role() = 'super_admin'
       and (select s.state from public.my_centre_state() s) = 'paused'
       and v_path in ('/rpc/my_billing', '/rpc/my_plan', '/rpc/public_plans',
                      '/rpc/billing_quote', '/rpc/coupon_quote', '/rpc/save_billing_details')
    then
      return;
    end if;
  end if;
  raise exception 'Finish the account steps first' using errcode = '42501', hint = 'gate';
end;
$$;

revoke execute on function public.check_request() from public;
grant execute on function public.check_request() to anon, authenticated, service_role;

-- 7 -------------------------------------------------------------------
-- Daily: the files of notes and class notes deleted more than the restore
-- window (30 days, plus a day) ago go to internal.purge_files, and
-- purge-files deletes the objects from R2. The rows stay (the content
-- rows point at them) but are never served again. Backend only.
create or replace function public.queue_deleted_content_files()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  n integer;
begin
  if not public.is_backend() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  with due as (
    select f.id, f.object_key, f.centre_id
    from public.files f
    where f.deleted_at is not null
      and f.deleted_at <= now() - interval '31 days'
      and not exists (select 1 from internal.content_file_purges q where q.file_id = f.id)
      and (exists (select 1 from public.notes x
                   where x.file_id = f.id and x.deleted_at is not null)
           or exists (select 1 from public.class_notes x
                      where x.file_id = f.id and x.deleted_at is not null))
  ),
  queued as (
    insert into internal.purge_files (object_key, centre_id)
    select d.object_key, d.centre_id from due d
    on conflict (object_key) do nothing
  )
  insert into internal.content_file_purges (file_id)
  select d.id from due d;
  get diagnostics n = row_count;
  if n > 0 then
    perform public.kick_purge_files();
  end if;
  return n;
end;
$$;
revoke execute on function public.queue_deleted_content_files() from public, anon, authenticated;

insert into internal.cross_centre_functions (fn, reason) values
  ('public.queue_deleted_content_files()',
   'daily job: queues the R2 objects of every centre''s long-deleted notes for purge-files')
on conflict (fn) do update set reason = excluded.reason;

do $$
begin
  perform cron.schedule('queue-deleted-files', '15 21 * * *',
                        'select public.queue_deleted_content_files()');
end
$$;

select public.adopt_definer_functions();
