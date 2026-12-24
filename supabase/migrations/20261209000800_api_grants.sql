-- Table privileges for the API roles. New Supabase projects no longer
-- grant anon / authenticated / service_role anything on new tables, so
-- every table states its grants explicitly. RLS still decides which rows.
--   anon           nothing
--   authenticated  read; write only where a policy allows it
--   service_role   Edge Functions; full access except the audit log

grant select on table
  public.branches, public.academic_years, public.profiles,
  public.staff_branches, public.admin_permissions, public.audit_log,
  public.app_settings
  to authenticated;

grant insert, update on table
  public.branches, public.academic_years, public.app_settings
  to authenticated;

grant insert, delete on table public.admin_permissions to authenticated;

grant select, insert, update, delete on table
  public.branches, public.academic_years, public.profiles,
  public.staff_branches, public.admin_permissions, public.app_settings
  to service_role;

grant select on table public.audit_log to service_role;
