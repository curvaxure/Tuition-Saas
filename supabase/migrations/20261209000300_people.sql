-- Logins, staff branch membership and admin permission switches.
-- Rows are created by Edge Functions (create-account, Unit 10), never by
-- the app directly.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete restrict,
  role text not null check (role in ('super_admin', 'admin', 'teacher', 'student')),
  -- Admission number (students) or staff code (staff), lower case.
  username text not null unique check (username ~ '^[a-z0-9][a-z0-9._-]{1,62}$'),
  full_name text not null check (length(btrim(full_name)) between 1 and 120),
  is_active boolean not null default true,
  must_change_password boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

comment on table public.profiles is
  'One row per login. Not branch-scoped: staff branches are in staff_branches, a student''s branch comes from their enrolment.';

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Which branches an Admin or Teacher works in. Admins have exactly one.
create table public.staff_branches (
  user_id uuid not null references public.profiles (id) on delete restrict,
  branch_id uuid not null references public.branches (id) on delete restrict,
  created_at timestamptz not null default now(),
  primary key (user_id, branch_id)
);

create index staff_branches_branch_id_idx on public.staff_branches (branch_id);

create or replace function public.check_staff_branch()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  member_role text;
begin
  select p.role into member_role from public.profiles p where p.id = new.user_id;

  if member_role is null or member_role not in ('admin', 'teacher') then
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

revoke execute on function public.check_staff_branch() from public, anon, authenticated;

create trigger staff_branches_check
  before insert or update on public.staff_branches
  for each row execute function public.check_staff_branch();

-- One row per switch that is on for an Admin.
create table public.admin_permissions (
  user_id uuid not null references public.profiles (id) on delete restrict,
  permission text not null check (
    permission in (
      'fees', 'teacher_pay', 'accounts', 'academics',
      'enquiries', 'reports', 'announcements'
    )
  ),
  created_at timestamptz not null default now(),
  primary key (user_id, permission)
);

create or replace function public.check_admin_permission()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.profiles p where p.id = new.user_id and p.role = 'admin'
  ) then
    raise exception 'Permission switches belong to admins only'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

revoke execute on function public.check_admin_permission() from public, anon, authenticated;

create trigger admin_permissions_check
  before insert or update on public.admin_permissions
  for each row execute function public.check_admin_permission();
