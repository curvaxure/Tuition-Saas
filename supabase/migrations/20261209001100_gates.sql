-- First-login gates (Unit 05): forced password change, then parent
-- consent for students. Enforced here as well as in app routing
-- (architecture invariant 8).
--
-- my_role() now returns null until the user has passed both gates, so
-- every policy built on my_role(), my_branches() or has_perm() denies a
-- gated user by default, including policies added by later units.
-- Only the few things the gate screens themselves need use
-- my_account_role(): own profile, settings, policy text, own consents.

-- 1. Privacy policy versions. The text is the same for every client;
--    the app replaces {centre} with the client's name. A new version is
--    added by a migration and made current, which asks every student
--    for consent again at next sign-in.
create table public.policy_versions (
  id uuid primary key default gen_random_uuid(),
  version integer not null unique check (version > 0),
  title text not null check (length(btrim(title)) between 1 and 120),
  -- [{"heading": "...", "body": "..."}, ...]
  sections jsonb not null check (jsonb_typeof(sections) = 'array' and jsonb_array_length(sections) > 0),
  published_at timestamptz not null default now(),
  is_current boolean not null default false,
  created_at timestamptz not null default now()
);

comment on table public.policy_versions is
  'Privacy policy shown on the consent screen. Not branch-scoped: one policy per client database.';

create unique index policy_versions_one_current_idx on public.policy_versions (is_current) where is_current;

-- 2. Consents. In-app consent comes only through give_consent(); paper
--    consent at admission is recorded by the create-account function
--    (Unit 10) with the service role.
create table public.consents (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles (id) on delete restrict,
  policy_version_id uuid not null references public.policy_versions (id) on delete restrict,
  method text not null check (method in ('app', 'paper')),
  given_by_name text not null check (length(btrim(given_by_name)) between 2 and 100),
  relation text not null check (relation in ('mother', 'father', 'guardian')),
  paper_form_no text check (length(btrim(paper_form_no)) between 1 and 40),
  device text check (length(device) <= 200),
  given_at timestamptz not null default now(),
  withdrawn_at timestamptz,
  recorded_by uuid references public.profiles (id) on delete restrict,
  constraint consents_paper_form_no check ((method = 'paper') = (paper_form_no is not null))
);

comment on table public.consents is
  'Parent consent per student and policy version (DPDP). Not branch-scoped: belongs to the student; Admin access arrives with enrolments (Unit 10).';

create unique index consents_one_live_idx
  on public.consents (student_id, policy_version_id, method) where withdrawn_at is null;
create index consents_policy_version_id_idx on public.consents (policy_version_id);
create index consents_recorded_by_idx on public.consents (recorded_by);

-- 3. Helpers.
-- Role of an active, not deleted account, gates ignored.
create or replace function public.my_account_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select p.role
  from public.profiles p
  where p.id = public.current_user_id()
    and p.is_active
    and p.deleted_at is null;
$$;

-- Which gate the user must pass next: 'change_password', 'consent' or
-- 'ok'. Null when the account cannot be used at all.
create or replace function public.my_gate()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when p.must_change_password then 'change_password'
    when p.role = 'student' and not exists (
      select 1
      from public.consents c
      join public.policy_versions v on v.id = c.policy_version_id
      where c.student_id = p.id
        and v.is_current
        and c.method = 'app'
        and c.withdrawn_at is null
    ) then 'consent'
    else 'ok'
  end
  from public.profiles p
  where p.id = public.current_user_id()
    and p.is_active
    and p.deleted_at is null;
$$;

create or replace function public.my_gate_ok()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.my_gate() = 'ok', false);
$$;

-- Same signature as before, so every existing policy is now gated.
create or replace function public.my_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select public.my_account_role() where public.my_gate_ok();
$$;

revoke execute on function
  public.my_account_role(), public.my_gate(), public.my_gate_ok()
  from public, anon;
grant execute on function
  public.my_account_role(), public.my_gate(), public.my_gate_ok()
  to authenticated;

