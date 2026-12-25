-- M3 Parent role (spec context/specs/M3-parent-role.md).
--
-- A parent (or guardian) gets a login of their own, linked by the office to
-- one or more students of the same centre. A parent sees only their own
-- children: attendance, results, fees, receipts, consents and updates, and
-- can apply for and withdraw a child's leave and ask for a data request.
-- Additive: one new role value, one new table, one new column, new
-- functions and policies; four existing read functions get one more
-- "or the caller is this student's parent" clause (patched in place, so
-- their bodies stay as earlier migrations left them).

-- ---------------------------------------------------------------------
-- 1. Role and link table
-- ---------------------------------------------------------------------

alter table public.profiles drop constraint profiles_role_check;
alter table public.profiles add constraint profiles_role_check
  check (role in ('super_admin', 'admin', 'teacher', 'student', 'parent'));

create table public.parent_links (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references public.profiles (id) on delete restrict,
  student_id uuid not null references public.students (id) on delete restrict,
  relation text not null check (relation in ('mother', 'father', 'guardian')),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint parent_links_once unique (parent_id, student_id)
);

comment on table public.parent_links is
  'Which students a parent login may see. Written only by create_parent_rows(), link_parent() and unlink_parent().';

create index parent_links_student_id_idx on public.parent_links (student_id);
create index parent_links_created_by_idx on public.parent_links (created_by);

create trigger parent_links_audit
  after insert or update or delete on public.parent_links
  for each row execute function public.audit_row();

alter table public.parent_links enable row level security;

-- Who asked for a leave: null means the student, else the parent's login.
alter table public.leave_requests
  add column requested_by uuid references public.profiles (id) on delete set null;
create index leave_requests_requested_by_idx on public.leave_requests (requested_by);
-- Readable like the other leave columns (the call note stays staff-only).
grant select (requested_by) on table public.leave_requests to authenticated;

-- ---------------------------------------------------------------------
-- 2. Helpers
-- ---------------------------------------------------------------------

-- True when the caller is a parent linked to this student, and the
-- student's account is still in use.
create or replace function public.is_parent_of(p_student uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.my_role() = 'parent' and exists (
    select 1
    from public.parent_links l
    join public.profiles sp on sp.id = l.student_id
    where l.parent_id = public.current_user_id()
      and l.student_id = p_student
      and sp.is_active and sp.deleted_at is null
  ), false);
$$;

revoke execute on function public.is_parent_of(uuid) from public, anon;
grant execute on function public.is_parent_of(uuid) to authenticated;

create policy parent_links_select on public.parent_links
  for select to authenticated
  using (
    (parent_id = public.current_user_id() and public.my_role() = 'parent')
    or public.my_role() = 'super_admin'
    or (public.my_role() = 'admin' and exists (
      select 1 from public.students s
      where s.id = parent_links.student_id and s.branch_id = any (public.my_branches())))
  );

grant select on table public.parent_links to authenticated;
grant select on table public.parent_links to service_role;

select internal.tenant_table('public.parent_links');

-- Replaces one exact piece of a function's definition; fails unless it is
-- found exactly once, so a changed body stops the migration loudly.
create or replace function internal.patch_function(p_fn regprocedure, p_old text, p_new text)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_def text := pg_get_functiondef(p_fn);
  v_count int;
begin
  v_count := (length(v_def) - length(replace(v_def, p_old, ''))) / length(p_old);
  if v_count <> 1 then
    raise exception 'patch_function: % found % times in %', p_old, v_count, p_fn;
  end if;
  execute replace(v_def, p_old, p_new);
end;
$$;

revoke all on function internal.patch_function(regprocedure, text, text) from public;

-- ---------------------------------------------------------------------
-- 3. Existing reads that a parent may now make for their own child
-- ---------------------------------------------------------------------

select internal.patch_function(
  'public.student_attendance(uuid, date, date)',
  $o$(p_student = public.current_user_id() and public.my_role() = 'student')$o$,
  $n$(p_student = public.current_user_id() and public.my_role() = 'student')
    or public.is_parent_of(p_student)$n$);

