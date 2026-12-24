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

Supabase project: the owner shared the URL and publishable key of
`nfngeusbnfefdcvlijra` (kept in local `.env`, never committed). It is the
old Tuition-App staging. Do NOT apply migrations to it, reset it or make a
new project until the owner says whether to reuse it or start fresh.

## Roles (SaaS)
Platform: owner, support, sales, billing (`platform_staff`).
Centre: Centre head (`super_admin` in code), Office staff (`admin`),
Teacher, Student, Parent (new, optional login; student login is main).

## Multi-tenancy design (unit S02, in progress)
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
- S02 Tenancy schema + helpers + pgTAP. NEXT.
- S03 Auth: centre code at sign in, create-centre Edge Function
  (Centre head sign up), platform staff sign in, role names in UI.
- S04 Design tokens from the canvas stylesheet (pixel match base).
Then in parallel (one agent each, own branch, merged into feat/saas-build):
- M1 Website, sign up, onboarding wizard, bulk student import.
- M2 Plans and billing (Razorpay), plan limits/states, platform console
  (centres, plans, coupons, revenue, tickets, team, support access log).
- M3 Parent role, parent/child switch with PIN.
- M4 Chat.
- M5 Centre policies (12), office staff presets grid, support access
  grant, close centre / export / delete account.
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
  runs pgTAP locally. Baseline after the port: 1212 tests, 4 fail
  (03_rls_core #20 #33, 05_gates #30, 08_accounts #36) - check whether
  local-only before S02.
- `npm run check` (typecheck, lint, format, Jest 413 tests, web export).