-- 4. Policies the gate screens need: these use my_account_role().
drop policy profiles_select on public.profiles;
create policy profiles_select on public.profiles
  for select to authenticated
  using (
    (id = public.current_user_id() and public.my_account_role() is not null)
    or public.my_role() = 'super_admin'
    or (
      public.my_role() = 'admin'
      and deleted_at is null
      and exists (
        select 1 from public.staff_branches sb
        where sb.user_id = profiles.id
          and sb.branch_id = any (public.my_branches())
      )
    )
  );

drop policy app_settings_select on public.app_settings;
create policy app_settings_select on public.app_settings
  for select to authenticated
  using (public.my_account_role() is not null);

alter table public.policy_versions enable row level security;
alter table public.consents enable row level security;
revoke all on table public.policy_versions, public.consents from anon;

create policy policy_versions_select on public.policy_versions
  for select to authenticated
  using (public.my_account_role() is not null);

create policy consents_select on public.consents
  for select to authenticated
  using (
    (student_id = public.current_user_id() and public.my_account_role() is not null)
    or public.my_role() = 'super_admin'
  );

-- Writes: none for authenticated (give_consent() below); Edge Functions
-- use the service role.
grant select on table public.policy_versions, public.consents to authenticated;
grant select, insert, update on table public.policy_versions, public.consents to service_role;

-- 5. In-app consent. Everything except the parent's name, relation and
--    device is set here, so a client cannot backdate or fake a consent.
create or replace function public.give_consent(
  p_policy_version_id uuid,
  p_given_by_name text,
  p_relation text,
  p_device text
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if public.my_gate() is distinct from 'consent' then
    raise exception 'consent is not expected from this user' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.policy_versions v
    where v.id = p_policy_version_id and v.is_current
  ) then
    raise exception 'policy version is not current' using errcode = '23514';
  end if;

  insert into public.consents
    (student_id, policy_version_id, method, given_by_name, relation, device, recorded_by)
  values (
    public.current_user_id(),
    p_policy_version_id,
    'app',
    btrim(p_given_by_name),
    p_relation,
    left(p_device, 200),
    public.current_user_id()
  );
end;
$$;

revoke execute on function public.give_consent(uuid, text, text, text) from public, anon;
grant execute on function public.give_consent(uuid, text, text, text) to authenticated;

-- 6. Password gate: when the password in auth.users changes, the forced
--    change is done. An Admin reset (reset-password, Unit 10) sets
--    must_change_password back to true after changing the password.
create or replace function public.clear_must_change_password()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles
  set must_change_password = false
  where id = new.id and must_change_password;
  return null;
end;
$$;

revoke execute on function public.clear_must_change_password() from public, anon, authenticated;

create trigger on_auth_user_password_changed
  after update of encrypted_password on auth.users
  for each row
  when (old.encrypted_password is distinct from new.encrypted_password)
  execute function public.clear_must_change_password();

-- 7. Audit.
create trigger policy_versions_audit
  after insert or update or delete on public.policy_versions
  for each row execute function public.audit_row();

create trigger consents_audit
  after insert or update or delete on public.consents
  for each row execute function public.audit_row();

-- 8. Policy version 1 (draft: to be reviewed by a lawyer before the
--    first client goes live).
insert into public.policy_versions (version, title, sections, is_current)
values (
  1,
  'How {centre} uses your child''s data',
  $json$[
    {"heading": "What we collect",
     "body": "Your child's name, class, batch and admission number; your name, phone number and email; attendance, marks, assignments and submissions; fees and payments; and the phone's notification token so we can send alerts."},
    {"heading": "Why we collect it",
     "body": "To run classes and the timetable, record attendance and results, manage fees and receipts, and contact you about your child."},
    {"heading": "Who can see it",
     "body": "Your child's teachers, the branch admin and the centre's owner. We do not sell your data or use it for advertising."},
    {"heading": "How long we keep it",
     "body": "While your child studies with us. When an account is deleted, personal details are removed after 30 days; fee and mark records stay as the law requires."},
    {"heading": "Your choices",
     "body": "You can ask the centre at any time to see a copy of the data, correct it, or withdraw consent and delete the account. Withdrawing consent stops the app for your child."}
  ]$json$::jsonb,
  true
);