select internal.patch_function(
  'public.student_fees(uuid, uuid)',
  $o$(p_student = public.current_user_id() and public.my_role() = 'student')$o$,
  $n$(p_student = public.current_user_id() and public.my_role() = 'student')
    or public.is_parent_of(p_student)$n$);

select internal.patch_function(
  'public.student_consents(uuid)',
  $o$(p_student = public.current_user_id() and public.my_role() = 'student')$o$,
  $n$(p_student = public.current_user_id() and public.my_role() = 'student')
          or public.is_parent_of(p_student)$n$);

-- A parent sees an exam once its results are out and one of their
-- children sat it or is in its batch.
select internal.patch_function(
  'public.can_see_exam(uuid)',
  $o$else false$o$,
  $n$when 'parent' then e.results_published_at is not null
          and exists (
            select 1 from public.parent_links pl
            where pl.parent_id = public.current_user_id()
              and public.is_parent_of(pl.student_id)
              and (exists (select 1 from public.enrolments en
                           where en.student_id = pl.student_id and en.batch_id = e.batch_id)
                   or exists (select 1 from public.exam_marks m
                              join public.exam_subjects es on es.id = m.exam_subject_id
                              where es.exam_id = e.id and m.student_id = pl.student_id)))
        else false$n$);

-- Results: a parent reads only their own child (any other id matches
-- nothing), only published exams, and the child's report card.
select internal.patch_function(
  'public.student_exam_results(uuid, uuid)',
  $o$case when public.my_role() = 'student' then public.current_user_id() end$o$,
  $n$case when public.my_role() = 'student' then public.current_user_id()
                         when public.my_role() = 'parent' then
                           case when public.is_parent_of(p_student) then p_student
                                else '00000000-0000-0000-0000-000000000000'::uuid end
                    end$n$);
select internal.patch_function(
  'public.student_exam_results(uuid, uuid)',
  $o$or public.my_role() <> 'student')$o$,
  $n$or public.my_role() not in ('student', 'parent'))$n$);
select internal.patch_function(
  'public.student_exam_results(uuid, uuid)',
  $o$or (rc.student_id = public.current_user_id() and ex.results_published_at is not null)$o$,
  $n$or (rc.student_id = public.current_user_id() and ex.results_published_at is not null)
               or (public.is_parent_of(rc.student_id) and ex.results_published_at is not null)$n$);

-- Rows a parent reads directly: their child's leave, data requests,
-- receipts and published report cards, and those files.
create policy leave_requests_select_parent on public.leave_requests
  for select to authenticated using (public.is_parent_of(student_id));
create policy data_requests_select_parent on public.data_requests
  for select to authenticated using (public.is_parent_of(student_id));
create policy receipts_select_parent on public.receipts
  for select to authenticated using (public.is_parent_of(student_id));
create policy report_cards_select_parent on public.report_cards
  for select to authenticated
  using (public.is_parent_of(student_id) and exists (
    select 1 from public.exams e
    where e.id = report_cards.exam_id and e.deleted_at is null and e.results_published_at is not null));
create policy files_select_parent on public.files
  for select to authenticated
  using (
    deleted_at is null and status = 'ready'
    and ((area = 'receipt' and exists (
            select 1 from public.receipts r
            where r.file_id = files.id and public.is_parent_of(r.student_id)))
         or (area = 'report_card' and exists (
            select 1 from public.report_cards rc
            join public.exams e on e.id = rc.exam_id
            where rc.file_id = files.id and public.is_parent_of(rc.student_id)
              and e.results_published_at is not null and e.deleted_at is null)))
  );

-- ---------------------------------------------------------------------
-- 4. Parent reads
-- ---------------------------------------------------------------------

