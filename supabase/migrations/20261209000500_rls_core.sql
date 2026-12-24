-- Row-level security for branches, academic years and people.
-- Signed-out users (anon) get nothing. Writes not listed here go through
-- Edge Functions with the service role.

alter table public.branches enable row level security;
alter table public.academic_years enable row level security;
alter table public.profiles enable row level security;
alter table public.staff_branches enable row level security;
alter table public.admin_permissions enable row level security;

revoke all on table
  public.branches, public.academic_years, public.profiles,
  public.staff_branches, public.admin_permissions
  from anon;

-- branches: SuperAdmin all; Admins and Teachers their own branches.
create policy branches_select on public.branches
  for select to authenticated
  using (id = any (public.my_branches()));

create policy branches_insert on public.branches
  for insert to authenticated
  with check (public.my_role() = 'super_admin');

create policy branches_update on public.branches
  for update to authenticated
  using (public.my_role() = 'super_admin')
  with check (public.my_role() = 'super_admin');

-- academic_years: every active user reads; SuperAdmin writes.
create policy academic_years_select on public.academic_years
  for select to authenticated
  using (public.my_role() is not null);

create policy academic_years_insert on public.academic_years
  for insert to authenticated
  with check (public.my_role() = 'super_admin');

create policy academic_years_update on public.academic_years
  for update to authenticated
  using (public.my_role() = 'super_admin')
  with check (public.my_role() = 'super_admin');

-- profiles: own row; SuperAdmin all; Admin the staff of their branch.
-- (Students of the branch are added with the students table, Unit 10.)
create policy profiles_select on public.profiles
  for select to authenticated
  using (
    (id = public.current_user_id() and public.my_role() is not null)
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

-- staff_branches: own rows; SuperAdmin all; Admin their branch's rows.
create policy staff_branches_select on public.staff_branches
  for select to authenticated
  using (
    (user_id = public.current_user_id() and public.my_role() is not null)
    or public.my_role() = 'super_admin'
    or (public.my_role() = 'admin' and branch_id = any (public.my_branches()))
  );

-- admin_permissions: own switches; SuperAdmin reads and sets all.
create policy admin_permissions_select on public.admin_permissions
  for select to authenticated
  using (
    (user_id = public.current_user_id() and public.my_role() is not null)
    or public.my_role() = 'super_admin'
  );

create policy admin_permissions_insert on public.admin_permissions
  for insert to authenticated
  with check (public.my_role() = 'super_admin');

create policy admin_permissions_delete on public.admin_permissions
  for delete to authenticated
  using (public.my_role() = 'super_admin');
