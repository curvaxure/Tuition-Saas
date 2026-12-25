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
Then in parallel (one agent each, own branch, merged into feat/saas-build):
- M1 Website, sign up, onboarding wizard, bulk student import. BUILT
  2026-12-24 on feat/saas-website-onboarding (spec
  `context/specs/M1-website-onboarding.md`; migrations
  `20261224140100_m1_onboarding.sql`, `20261224140200_m1_student_import.sql`;
  Edge Functions `signup-start`, `import-students`). Waiting to merge.
- M2 Plans and billing (Razorpay), plan limits/states, platform console
  (centres, plans, coupons, revenue, tickets, team, support access log). BUILT on
  `feat/saas-billing-console` (2026-12-24): migrations 2026122412xxxx,
  pgTAP 60-62, `/platform` console, Plan and billing screens. Owns the
  support data layer (grants, sessions, tickets) used by M5.
- M3 Parent role, parent/child switch with PIN.
- M4 Chat. Built on `feat/saas-chat` (spec `context/specs/M4-chat.md`,
  migration `20261224150100_chat.sql`), waiting to be merged.
- M3 Parent role, parent/child switch with PIN. BUILT on
  `feat/saas-parent`, waiting for merge (spec `M3-parent.md`).
- M4 Chat.
- M5 Centre policies (12), office staff presets grid, support access
  grant, close centre / export / delete account. BUILT on
  `feat/saas-policies` (2026-12-25): migrations 2026122413xxxx, pgTAP
  65-68, Centre policies, Office staff levels, Support access and
  Contact support (on M2's data layer), Close centre, Delete my account,
  Choose centre and the Centre head's Teacher view. Spec
  `M5-policies-permissions.md`.
- M6 Pixel match of student, teacher, staff screens to the canvas.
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
- Still to load: `20261215000100_branch_transfers`,
  `20261215000200_data_requests`, `20261224000100_tenancy`,
  `20261224000200_centre_signup`, `20261224000300_tenant_helper`,
  `20261224000400_api_role_table_rights`, then each merged module. Most of
  these drop and re-add a constraint or policy, which raises Supabase's
  confirmation prompt, so they wait for a time the owner can answer.
- Local `supabase db push` would see different version numbers for the
  grouped files; repair with `supabase migration repair` from a machine
  that can reach the database, or keep applying through the connector.
