# SaaS build plan (started 2026-12-24)

This repo turns the single-client Tuition-App (ported from its branch
`feat/10-accounts`, units 01-40) into a multi-centre SaaS for tuition
centres only (solo tutors to multi-branch coaching centres; not schools).

Sources of truth:
- Design canvas "Tuition SaaS product design": https://claude.ai/artifact/4bPGfKZBPHcmhpJgX7f7fK
  (owner: build every screen pixel perfect to it). Parent screens are in
  https://claude.ai/artifact/GHdybhscx16oZ8RE5wixz9 (P-*, W-P-*).
- Roles and permissions doc: https://claude.ai/artifact/RZkkLesL5LtooQVzXuwFHa
- Old repo for reference: github.com/curvaxure/Tuition-App, branch feat/10-accounts.

Owner rules: work on branch `feat/saas-build`; commit after every
reasonable change; commits authored as curvaxure with no Claude
author/co-author lines; keep these context docs up to date; parallel
agents per module are allowed (foundation first).

## Defaults proposed to the owner (owner gave full autonomy, 2026-12-24)
1. New repo from create-expo-app, code reused from Tuition-App.
2. One shared Supabase project (Mumbai); every centre isolated by RLS.
3. Sign in: centre code + username + password (login email
   `{username}@{centrecode}.login.{app-domain}`); phone OTP later.
4. Plan payments: Razorpay subscriptions, bought on the web only.
5. Parent fee payments recorded by hand in v1.
6. Chat on Supabase (Postgres + Realtime), text/photos/files, no calls.
7. Files R2, email Resend, push Expo (as before).
8. Marketing website in the same Expo web project.
9. One shared store app; centre logo and colours applied at runtime.
10. Roles doc defaults; no per-person overrides; support access max 24 h;
    4-digit PIN for parent switch; only platform owner role at launch.
11. Missing pages built straight in code in the canvas style.
12. Brand name, prices, domain stay placeholders.
13. Price per student (owner, 2026-12-30): each plan's monthly and yearly
    price is per active student; paid plans have no student cap; Razorpay
    subscription quantity follows the student count (spec S06).

Supabase: the owner chose a fresh project (2026-12-24). Hosted project
"Tuition SaaS", ref `wyjnxxubeamuoybmcgmf`, Mumbai (ap-south-1), free plan,
URL https://wyjnxxubeamuoybmcgmf.supabase.co. Only the lead session applies
migrations to it (Supabase connector). The old Tuition-App staging
(`nfngeusbnfefdcvlijra`) is left untouched.

## Roles (SaaS)
Platform: owner, support, sales, billing (`platform_staff`).
Centre: Centre head (`super_admin` in code), Office staff (`admin`),
Teacher, Student, Parent (new, optional login; student login is main).

## Multi-tenancy as built (S02, done 2026-12-24)

Migration `20261224000100_tenancy.sql`, tests `57_tenancy`:
- `centres` (tenant), `platform_staff` (company team). Every other public
  table has `centre_id not null` (default `centre_default()`), an index and
  a `zz_fill_centre_id` BEFORE INSERT trigger that takes the centre from the
  first parent that is set (branch first, then each single-column FK), else
  `app.centre_id`, the caller's centre, or (backend only) the only centre.
  A row naming another centre than its parent is refused.
- A RESTRICTIVE policy `centre_isolation` on every tenant table:
  `centre_id = my_centre() or is_backend()`. `is_backend()` = no JWT
  (pg_cron, migrations, psql) or the service role.
- SECURITY DEFINER functions are owned by `app_definer` (no bypass RLS) so
  the restrictive policy scopes them too. Helpers that read only the
  caller's own rows or touch auth/net/vault stay owned by postgres and are
  listed in `internal.cross_centre_functions`. Every migration that adds
  definer functions ends with `select public.adopt_definer_functions();`.
- New tenant tables: `select internal.tenant_table('public.x');`
  (`20261224000300_tenant_helper.sql`).
- Per-centre unique keys: branch code, username, admission number, year
  label and one current year, board/medium names, receipt number,
  app_settings (centre_id, key), org_branding (centre_id).
- `my_branches()` for a Centre head = branches of `my_centre()`.

## Sign in and sign up as built (S03, done 2026-12-24)

