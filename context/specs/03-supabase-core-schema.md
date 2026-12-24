# Unit 03: Supabase + core schema

## Goal

The first database tables with RLS, the access helpers every later
policy uses, the insert-only audit log, client settings, a seed with two
branches and one user per role, pgTAP tests, and generated types.

## Design

- **Hosted, not local (decided 2026-12-09).** Docker is not installed on
  the dev machine, so the owner chose to run migrations and tests
  against the staging Supabase project instead of `supabase start`.
  pgTAP test files run inside `begin … rollback`, so they leave no data.
  The `db:*` scripts pass `--remote` (Supabase CLI v3 targets local by
  default). Switch to local Docker later without changing any SQL.
- **Test runner without Docker.** `supabase test db` needs Docker even
  for a remote project (it runs pg_prove in a container), so
  `npm run db:test` runs `scripts/db-test.mjs`: each test file goes
  through `supabase db query --remote --file`, every pgTAP line is
  collected in a temp table, and the file ends by raising an error that
  carries `ran=N failed=M` plus the failing lines. The error forces a
  rollback. A file passes only if it ran exactly `plan(n)` tests and none
  failed.
- **Tables:** `branches` (unique 4-letter `code`), `academic_years`
  (June to May, at most one current), `profiles` (one per login, role,
  lower-case username, `is_active`, `must_change_password`,
  `deleted_at`), `staff_branches` (Admins exactly one branch, Teachers
  many; enforced by trigger), `admin_permissions` (one row per switch
  that is on: fees, teacher_pay, accounts, academics, enquiries,
  reports, announcements), `audit_log`, `app_settings` (key → jsonb).
- **Not branch-scoped, on purpose:** `academic_years` (shared by all
  branches), `profiles` (a teacher works in several branches; a
  student's branch comes from the enrolment in Unit 10), `app_settings`
  (one database per client).
- **Helpers:** `current_user_id()` (wraps `auth.uid()`), `my_role()`,
  `my_branches()`, `has_perm(text)`; `stable security definer`, empty
  `search_path`. A deactivated or deleted user has no role, so every
  policy denies them.
- **RLS:** anon has no privileges on any table. SuperAdmin reads all and
  writes branches, academic years, admin switches and settings. Admin
  reads their branch, its staff, their own switches. Teacher reads their
  branches and own profile. Student reads own profile, academic years
  and settings (their branch arrives with enrolments in Unit 10). No
  client writes to `profiles` or `staff_branches`: accounts are made by
  Edge Functions (Unit 10) with the service role.
- **Audit:** `audit_row()` trigger (security definer) on every table
  records actor, table, row id, action, branch id, before and after.
  Nobody, including the service role, can insert, update or delete
  audit rows directly; only SuperAdmin reads them for now.
- **Seed (`supabase/seed.sql`):** branches PUNE and KOTH, year 2026-27,
  users `demo.owner26` (SuperAdmin), `priya.kulkarni26` (Admin, all
  switches), `rahul.deshmukh26` (PUNE + KOTH), `PUNE26001` (student).
  Renamed on staging 2026-12-09 to the agreed username formats. Internal login address
  `{username}@login.tuition.test` until Unit 04 sets the client's
  domain. Test password is in the seed file only. Staging only.

## Implementation

- `npm i -D -E supabase` (CLI 3.5.0), `supabase init` (generated
  `supabase/config.jsonc`; `auth.enable_signup` set to false).
- Migrations in `supabase/migrations/`: `…0100_utils`,
  `…0200_organisation`, `…0300_people`, `…0400_access_helpers`,
  `…0500_rls_core`, `…0600_audit_log`, `…0700_app_settings`,
  `…0800_api_grants`, `…0900_branch_code_four_letters` (codes changed
  from 3 to 4 letters at the owner's request, 2026-12-09),
  `…1000_username_formats` (students in capitals `PUNE26001`, staff
  lower case, unique ignoring case; owner, 2026-12-09). Replaced by `…1200_manual_usernames` the same day: usernames are
  typed by the Admin, one rule for all roles.
- Tests in `supabase/tests/database/`: schema rules, helpers, RLS per
  role (allowed and denied), audit log.
- Scripts: `db:push`, `db:seed`, `db:test` (`scripts/db-test.mjs`),
  `db:types`.
- Generated `src/types/database.types.ts` (never hand-edited).

## Owner steps (credentials stay with the owner)

1. `npx supabase login` (opens the browser). Done: the CLI was already
   logged in.
2. `npx supabase link --project-ref <staging ref>`. Done: linked to the
   "Tuition App" project without needing the database password.
3. Approve seeding staging (it creates four sign-in accounts with the
   test password from `seed.sql`). Done 2026-12-09.
4. In the Supabase dashboard (Authentication → Sign In / Providers):
   turn off "Allow new users to sign up".

## Dependencies

New dev dependency: `supabase` CLI 3.5.0. Depends on Unit 01.

## Verify when done

- [x] `npm run db:push` applies all migrations to staging (9 applied).
- [x] `npm run db:seed` loads the seed (owner approved 2026-12-09);
      running the seed SQL again changes nothing. Checked end to end
      through the Auth and REST APIs: `priya.kulkarni26` signs in and sees only
      PUNE and its staff, `PUNE26001` sees only their own profile, signed
      out gets 42501.
- [x] `npm run db:test` passes: 4 files, 76 tests (15 schema, 16
      helpers, 36 RLS per role, 9 audit). Staging checked afterwards:
      no test rows left.
- [x] `npm run db:types` writes `src/types/database.types.ts`;
      `npm run check` passes.
- [x] Every table has RLS (tested); anon reads nothing (tested).
- [x] `architecture.md` and `progress-tracker.md` updated.

## Findings (2026-12-09)

- **New Supabase projects grant nothing on new tables.** `anon`,
  `authenticated` and `service_role` had no privileges at all, so every
  query failed with 42501 before RLS was even checked. Every table now
  states its grants in a migration (`…0800_api_grants`): anon nothing,
  authenticated read plus writes only where a policy allows them,
  service_role full access except the audit log (read only). Added to
  `code-standards.md`.
- **Supabase CLI v3 targets the local stack by default**; remote
  commands need `--remote`, and hosted changes need `--yes` (or an
  interactive confirmation).
- **`supabase test db` needs Docker** even with `--remote`, hence
  `scripts/db-test.mjs`.
- **The Management API shortens long error messages** (about 1 KB), so
  the runner reports counts and failing lines only, never the full TAP
  output. An earlier version read a cut-off report as a pass; it now
  compares the count with `plan(n)`.
- **Tests must not rely on seed data.** Two RLS tests failed on an
  unseeded database until the fixture added its own academic year.
- **Staging is labelled "production"** by the CLI because it is the
  project's main branch; it is the owner's staging/demo project.
- **IDs stay UUIDs (owner asked about shorter ones, 2026-12-09).**
  `profiles.id` must equal the Supabase Auth user id (a UUID); UUIDs are
  not guessable and can be made offline without clashes. People never
  see them: they see usernames, admission numbers, branch codes and
  receipt numbers. Seed and test ids are fixed by hand only so tests can
  refer to them.
- **Academic years:** every year is kept; `is_current` only marks the
  default year, so trends and comparisons read across all years.
