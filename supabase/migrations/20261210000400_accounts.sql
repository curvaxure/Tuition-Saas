-- Unit 10 (part 1): accounts. Students, teachers, enrolments and data
-- requests, and the SQL functions behind account work.
--
-- Who may manage whom (owner, 2026-12-10): an Admin with the Accounts
-- switch manages students of their branch and teachers who work in their
-- branch (delete only when the teacher works in no other branch); Admins
-- are managed only by the SuperAdmin; nobody manages themselves here.
--
-- Changes to Supabase Auth (new login, new password, new login address)
-- are made by Edge Functions with the service role (part 2). They call
-- these functions with the signed-in Admin's token, so the permission
-- checks run here and the audit log names the Admin.

-- 1. Staff contact details (students' are in students) and anonymisation.
alter table public.profiles
  add column contact_email text check (
    contact_email is null
    or (length(contact_email) <= 254 and contact_email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$')
  ),
  add column contact_phone text check (contact_phone is null or contact_phone ~ '^\+?[0-9 ]{6,20}$'),
  add column anonymised_at timestamptz;

-- 2. Students. branch_id is the current branch (a transfer changes it).
create table public.students (
  id uuid primary key references public.profiles (id) on delete restrict,
  branch_id uuid not null references public.branches (id) on delete restrict,
  -- Branch code + 2-digit admission year + serial (PUNE26001), generated.
  admission_no text not null unique check (admission_no ~ '^[A-Z]{4}[0-9]{5,}$'),
  admitted_on date not null default current_date,
  parent_name text check (parent_name is null or length(btrim(parent_name)) between 2 and 100),
  parent_phone text check (parent_phone is null or parent_phone ~ '^\+?[0-9 ]{6,20}$'),
  parent_email text check (
    parent_email is null
    or (length(parent_email) <= 254 and parent_email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$')
  ),
  student_phone text check (student_phone is null or student_phone ~ '^\+?[0-9 ]{6,20}$'),
  date_of_birth date check (date_of_birth is null or date_of_birth > '1900-01-01'),
  address text check (address is null or length(btrim(address)) between 1 and 300),
  school_name text check (school_name is null or length(btrim(school_name)) between 1 and 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.students is
  'Student details. Optional fields are cleared when a deleted student is anonymised.';

create index students_branch_id_idx on public.students (branch_id);

create trigger students_set_updated_at
  before update on public.students
  for each row execute function public.set_updated_at();

-- Running admission serial per branch and admission year. Read and
-- written only by next_admission_no().
create table public.admission_counters (
  branch_id uuid not null references public.branches (id) on delete restrict,
  year_2 smallint not null check (year_2 between 0 and 99),
  last_serial integer not null check (last_serial > 0),
  primary key (branch_id, year_2)
);

-- 3. Teachers: pay model and rate (paise), and the subjects they teach.
create table public.teachers (
  id uuid primary key references public.profiles (id) on delete restrict,
  pay_model text not null default 'fixed_monthly'
    check (pay_model in ('fixed_monthly', 'per_lecture', 'per_hour')),
  rate_paise bigint not null default 0 check (rate_paise >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.teachers is
  'Teacher pay model and rate. Not branch-scoped: a teacher works in several branches (staff_branches).';

create trigger teachers_set_updated_at
  before update on public.teachers
  for each row execute function public.set_updated_at();

create table public.teacher_subjects (
  teacher_id uuid not null references public.teachers (id) on delete restrict,
  subject_id uuid not null references public.subjects (id) on delete restrict,
  -- Copied from the subject.
  branch_id uuid not null references public.branches (id) on delete restrict,
  created_at timestamptz not null default now(),
  primary key (teacher_id, subject_id)
);

create index teacher_subjects_subject_id_idx on public.teacher_subjects (subject_id);
create index teacher_subjects_branch_id_idx on public.teacher_subjects (branch_id);

-- The subject's branch, which must be one of the teacher's branches.
create or replace function public.check_teacher_subject()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  select s.branch_id into new.branch_id from public.subjects s where s.id = new.subject_id;
  if not found then
    raise exception 'Subject not found' using errcode = 'foreign_key_violation';
  end if;
  if not exists (
    select 1 from public.staff_branches sb
    where sb.user_id = new.teacher_id and sb.branch_id = new.branch_id
  ) then
    raise exception 'The subject is in a branch the teacher does not work in'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

revoke execute on function public.check_teacher_subject() from public, anon, authenticated;

create trigger teacher_subjects_20_check
  before insert or update on public.teacher_subjects
  for each row execute function public.check_teacher_subject();

-- 4. Enrolments: a student in a batch for a year. One active enrolment
--    per student; promotion and transfer close it and open another.
create table public.enrolments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete restrict,
  batch_id uuid not null references public.batches (id) on delete restrict,
  -- Copied from the batch.
  branch_id uuid not null references public.branches (id) on delete restrict,
  academic_year_id uuid not null references public.academic_years (id) on delete restrict,
  status text not null default 'active'
    check (status in ('active', 'completed', 'left', 'transferred')),
  starts_on date not null default current_date,
  ends_on date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint enrolments_dates_check check (ends_on is null or ends_on >= starts_on),
  constraint enrolments_end_check check (status = 'active' or ends_on is not null)
);

create unique index enrolments_one_active_idx on public.enrolments (student_id) where status = 'active';
create index enrolments_batch_id_idx on public.enrolments (batch_id);
create index enrolments_branch_year_idx on public.enrolments (branch_id, academic_year_id);

create trigger enrolments_set_updated_at
  before update on public.enrolments
  for each row execute function public.set_updated_at();

-- The batch must be in the student's branch, and a batch never changes.
create or replace function public.check_enrolment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.batch_id is distinct from old.batch_id then
    raise exception 'The batch of an enrolment cannot change; close it and open another'
      using errcode = 'check_violation';
  end if;
  if not exists (
    select 1 from public.students s
    where s.id = new.student_id and s.branch_id = new.branch_id
  ) then
    raise exception 'The batch is not in the student''s branch'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

revoke execute on function public.check_enrolment() from public, anon, authenticated;

create trigger enrolments_10_scope
  before insert or update on public.enrolments
  for each row execute function public.set_batch_scope();
create trigger enrolments_20_check
  before insert or update on public.enrolments
  for each row execute function public.check_enrolment();
create trigger enrolments_30_past_year
  before insert or update or delete on public.enrolments
  for each row execute function public.guard_past_year();

-- 5. Data requests (DPDP): export, delete or consent withdrawal asked for
--    by a parent and handled by an Admin in the MVP.
create table public.data_requests (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete restrict,
  -- Copied from the student.
  branch_id uuid not null references public.branches (id) on delete restrict,
  kind text not null check (kind in ('export', 'delete', 'withdraw_consent')),
  status text not null default 'open' check (status in ('open', 'done', 'rejected')),
  requested_by text not null check (length(btrim(requested_by)) between 2 and 100),
  received_on date not null default current_date,
  note text check (note is null or length(note) <= 500),
  handled_by uuid references public.profiles (id) on delete restrict,
  handled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint data_requests_handled_check check ((status = 'open') = (handled_at is null))
);

create index data_requests_branch_status_idx on public.data_requests (branch_id, status);
create index data_requests_student_id_idx on public.data_requests (student_id);

create trigger data_requests_set_updated_at
  before update on public.data_requests
  for each row execute function public.set_updated_at();

create or replace function public.set_student_branch()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    select s.branch_id into new.branch_id from public.students s where s.id = new.student_id;
    if not found then
      raise exception 'Student not found' using errcode = 'foreign_key_violation';
    end if;
  elsif new.branch_id is distinct from old.branch_id or new.student_id is distinct from old.student_id then
    raise exception 'The student of a data request cannot change' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

revoke execute on function public.set_student_branch() from public, anon, authenticated;

create trigger data_requests_10_scope
  before insert or update on public.data_requests
  for each row execute function public.set_student_branch();

-- 6. Who may manage a person. p_action 'edit' (reset password, rename,
--    deactivate, change details) or 'delete' (delete and restore).
create or replace function public.can_manage_person(p_user uuid, p_action text default 'edit')
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select case
      when p.id = public.current_user_id() or p.role = 'super_admin' then false
      when public.my_role() = 'super_admin' then true
      when public.my_role() is distinct from 'admin' or not public.has_perm('accounts') then false
      when p.role = 'student' then exists (
        select 1 from public.students s
        where s.id = p.id and s.branch_id = any (public.my_branches())
      )
      when p.role = 'teacher' then
        exists (
          select 1 from public.staff_branches sb
          where sb.user_id = p.id and sb.branch_id = any (public.my_branches())
        )
        and (
          p_action <> 'delete'
          or not exists (
            select 1 from public.staff_branches sb
            where sb.user_id = p.id and not (sb.branch_id = any (public.my_branches()))
          )
        )
      else false
    end
    from public.profiles p
    where p.id = p_user
  ), false);
$$;

-- 7. Username check while the Admin types (format, then free ignoring case).
create or replace function public.username_available(p_username text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (public.my_role() = 'super_admin' or (public.my_role() = 'admin' and public.has_perm('accounts'))) then
    raise exception 'Not allowed' using errcode = 'insufficient_privilege';
  end if;
  if p_username is null or p_username !~ '^[A-Za-z0-9][A-Za-z0-9._-]{2,29}$' then
    return false;
  end if;
  return not exists (
    select 1 from public.profiles p where lower(p.username) = lower(btrim(p_username))
  );
end;
$$;

-- 8. Next admission number for a branch, from the year the batch's
--    academic year starts in.
create or replace function public.next_admission_no(p_branch uuid, p_year uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  branch_code text;
  yy smallint;
  serial integer;
begin
  select b.code into branch_code from public.branches b where b.id = p_branch;
  select (extract(year from ay.starts_on)::integer % 100)::smallint into yy
  from public.academic_years ay where ay.id = p_year;
  if branch_code is null or yy is null then
    raise exception 'Branch or academic year not found' using errcode = 'no_data_found';
  end if;

  insert into public.admission_counters as c (branch_id, year_2, last_serial)
  values (p_branch, yy, 1)
  on conflict (branch_id, year_2) do update set last_serial = c.last_serial + 1
  returning c.last_serial into serial;

  return branch_code || lpad(yy::text, 2, '0') || lpad(serial::text, 3, '0');
end;
$$;

revoke execute on function public.next_admission_no(uuid, uuid) from public, anon, authenticated;

-- 9. Account rows for a login that create-account has just made with the
--    service role. p_details (all optional unless noted):
--      contact_email, contact_phone              staff
--      permissions: text[]                       admin
--      pay_model, rate_paise, subject_ids: uuid[] teacher
--      batch_id (required), parent_name, parent_phone, parent_email,
--      student_phone, date_of_birth, address, school_name,
--      paper_consent: {given_by_name, relation, form_no}   student
--    Returns {user_id, admission_no}.
create or replace function public.create_account_rows(
  p_user_id uuid,
  p_role text,
  p_username text,
  p_full_name text,
  p_branch_ids uuid[],
  p_details jsonb default '{}'
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  login_email text;
  login_created timestamptz;
  branch uuid;
  batch record;
  admission text;
  consent jsonb := p_details -> 'paper_consent';
begin
  -- The login must be brand new, made for this username, with no profile.
  select u.email, u.created_at into login_email, login_created from auth.users u where u.id = p_user_id;
  if login_email is null
    or login_created < now() - interval '15 minutes'
    or split_part(login_email, '@', 1) <> lower(btrim(p_username))
    or exists (select 1 from public.profiles p where p.id = p_user_id)
  then
    raise exception 'Login not found for this username' using errcode = 'no_data_found';
  end if;

  if coalesce(cardinality(p_branch_ids), 0) = 0 then
    raise exception 'Pick at least one branch' using errcode = 'check_violation';
  end if;

  -- Permission: SuperAdmin anything but a SuperAdmin; an Admin with the
  -- Accounts switch, students and teachers of their own branch only.
  if p_role = 'super_admin'
    or (p_role = 'admin' and public.my_role() is distinct from 'super_admin')
  then
    raise exception 'Not allowed' using errcode = 'insufficient_privilege';
  end if;
  foreach branch in array p_branch_ids loop
    if not public.can_act('accounts', branch) then
      raise exception 'Not allowed' using errcode = 'insufficient_privilege';
    end if;
  end loop;
  if p_role in ('admin', 'student') and cardinality(p_branch_ids) <> 1 then
    raise exception 'An admin or student belongs to exactly one branch' using errcode = 'check_violation';
  end if;

  insert into public.profiles (id, role, username, full_name, must_change_password, contact_email, contact_phone)
  values (
    p_user_id, p_role, btrim(p_username), btrim(p_full_name), true,
    nullif(btrim(p_details ->> 'contact_email'), ''),
    nullif(btrim(p_details ->> 'contact_phone'), '')
  );

  if p_role in ('admin', 'teacher') then
    insert into public.staff_branches (user_id, branch_id)
    select p_user_id, b from unnest(p_branch_ids) as b;
  end if;

  if p_role = 'admin' then
    insert into public.admin_permissions (user_id, permission)
    select p_user_id, perm
    from jsonb_array_elements_text(coalesce(p_details -> 'permissions', '[]')) as perm;
  end if;

  if p_role = 'teacher' then
    insert into public.teachers (id, pay_model, rate_paise)
    values (
      p_user_id,
      coalesce(p_details ->> 'pay_model', 'fixed_monthly'),
      coalesce((p_details ->> 'rate_paise')::bigint, 0)
    );
    insert into public.teacher_subjects (teacher_id, subject_id)
    select p_user_id, s::uuid
    from jsonb_array_elements_text(coalesce(p_details -> 'subject_ids', '[]')) as s;
  end if;

  if p_role = 'student' then
    select bt.id, bt.branch_id, bt.academic_year_id into batch
    from public.batches bt
    where bt.id = (p_details ->> 'batch_id')::uuid and bt.is_active;
    if batch.id is null or batch.branch_id <> p_branch_ids[1] then
      raise exception 'Pick an active batch of the branch' using errcode = 'check_violation';
    end if;

    admission := public.next_admission_no(batch.branch_id, batch.academic_year_id);
    insert into public.students (
      id, branch_id, admission_no, parent_name, parent_phone, parent_email,
      student_phone, date_of_birth, address, school_name
    ) values (
      p_user_id, batch.branch_id, admission,
      nullif(btrim(p_details ->> 'parent_name'), ''),
      nullif(btrim(p_details ->> 'parent_phone'), ''),
      nullif(lower(btrim(p_details ->> 'parent_email')), ''),
      nullif(btrim(p_details ->> 'student_phone'), ''),
      (nullif(p_details ->> 'date_of_birth', ''))::date,
      nullif(btrim(p_details ->> 'address'), ''),
      nullif(btrim(p_details ->> 'school_name'), '')
    );
    insert into public.enrolments (student_id, batch_id) values (p_user_id, batch.id);

    if consent is not null then
      insert into public.consents (
        student_id, policy_version_id, method, given_by_name, relation, paper_form_no, recorded_by
      )
      select p_user_id, v.id, 'paper', btrim(consent ->> 'given_by_name'), consent ->> 'relation',
             btrim(consent ->> 'form_no'), public.current_user_id()
      from public.policy_versions v
      where v.is_current;
    end if;
  end if;

  return jsonb_build_object('user_id', p_user_id, 'admission_no', admission);
end;
$$;

-- 10. After reset-password set a new password with the service role, the
--     person must change it at next sign-in (the auth trigger has just
--     cleared the flag).
create or replace function public.require_password_change(p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.can_manage_person(p_user, 'edit') then
    raise exception 'Not allowed' using errcode = 'insufficient_privilege';
  end if;
  update public.profiles set must_change_password = true where id = p_user;
end;
$$;

-- 11. Username change: change-username checks with this, changes the
--     login address with the service role, then calls it to store the
--     new username.
create or replace function public.rename_person(p_user uuid, p_username text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.can_manage_person(p_user, 'edit') then
    raise exception 'Not allowed' using errcode = 'insufficient_privilege';
  end if;
  if p_username is null or p_username !~ '^[A-Za-z0-9][A-Za-z0-9._-]{2,29}$' then
    raise exception 'Username format' using errcode = 'check_violation';
  end if;
  update public.profiles set username = btrim(p_username) where id = p_user;
end;
$$;

-- 12. Deactivate (blocks sign-in: my_gate() and my_role() return null)
--     and reactivate.
create or replace function public.set_person_active(p_user uuid, p_active boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.can_manage_person(p_user, 'edit') then
    raise exception 'Not allowed' using errcode = 'insufficient_privilege';
  end if;
  update public.profiles set is_active = p_active where id = p_user and deleted_at is null;
  if not found then
    raise exception 'Person not found' using errcode = 'no_data_found';
  end if;
end;
$$;

-- 13. Delete (hidden, undo for 30 days) and restore.
create or replace function public.delete_person(p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.can_manage_person(p_user, 'delete') then
    raise exception 'Not allowed' using errcode = 'insufficient_privilege';
  end if;
  update public.profiles set deleted_at = now() where id = p_user and deleted_at is null;
  if not found then
    raise exception 'Person not found' using errcode = 'no_data_found';
  end if;
end;
$$;

create or replace function public.restore_person(p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.can_manage_person(p_user, 'delete') then
    raise exception 'Not allowed' using errcode = 'insufficient_privilege';
  end if;
  update public.profiles set deleted_at = null
  where id = p_user
    and deleted_at > now() - interval '30 days'
    and anonymised_at is null;
  if not found then
    raise exception 'Nothing to restore' using errcode = 'no_data_found';
  end if;
end;
$$;

-- 14. Anonymise a person deleted more than 30 days ago: name, contacts
--     and student details go; fee, attendance and mark rows stay. The
--     username and login address become "former-…", so they are free
--     again. Run daily by pg_cron; never by hand.
create or replace function public.anonymise_person(p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  person record;
  former text;
  label text;
begin
  select p.id, p.role into person
  from public.profiles p
  where p.id = p_user
    and p.deleted_at < now() - interval '30 days'
    and p.anonymised_at is null
  for update;
  if not found then
    return;
  end if;

  former := 'former-' || left(replace(p_user::text, '-', ''), 12);
  label := case person.role when 'student' then 'student' when 'teacher' then 'teacher' else 'staff member' end;

  update public.profiles set
    username = former,
    full_name = 'Former ' || label || ' #' || lpad((abs(hashtext(p_user::text)) % 10000)::text, 4, '0'),
    contact_email = null,
    contact_phone = null,
    is_active = false,
    anonymised_at = now()
  where id = p_user;

  update public.students set
    parent_name = null, parent_phone = null, parent_email = null, student_phone = null,
    date_of_birth = null, address = null, school_name = null
  where id = p_user;

  update public.consents set given_by_name = 'Removed', device = null where student_id = p_user;

  -- The login can no longer be used: new address, no sessions.
  update auth.users set
    email = former || '@' || split_part(email, '@', 2),
    raw_user_meta_data = '{}'::jsonb,
    -- Supabase Auth cannot read 'infinity'; a century is the same here.
    banned_until = now() + interval '100 years'
  where id = p_user;
  update auth.identities set
    identity_data = jsonb_build_object('sub', p_user::text, 'email', former || '@' || split_part(identity_data ->> 'email', '@', 2))
  where user_id = p_user;
  delete from auth.sessions where user_id = p_user;
end;
$$;

create or replace function public.anonymise_due()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  person uuid;
  done integer := 0;
begin
  for person in
    select p.id from public.profiles p
    where p.deleted_at < now() - interval '30 days' and p.anonymised_at is null
  loop
    perform public.anonymise_person(person);
    done := done + 1;
  end loop;
  return done;
end;
$$;

revoke execute on function public.anonymise_person(uuid), public.anonymise_due() from public, anon, authenticated;

revoke execute on function
  public.can_manage_person(uuid, text), public.username_available(text),
  public.create_account_rows(uuid, text, text, text, uuid[], jsonb),
  public.require_password_change(uuid), public.rename_person(uuid, text),
  public.set_person_active(uuid, boolean), public.delete_person(uuid), public.restore_person(uuid)
  from public, anon;
grant execute on function
  public.can_manage_person(uuid, text), public.username_available(text),
  public.create_account_rows(uuid, text, text, text, uuid[], jsonb),
  public.require_password_change(uuid), public.rename_person(uuid, text),
  public.set_person_active(uuid, boolean), public.delete_person(uuid), public.restore_person(uuid)
  to authenticated;

-- Daily at 02:30 India time (21:00 UTC).
create extension if not exists pg_cron;
do $$
begin
  perform cron.schedule('anonymise-deleted-people', '0 21 * * *', 'select public.anonymise_due()');
end
$$;

-- 15. Row-level security.
alter table public.students enable row level security;
alter table public.admission_counters enable row level security;
alter table public.teachers enable row level security;
alter table public.teacher_subjects enable row level security;
alter table public.enrolments enable row level security;
alter table public.data_requests enable row level security;
revoke all on table
  public.students, public.admission_counters, public.teachers,
  public.teacher_subjects, public.enrolments, public.data_requests
  from anon;

-- Profiles: Admins also see the students of their branch, and with the
-- Accounts switch the deleted people they can still restore.
drop policy profiles_select on public.profiles;
create policy profiles_select on public.profiles
  for select to authenticated
  using (
    (id = public.current_user_id() and public.my_account_role() is not null)
    or public.my_role() = 'super_admin'
    or (
      public.my_role() = 'admin'
      and (deleted_at is null or public.has_perm('accounts'))
      and (
        exists (
          select 1 from public.staff_branches sb
          where sb.user_id = profiles.id and sb.branch_id = any (public.my_branches())
        )
        or exists (
          select 1 from public.students s
          where s.id = profiles.id and s.branch_id = any (public.my_branches())
        )
      )
    )
  );

-- Students: the student; SuperAdmin; Admins of the branch. (Teachers get
-- the names they need with lectures and attendance, Units 13-16.)
create policy students_select on public.students
  for select to authenticated
  using (
    (id = public.current_user_id() and public.my_role() is not null)
    or public.my_role() = 'super_admin'
    or (public.my_role() = 'admin' and branch_id = any (public.my_branches()))
  );

create policy students_update on public.students
  for update to authenticated
  using (public.can_act('accounts', branch_id))
  with check (public.can_act('accounts', branch_id));

-- Teachers: the teacher; SuperAdmin; Admins of a branch the teacher works
-- in who have the Accounts or Teacher pay switch (the rate is money).
create policy teachers_select on public.teachers
  for select to authenticated
  using (
    (id = public.current_user_id() and public.my_role() is not null)
    or public.my_role() = 'super_admin'
    or (
      public.my_role() = 'admin'
      and (public.has_perm('accounts') or public.has_perm('teacher_pay'))
      and exists (
        select 1 from public.staff_branches sb
        where sb.user_id = teachers.id and sb.branch_id = any (public.my_branches())
      )
    )
  );

create policy teachers_update on public.teachers
  for update to authenticated
  using (public.can_manage_person(id, 'edit'))
  with check (public.can_manage_person(id, 'edit'));

create policy teacher_subjects_select on public.teacher_subjects
  for select to authenticated
  using (
    (teacher_id = public.current_user_id() and public.my_role() is not null)
    or public.is_staff_of(branch_id)
  );

create policy teacher_subjects_insert on public.teacher_subjects
  for insert to authenticated
  with check (public.can_act('accounts', branch_id));

create policy teacher_subjects_delete on public.teacher_subjects
  for delete to authenticated
  using (public.can_act('accounts', branch_id));

-- Enrolments: the student; staff of the branch. Admission and changes:
-- Accounts switch.
create policy enrolments_select on public.enrolments
  for select to authenticated
  using (
    (student_id = public.current_user_id() and public.my_role() is not null)
    or public.is_staff_of(branch_id)
  );

create policy enrolments_insert on public.enrolments
  for insert to authenticated
  with check (public.can_act('accounts', branch_id));

create policy enrolments_update on public.enrolments
  for update to authenticated
  using (public.can_act('accounts', branch_id))
  with check (public.can_act('accounts', branch_id));

create policy data_requests_select on public.data_requests
  for select to authenticated
  using (public.can_act('accounts', branch_id));

create policy data_requests_insert on public.data_requests
  for insert to authenticated
  with check (public.can_act('accounts', branch_id));

create policy data_requests_update on public.data_requests
  for update to authenticated
  using (public.can_act('accounts', branch_id))
  with check (public.can_act('accounts', branch_id));

-- 16. Grants. Rows are created through create_account_rows(); Admins
--     edit details directly (RLS above), never ids, branches or numbers.
grant select on table
  public.students, public.teachers, public.teacher_subjects,
  public.enrolments, public.data_requests
  to authenticated;
grant update (
  parent_name, parent_phone, parent_email, student_phone,
  date_of_birth, address, school_name
) on table public.students to authenticated;
grant update (pay_model, rate_paise) on table public.teachers to authenticated;
grant insert, delete on table public.teacher_subjects to authenticated;
grant insert (student_id, batch_id, starts_on) on table public.enrolments to authenticated;
grant update (status, ends_on) on table public.enrolments to authenticated;
grant insert (student_id, kind, requested_by, received_on, note) on table public.data_requests to authenticated;
grant update (status, note, handled_by, handled_at) on table public.data_requests to authenticated;

grant select, insert, update, delete on table
  public.students, public.teachers, public.teacher_subjects,
  public.enrolments, public.data_requests
  to service_role;

-- 17. Audit.
create trigger students_audit after insert or update or delete on public.students
  for each row execute function public.audit_row();
create trigger teachers_audit after insert or update or delete on public.teachers
  for each row execute function public.audit_row('id', 'none');
create trigger teacher_subjects_audit after insert or update or delete on public.teacher_subjects
  for each row execute function public.audit_row('subject_id');
create trigger enrolments_audit after insert or update or delete on public.enrolments
  for each row execute function public.audit_row();
create trigger data_requests_audit after insert or update or delete on public.data_requests
  for each row execute function public.audit_row();