Migration `20261224000200_centre_signup.sql`, tests `58_centre_signup`:
- Username logins: `{username}@{centre code}.login.{app domain}`. Edge
  Functions take the code from `my_centre_code()` and `APP_DOMAIN` (env).
- A Centre head who signed up, and platform staff, sign in with their own
  email (the sign-in field takes a username or an email).
- `centre_public(code)` and `centre_code_available(code)` (anon) for the
  find-centre step; `my_platform_role()`; `create_centre(...)` (service
  role only) makes the centre on a 14-day trial, its Centre head (username
  `owner`, must set a password next), current academic year, logo row and
  settings. Edge Function `create-centre` calls it for a signed-in owner
  who proved their email with a one-time code.
- App: `src/stores/centre.ts` (persisted centre of this device;
  `{code}.{appDomain}` on the web picks it), `src/services/centreApi.ts`,
  `FindCentreForm` (new page in the canvas style), canvas `SignInScreen`
  (Auth-SignIn / W-SignIn) with `BrandHero`.
- request-reset takes `{ username, centre }`; email logins use Supabase
  Auth's own reset email.
- Sign up uses an email one-time code where the canvas shows a mobile
  number, until an SMS provider is set up (decision 3: SMS costs money).

## Original tenancy design notes (S02)
- New `centres` table (code, name, status trial/active/past_due/
  cancelled/closed, plan, trial end, branding). `platform_staff` table.
- `centre_id` on centre-level tables: branches, academic_years, boards,
  mediums, app_settings, org_branding, profiles, audit_log,
  problem_reports, files. Branch-scoped tables stay isolated through
  `my_branches()`.