-- The caller's children, oldest link first.
create or replace function public.my_children()
returns table (
  student_id uuid,
  full_name text,
  admission_no text,
  relation text,
  branch_name text,
  class_name text,
  batch_name text
)
language sql
stable
security definer
set search_path = ''
as $$
  select s.id, p.full_name, s.admission_no, l.relation, b.name, c.name, bt.name
  from public.parent_links l
  join public.students s on s.id = l.student_id
  join public.profiles p on p.id = s.id
  join public.branches b on b.id = s.branch_id
  left join public.enrolments e on e.student_id = s.id and e.status = 'active'
  left join public.batches bt on bt.id = e.batch_id
  left join public.classes c on c.id = bt.class_id
  where public.my_role() = 'parent'
    and l.parent_id = public.current_user_id()
    and p.is_active and p.deleted_at is null
  order by l.created_at, p.full_name;
$$;

revoke execute on function public.my_children() from public, anon;
grant execute on function public.my_children() to authenticated;

-- A child's lectures between two days (IST), with the child's mark.
create or replace function public.child_lectures(p_student uuid, p_from date, p_to date)
returns table (
  lecture_id uuid,
  starts_at timestamptz,
  ends_at timestamptz,
  subject_name text,
  teacher_name text,
  room_name text,
  is_online boolean,
  status text,
  attendance text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_parent_of(p_student) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 31 then
    raise exception 'Choose at most a month' using errcode = 'check_violation', hint = 'range_too_long';
  end if;
  return query
  select l.id, l.starts_at, l.ends_at, s.name, tp.full_name, r.name,
         l.meet_link is not null and l.room_id is null,
         l.status,
         coalesce(a.status, case when public.on_leave(p_student, l.starts_at) then 'on_leave' end)
  from public.enrolments e
  join public.lectures l on l.batch_id = e.batch_id
  join public.subjects s on s.id = l.subject_id
  left join public.profiles tp on tp.id = l.teacher_id
  left join public.rooms r on r.id = l.room_id
  left join public.attendance a on a.lecture_id = l.id and a.student_id = p_student
  where e.student_id = p_student
    and e.status = 'active'
    and l.starts_at >= (p_from::timestamp at time zone 'Asia/Kolkata')
    and l.starts_at < ((p_to + 1)::timestamp at time zone 'Asia/Kolkata')
    and not public.lecture_on_holiday(l.batch_id, l.starts_at)
  order by l.starts_at;
end;
$$;

revoke execute on function public.child_lectures(uuid, date, date) from public, anon;
grant execute on function public.child_lectures(uuid, date, date) to authenticated;

-- Published announcements that reach this child, newest first.
create or replace function public.child_updates(p_student uuid, p_limit int default 20)
returns table (
  id uuid,
  title text,
  body text,
  published_at timestamptz,
  author_role text,
  author_name text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_parent_of(p_student) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  return query
  select a.id, a.title, a.body, a.published_at, ap.role, ap.full_name
  from public.announcements a
  left join public.profiles ap on ap.id = a.created_by
  where a.deleted_at is null
    and a.status = 'published'
    and public.in_audience(p_student, a.branch_id, a.class_id, a.batch_id, a.audience_role)
  order by a.published_at desc nulls last
  limit least(greatest(coalesce(p_limit, 20), 1), 50);
end;
$$;

revoke execute on function public.child_updates(uuid, int) from public, anon;
grant execute on function public.child_updates(uuid, int) to authenticated;

-- One receipt of the parent's child, as the receipt page shows it.
create or replace function public.child_receipt(p_receipt uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_student uuid;
  v_out jsonb;
begin
  select r.student_id into v_student from public.receipts r where r.id = p_receipt;
  if v_student is null or not public.is_parent_of(v_student) then
    raise exception 'Receipt not found' using errcode = 'no_data_found';
  end if;
  select jsonb_build_object(
    'receipt_id', r.id,
    'number', r.number,
    'file_id', r.file_id,
    'created_at', r.created_at,
    'centre_name', ce.name,
    'branch_name', b.name,
    'branch_phone', b.phone,
    'student_name', pr.full_name,
    'admission_no', s.admission_no,
    'amount_paise', p.amount_paise,
    'mode', p.mode,
    'reference', p.reference,
    'paid_on', p.paid_on,
    'received_by', rb.full_name,
    'year_label', y.label,
    'parent_email', s.parent_email
  ) into v_out
  from public.receipts r
  join public.payments p on p.id = r.payment_id
  join public.branches b on b.id = r.branch_id
  join public.centres ce on ce.id = r.centre_id
  join public.academic_years y on y.id = r.academic_year_id
  join public.students s on s.id = r.student_id
  join public.profiles pr on pr.id = r.student_id
  left join public.profiles rb on rb.id = p.received_by
  where r.id = p_receipt;
  return v_out;
end;
$$;

revoke execute on function public.child_receipt(uuid) from public, anon;
grant execute on function public.child_receipt(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- 5. Parent writes: leave and data requests for a child
-- ---------------------------------------------------------------------

-- Lectures the child would miss on these days (the leave form's preview).
create or replace function public.child_leave_preview(p_student uuid, p_from date, p_to date)
returns table (lecture_id uuid, starts_at timestamptz, subject_name text)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_batch uuid;
begin
  if not public.is_parent_of(p_student) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 13 then
    return;
  end if;
  select e.batch_id into v_batch from public.enrolments e
  where e.student_id = p_student and e.status = 'active';

  return query
  select l.id, l.starts_at, s.name
  from public.lectures l
  join public.subjects s on s.id = l.subject_id
  where l.batch_id = v_batch
    and l.status = 'scheduled'
    and l.starts_at > now()
    and l.starts_at >= (p_from::timestamp at time zone 'Asia/Kolkata')
    and l.starts_at < ((p_to + 1)::timestamp at time zone 'Asia/Kolkata')
    and not public.lecture_on_holiday(l.batch_id, l.starts_at)
  order by l.starts_at;
end;
$$;

revoke execute on function public.child_leave_preview(uuid, date, date) from public, anon;
grant execute on function public.child_leave_preview(uuid, date, date) to authenticated;

-- The parent asks for a child's leave. Same rules as the student's own
-- request_leave(): from today, at most 14 days starting within 60 days,
-- no overlap with a waiting or approved request; the office is told.
create or replace function public.request_child_leave(
  p_student uuid, p_from date, p_to date, p_reason text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'Asia/Kolkata')::date;
  v_batch uuid;
  v_branch uuid;
  v_name text;
  v_id uuid;
  v_reason text := btrim(coalesce(p_reason, ''));
begin
  if not public.is_parent_of(p_student) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if length(v_reason) not between 3 and 300 then
    raise exception 'Write a reason' using errcode = 'check_violation', hint = 'reason_required';
  end if;
  if p_from is null or p_to is null or p_to < p_from then
    raise exception 'Choose the days' using errcode = 'check_violation', hint = 'leave_dates';
  end if;
  if p_from < v_today then
    raise exception 'Leave cannot start in the past' using errcode = 'check_violation', hint = 'leave_past';
  end if;
  if p_from > v_today + 60 or p_to - p_from > 13 then
    raise exception 'At most 14 days, starting within 60 days'
      using errcode = 'check_violation', hint = 'leave_too_long';
  end if;

  select e.batch_id, e.branch_id into v_batch, v_branch
  from public.enrolments e
  where e.student_id = p_student and e.status = 'active';
  if v_batch is null then
    raise exception 'Not in a batch' using errcode = 'check_violation', hint = 'leave_no_batch';
  end if;

  perform 1 from public.students s where s.id = p_student for update;
  if exists (
    select 1 from public.leave_requests lr
    where lr.student_id = p_student
      and lr.status in ('pending', 'approved')
      and lr.from_date <= p_to and lr.to_date >= p_from
  ) then
    raise exception 'Leave already asked for these days'
      using errcode = 'check_violation', hint = 'leave_overlap';
  end if;

  insert into public.leave_requests (student_id, batch_id, from_date, to_date, reason, requested_by)
  values (p_student, v_batch, p_from, p_to, v_reason, public.current_user_id())
  returning id into v_id;

  select p.full_name into v_name from public.profiles p where p.id = p_student;
  perform public.notify(sb.user_id, 'leave_requested', left('Leave request: ' || v_name, 120),
    left(public.leave_days(p_from, p_to) || '. ' || v_reason, 1000),
    jsonb_build_object('screen', '/staff/leave-requests?id=' || v_id),
    v_branch, false)
  from public.staff_branches sb
  join public.profiles p on p.id = sb.user_id and p.role = 'admin'
  join public.admin_permissions ap on ap.user_id = sb.user_id and ap.permission = 'academics'
  where sb.branch_id = v_branch;

  return v_id;
end;
$$;

revoke execute on function public.request_child_leave(uuid, date, date, text) from public, anon;
grant execute on function public.request_child_leave(uuid, date, date, text) to authenticated;

-- The parent takes back a child's request that is still waiting.
create or replace function public.withdraw_child_leave(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.leave_requests;
begin
  select * into v_row from public.leave_requests lr where lr.id = p_id for update;
  if not found or not public.is_parent_of(v_row.student_id) then
    raise exception 'Request not found' using errcode = 'no_data_found';
  end if;
  if v_row.status <> 'pending' then
    raise exception 'This request was already decided'
      using errcode = 'check_violation', hint = 'leave_decided';
  end if;
  update public.leave_requests set status = 'withdrawn' where id = p_id;
end;
$$;

revoke execute on function public.withdraw_child_leave(uuid) from public, anon;
grant execute on function public.withdraw_child_leave(uuid) to authenticated;

-- A parent asks the office for a copy of the data, deletion, or to
-- withdraw consent for a child. The request carries the parent's name.
create or replace function public.ask_child_data_request(p_student uuid, p_kind text, p_note text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_branch uuid;
  v_name text;
  v_parent text;
  v_id uuid;
  v_label text;
  r record;
begin
  if not public.is_parent_of(p_student) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if p_kind not in ('export', 'delete', 'withdraw_consent') then
    raise exception 'Unknown request' using errcode = 'check_violation';
  end if;
  if exists (select 1 from public.data_requests d
             where d.student_id = p_student and d.kind = p_kind and d.status = 'open') then
    raise exception 'Already asked' using errcode = 'unique_violation', hint = 'request_open';
  end if;
  select p.full_name into v_parent from public.profiles p where p.id = public.current_user_id();
  insert into public.data_requests (student_id, kind, requested_by, note)
  values (p_student, p_kind, left(btrim(v_parent), 100), nullif(btrim(coalesce(p_note, '')), ''))
  returning id, branch_id into v_id, v_branch;

  select p.full_name into v_name from public.profiles p where p.id = p_student;
  v_label := case p_kind when 'export' then 'a copy of their data'
                         when 'delete' then 'their account to be deleted'
                         else 'to withdraw consent' end;
  for r in
    select distinct p.id from public.profiles p
    where p.is_active and p.deleted_at is null
      and (p.role = 'super_admin'
           or (p.role = 'admin'
               and exists (select 1 from public.staff_branches sb
                           where sb.user_id = p.id and sb.branch_id = v_branch)
               and exists (select 1 from public.admin_permissions ap
                           where ap.user_id = p.id and ap.permission = 'accounts')))
  loop
    perform public.notify(r.id, 'data_request', 'New data request',
      v_name || '''s parent asked for ' || v_label || '.',
      jsonb_build_object('screen', '/staff/super/consent-requests'), v_branch, false);
  end loop;
  return v_id;
end;
$$;

revoke execute on function public.ask_child_data_request(uuid, text, text) from public, anon;
grant execute on function public.ask_child_data_request(uuid, text, text) to authenticated;

-- When the office decides a leave, every parent of that child is told.
create or replace function public.notify_parents_of_leave()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
begin
  select p.full_name into v_name from public.profiles p where p.id = new.student_id;
  perform public.notify(l.parent_id, 'leave_decided',
    left(case new.status when 'approved' then 'Leave approved: ' else 'Leave not approved: ' end
         || v_name, 120),
    left(public.leave_days(new.from_date, new.to_date) || '. ' || coalesce(new.call_note, ''), 1000),
    jsonb_build_object('screen', '/parent/me/leave'), new.branch_id, true)
  from public.parent_links l
  where l.student_id = new.student_id;
  return null;
end;
$$;

create trigger leave_requests_notify_parents
  after update of status on public.leave_requests
  for each row
  when (old.status = 'pending' and new.status in ('approved', 'rejected'))
  execute function public.notify_parents_of_leave();

-- ---------------------------------------------------------------------
-- 6. Office: parent logins and links (inside the student's profile)
-- ---------------------------------------------------------------------

-- Parents linked to a student, for the student's profile page.
create or replace function public.student_parents(p_student uuid)
returns table (
  parent_id uuid,
  full_name text,
  username text,
  contact_phone text,
  contact_email text,
  relation text,
  is_active boolean,
  must_change_password boolean,
  children int
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (public.my_role() = 'super_admin'
          or (public.my_role() = 'admin' and exists (
                select 1 from public.students s
                where s.id = p_student and s.branch_id = any (public.my_branches())))) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  return query
  select p.id, p.full_name, p.username, p.contact_phone, p.contact_email, l.relation,
         p.is_active, p.must_change_password,
         (select count(*)::int from public.parent_links x where x.parent_id = p.id)
  from public.parent_links l
  join public.profiles p on p.id = l.parent_id
  where l.student_id = p_student and p.deleted_at is null
  order by l.created_at;
end;
$$;

revoke execute on function public.student_parents(uuid) from public, anon;
grant execute on function public.student_parents(uuid) to authenticated;

-- Finds an existing parent login by username or phone number, to link a
-- brother or sister to the same parent. Office staff with the Accounts
-- switch and the Centre head only.
create or replace function public.find_parents(p_query text)
returns table (
  parent_id uuid,
  full_name text,
  username text,
  contact_phone text,
  children text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_q text := lower(btrim(coalesce(p_query, '')));
  v_digits text := regexp_replace(coalesce(p_query, ''), '[^0-9]', '', 'g');
begin
  if not (public.my_role() = 'super_admin' or (public.my_role() = 'admin' and public.has_perm('accounts'))) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if length(v_q) < 3 then
    return;
  end if;
  return query
  select p.id, p.full_name, p.username, p.contact_phone,
         (select string_agg(cp.full_name, ', ' order by cp.full_name)
          from public.parent_links l join public.profiles cp on cp.id = l.student_id
          where l.parent_id = p.id)
  from public.profiles p
  where p.role = 'parent' and p.deleted_at is null
    and (lower(p.username) = v_q
         or (length(v_digits) >= 6
             and right(regexp_replace(coalesce(p.contact_phone, ''), '[^0-9]', '', 'g'), 10)
                 = right(v_digits, 10)))
  order by p.full_name
  limit 10;
end;
$$;

revoke execute on function public.find_parents(text) from public, anon;
grant execute on function public.find_parents(text) to authenticated;

-- The rows of a new parent login (called by the create-parent-login Edge
-- Function as the caller, right after it made the login): profile and the
-- link to the student. Accounts switch on the student's branch needed.
create or replace function public.create_parent_rows(
  p_user_id uuid,
  p_username text,
  p_full_name text,
  p_student uuid,
  p_relation text,
  p_phone text default null,
  p_email text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_branch uuid;
  login_email text;
  login_created timestamptz;
begin
  select s.branch_id into v_branch from public.students s where s.id = p_student;
  if v_branch is null or not public.can_act('accounts', v_branch) then
    raise exception 'Not allowed' using errcode = 'insufficient_privilege';
  end if;
  if p_relation is null or p_relation not in ('mother', 'father', 'guardian') then
    raise exception 'Choose the relation' using errcode = 'check_violation', hint = 'relation';
  end if;
  select u.email, u.created_at into login_email, login_created from public.login_of(p_user_id) u;
  if login_email is null
    or login_created < now() - interval '15 minutes'
    or split_part(login_email, '@', 1) <> lower(btrim(p_username))
    or exists (select 1 from public.profiles p where p.id = p_user_id)
  then
    raise exception 'Login not found for this username' using errcode = 'no_data_found';
  end if;

  insert into public.profiles (id, role, username, full_name, must_change_password, contact_phone, contact_email)
  values (p_user_id, 'parent', btrim(p_username), btrim(p_full_name), true,
          nullif(btrim(coalesce(p_phone, '')), ''), nullif(lower(btrim(coalesce(p_email, ''))), ''));
  insert into public.parent_links (parent_id, student_id, relation, created_by)
  values (p_user_id, p_student, p_relation, public.current_user_id());
  return jsonb_build_object('user_id', p_user_id);
end;
$$;

revoke execute on function public.create_parent_rows(uuid, text, text, uuid, text, text, text) from public, anon;
grant execute on function public.create_parent_rows(uuid, text, text, uuid, text, text, text) to authenticated;

-- The login (auth.users) behind a new profile, for create_parent_rows():
-- app_definer may not read the auth schema.
create or replace function public.login_of(p_user uuid)
returns table (email text, created_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select u.email::text, u.created_at from auth.users u where u.id = p_user;
$$;

revoke execute on function public.login_of(uuid) from public, anon, authenticated;
grant execute on function public.login_of(uuid) to app_definer;
insert into internal.cross_centre_functions values ('public.login_of(uuid)'::regprocedure);

-- Links an existing parent login to another student (a brother or sister).
create or replace function public.link_parent(p_parent uuid, p_student uuid, p_relation text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_branch uuid;
begin
  select s.branch_id into v_branch from public.students s where s.id = p_student;
  if v_branch is null or not public.can_act('accounts', v_branch) then
    raise exception 'Not allowed' using errcode = 'insufficient_privilege';
  end if;
  if p_relation is null or p_relation not in ('mother', 'father', 'guardian') then
    raise exception 'Choose the relation' using errcode = 'check_violation', hint = 'relation';
  end if;
  if not exists (select 1 from public.profiles p
                 where p.id = p_parent and p.role = 'parent' and p.deleted_at is null) then
    raise exception 'Parent not found' using errcode = 'no_data_found';
  end if;
  if exists (select 1 from public.parent_links l where l.parent_id = p_parent and l.student_id = p_student) then
    raise exception 'Already linked' using errcode = 'unique_violation', hint = 'already_linked';
  end if;
  insert into public.parent_links (parent_id, student_id, relation, created_by)
  values (p_parent, p_student, p_relation, public.current_user_id());
  -- A parent whose last child was unlinked earlier can sign in again.
  update public.profiles set is_active = true where id = p_parent and not is_active;
end;
$$;

revoke execute on function public.link_parent(uuid, uuid, text) from public, anon;
grant execute on function public.link_parent(uuid, uuid, text) to authenticated;

-- Removes a link. A parent left with no children cannot sign in until a
-- child is linked again.
create or replace function public.unlink_parent(p_parent uuid, p_student uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_branch uuid;
begin
  select s.branch_id into v_branch from public.students s where s.id = p_student;
  if v_branch is null or not public.can_act('accounts', v_branch) then
    raise exception 'Not allowed' using errcode = 'insufficient_privilege';
  end if;
  delete from public.parent_links l where l.parent_id = p_parent and l.student_id = p_student;
  if not found then
    raise exception 'Not linked' using errcode = 'no_data_found';
  end if;
  if not exists (select 1 from public.parent_links l where l.parent_id = p_parent) then
    update public.profiles set is_active = false where id = p_parent and role = 'parent';
  end if;
end;
$$;

revoke execute on function public.unlink_parent(uuid, uuid) from public, anon;
grant execute on function public.unlink_parent(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------
-- 7. Chat (M4): a parent's children, for who a parent may message
-- ---------------------------------------------------------------------

-- Replaces chat's stub (same signature): the parent's linked children whose
-- accounts are in use. An internal helper of the chat functions.
create or replace function public.chat_parent_children(p_parent uuid)
returns uuid[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(array_agg(l.student_id order by l.created_at), '{}'::uuid[])
  from public.parent_links l
  join public.profiles sp on sp.id = l.student_id
  where l.parent_id = p_parent
    and sp.is_active and sp.deleted_at is null;
$$;

revoke execute on function public.chat_parent_children(uuid) from public, anon, authenticated;
grant execute on function public.chat_parent_children(uuid) to app_definer;

select public.adopt_definer_functions();
