# S02 Tenancy (one database for every centre)

SaaS plan unit S02 (2026-12-24). Migrations `20261209000000_default_privileges.sql`,
`20261224000100_tenancy.sql`, `20261224000300_tenant_helper.sql`,
`20261224000400_api_role_table_rights.sql`. Tests `57_tenancy`.

## Rules

- **Centre:** `public.centres` is the tenant (code, name, kind solo or
  institute, status trial/active/past_due/cancelled/closed, plan, billing
  cycle, trial and period end, student and branch limits, owner contact,
  city, brand colours). `public.platform_staff` is the company team
  (owner, support, sales, billing).
- **Every other public table** has `centre_id not null` with default
  `centre_default()`, an index, and a `zz_fill_centre_id` BEFORE INSERT
  trigger. The trigger takes the centre from the first parent row that is
  set (branch first, then each single-column foreign key), else the
  `app.centre_id` setting, the caller's centre, or, for backend jobs only,
  the only centre. A row naming another centre than its parent is refused
  (42501).
- **Isolation:** a RESTRICTIVE policy `centre_isolation` on every tenant
  table: `centre_id = my_centre() or is_backend()`. `is_backend()` is true
  with no JWT (cron, migrations) or the service role.
- **Definer functions** are owned by the role `app_definer` (no bypass
  RLS), so the restrictive policy scopes them too. Helpers that read only
  the caller's own rows or touch auth, net or vault stay owned by
  postgres and are listed in `internal.cross_centre_functions`. Every
  migration that adds definer functions ends with
  `select public.adopt_definer_functions();`.
- **New tenant tables:** `select internal.tenant_table('public.x');`.
- **Per-centre unique keys:** branch code, username, admission number,
  year label and one current year, board and medium names, receipt
  number, app_settings (centre_id, key), org_branding (centre_id).
- **Grants:** no default grants for the API roles (hosted projects grant
  everything by default); every object is granted explicitly. The API
  roles have no TRUNCATE, REFERENCES, TRIGGER or MAINTAIN on app tables.
- `my_branches()` for a Centre head is the branches of `my_centre()`.

## Tests

- `57_tenancy` (24): fill from parent, refuse mismatch, isolation for
  every role, definer functions scoped, per-centre uniques, backend sees
  all.

## Decisions

- Shared schema with `centre_id` (not a schema or project per centre):
  cheapest to run and the old app's RLS ports with one extra policy.
- `app_definer` owns definer functions instead of rewriting each to
  filter by centre: one place enforces isolation.
- `app_definer` gets EXECUTE only on extension functions postgres may
  pass on (hosted keeps some, such as `apply_pg_net_grants`, for
  supabase_admin alone).