- `my_centre()` helper (from the caller's profile). `my_branches()` for
  `super_admin` returns only branches of `my_centre()`.
- Policies on centre-level tables add `centre_id = my_centre()`.
- Unique keys become per centre: branches(code), academic_years(label,
  one current), boards/mediums(name), profiles(lower(username)),
  students(admission_no), app_settings(key).
- Functions that read `academic_years ... where y.is_current` must add
  `and y.centre_id = public.my_centre()` (about 14 functions; rewrite them
  dynamically from `pg_get_functiondef` in the tenancy migration).
- `start_rollover`-style loops over `branches` with `p_branch is null`
  must also filter `b.id = any(public.my_branches())`.
- Teacher in two centres: one login per centre, switched with the saved
  accounts switcher (Unit 06b vault), so no cross-centre profile model.
- Policy found with these tables (from local DB): see the pg_policies
  query in the S02 spec when written.

## Units
- S01 Repo start: template scaffold, port of Tuition-App. DONE.
- S02 Tenancy schema + helpers + pgTAP. DONE.
- S03 Auth: centre code at sign in, create-centre Edge Function
  (Centre head sign up), email sign-in. DONE (platform staff session and
  role names in the UI go to M2 and M6).
- S04 Design tokens from the canvas stylesheet: colours already matched;
  radii (lg 12, xl 14, card 18, sheet 24), hero/display type, Inter 800,
  field and button specs added. DONE. Reference: design/canvas/shared.css.
Then in parallel (one agent each, own branch), all merged into
feat/saas-build on 2026-12-25:
- M1 Website, sign up, onboarding wizard, bulk student import (spec
  `M1-website-onboarding.md`; migrations `2026122414xxxx`; Edge Functions
  `signup-start`, `import-students`). MERGED.
- M2 Plans and billing (Razorpay), plan limits and states, platform
  console (centres, plans, coupons, revenue, tickets, team, support log)
  (spec `M2-plans-billing-console.md`; migrations `2026122412xxxx`). Owns
  the support data layer used by M5. MERGED.
- M3 Parent role, parent/child switch with PIN (spec `M3-parent.md`;
  migration `20261224160100_parent_role.sql`). MERGED.
- M4 Chat (spec `M4-chat.md`; migration `20261224150100_chat.sql`).
  MERGED.
- M5 Centre policies, office staff levels, support access, close centre,
  export, delete account, choose centre, the Centre head's Teacher view
  (spec `M5-policies-permissions.md`; migrations `2026122413xxxx`).
  MERGED.
- M6 Design pass: part 1 (UI kit, shell, shared pages) and part 2 (each
  role's screens, specs `M6-*.md`) MERGED.
- Missing pages list (from review): parent pages, policies screen, staff
  presets, support access, platform team, choose centre / solo tutor
  mode, parent-child PIN switch, bulk import, checkout and cancel, close
  centre/export/delete account, Delete on phone Edit student/teacher,
  coupon Edit, centre-to-platform support contact.

## Local testing (no hosted project needed)
- `dockerd` must be running (start with `nohup dockerd &` as root).
- `SUPABASE_INTERNAL_IMAGE_REGISTRY=docker.io npx supabase start -x studio,imgproxy,vector,logflare,supavisor,postgres-meta`
  (public.ecr.aws is blocked by the network; Docker Hub works).
- `SUPABASE_INTERNAL_IMAGE_REGISTRY=docker.io npx supabase test db`
  runs pgTAP locally: 1,248 tests pass (config `auto_expose_new_tables:
  false`, as on new hosted projects; with it on, 4 grant tests fail).
- `npm run db:types:local` regenerates `src/types/database.types.ts`.
- Parallel agents each use their own database cloned from `agent_tmpl`
  (see `context/agent-guide.md`).
- `npm run check` (typecheck, lint, format, Jest 413 tests, web export).

## Hosted database (wyjnxxubeamuoybmcgmf)

Applied through the Supabase connector by the lead thread only. Comments
and blank lines are stripped before sending (same schema; checked against
a local reset). Hosted history so far (2026-12-24):

- One per file: `default_privileges` through `username_formats` (the
  first 11 files) and `person_info`.
- Grouped (Supabase asks the owner to confirm drops, so files were sent in
  groups to cut the prompts): `batch01_gates_to_notifications` to
  `batch08_report_card_to_due_work` = every file from
  `20261209001100_gates` to `20261214003100_my_due_work`.
- Also grouped: `batch10_transfers_to_tenancy` (branch transfers to
  `20261224000400_api_role_table_rights`), `batch11_billing_and_console`
  (`2026122412010*`, `2026122412020*`), `batch12_billing_backend_and_policies`
  (`20261224120300` and `2026122413*`).
- Then `batch13_onboarding_and_chat` (`2026122414*`, `2026122415*`),
  `batch14_parent_role_and_tenancy_guard` (`2026122416*` and
  `20261225170100_tenancy_guard`), `chapters_and_restore` and
  `advisor_fixes` (2026-12-25). Every migration is now loaded (27 entries).
- Checked 2026-12-25: functions (485), columns (1,122), policies (338),
  table grants (291), triggers (551) and constraints (902) in `public` and
  `internal` hash the same on the hosted project as on a local reset.
- `advisor_hardening` (2026-12-25): 15 helpers that only other definer
  functions call are off the API; `pg_net` moved to `extensions`;
  `internal.cross_centre_functions.fn` is now schema-qualified text
  (trigger checks it). Hosted schema still hashes the same as local.
- `platform_staff_requests` (2026-12-26, owner's yes): the pre-request
  check lets active platform staff through, so the owner can sign in to
  the console. Checked on the hosted project in a rolled-back
  transaction: an active owner passes and `platform_me` answers; a login
  with no profile is still stopped. The hosted project has no logins yet.
- `purge_and_library` (2026-12-26, loaded after the owner confirmed
  Supabase's prompt): closed-centre purge and teacher library (spec S05);
  the purge-files Edge Function is deployed with the other functions.
  Hosted schema, cross-centre list and the 11 cron jobs still hash the
  same as local.
- Supabase security advisor after that: no errors. Left, by design:
  - 294 `authenticated_security_definer_function_executable`: these are the
    app's API (the screens and Edge Functions call them by name). Test
    `86_advisor_hardening` checks every one guards its caller (role,
    branch, centre) itself or through a guard helper, and definer
    functions run as `app_definer`, which does not bypass the restrictive
    `centre_isolation` policy.
  - 5 `anon_security_definer_function_executable`: the signed-out sign-up
    lookups `centre_code_available`, `centre_public`, `public_plans`,
    `suggest_centre_code` (read only) and `submit_site_lead` (daily limit).
  - `site_leads` has RLS and no policy on purpose (only
    `submit_site_lead` writes it, the console reads it through a definer
    function).
- `deleted_items` and `restore_item` back the enquiries and notes on the
  Recently deleted screen (with people and rooms).
- Local `supabase db push` would see different version numbers for the
  grouped files; repair with `supabase migration repair` from a machine
  that can reach the database, or keep applying through the connector.
