-- Per-client settings and feature flags (one database per client).
-- Values are set by the onboarding script or the SuperAdmin, never by a
-- migration, so no client-specific data lives here.
--   features         {"quizzes": false, ...} copied from clients/<id>/config.ts
--   min_app_version  "1.0.0"; older apps show "Please update"

create table public.app_settings (
  key text primary key check (key ~ '^[a-z][a-z0-9_.]{0,62}$'),
  value jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles (id) on delete set null
);

comment on table public.app_settings is
  'Client-wide settings and feature flags. Not branch-scoped: one database per client.';

create index app_settings_updated_by_idx on public.app_settings (updated_by);

create trigger app_settings_set_updated_at
  before update on public.app_settings
  for each row execute function public.set_updated_at();

alter table public.app_settings enable row level security;
revoke all on table public.app_settings from anon;

create policy app_settings_select on public.app_settings
  for select to authenticated
  using (public.my_role() is not null);

create policy app_settings_insert on public.app_settings
  for insert to authenticated
  with check (public.my_role() = 'super_admin');

create policy app_settings_update on public.app_settings
  for update to authenticated
  using (public.my_role() = 'super_admin')
  with check (public.my_role() = 'super_admin');

create trigger app_settings_audit
  after insert or update or delete on public.app_settings
  for each row execute function public.audit_row('key', 'branch_id');
