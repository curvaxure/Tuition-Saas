# Review log (SaaS build)

Reviewer for the parallel module branches (owner request, 2026-12-24):
check each branch as commits land, send corrections to the agent that
drifts, and sign off a branch before the lead merges it into
`feat/saas-build`. Branch for this file: `feat/saas-review` (the lead
merges it with the next module).

## What every branch is checked for

1. **Scope:** work stays in the branch's own module (see Units in
   `saas-plan.md`); nothing duplicated from another module; extra
   screens are fine when the module needs them.
2. **Screens:** match the SaaS canvas (`design/canvas/`, Parent boards
   too), built only from the repo's tokens (`tailwind.config.js`,
   `ui-context.md`) and `src/components/ui`; add/view/edit/delete for an
   item lives inside that item's own screen, never on a Manage page.
3. **Docs:** a spec in `context/specs/` in the existing format (owner
   request, Rules, Tests, Verify when done), `progress-tracker.md` and
   `saas-plan.md` updated, `architecture.md` / `ui-context.md` /
   `code-standards.md` when the change touches them, code map rerun.
4. **Correctness and safety:** new tables go through
   `internal.tenant_table` (restrictive `centre_isolation`), definer
   functions end with `adopt_definer_functions()`, pgTAP covers
   cross-centre reads and writes; migrations are new, additive files
   (no edits to applied ones) and only the lead applies them to the
   hosted project; no secrets; commits authored as curvaxure with no
   Claude author or Co-Authored-By lines; Razorpay test mode only.
5. **Roles doc:** fixed roles and policies as in the roles doc
   (copy in `context/roles-and-permissions.md`); buyers are tuitions
   only (solo tutors, coaching centres), never schools.
6. **Checks:** `npm run check` and local pgTAP pass on the branch.

## Log

### 2026-12-24: baseline on feat/saas-build (d284997)

- Commits: all authored curvaxure, no Claude lines. OK.
- Module branches not pushed yet.
- Docs drift (sent to the lead): `CLAUDE.md`, `ai-workflow-rules.md`,
  `project-overview.md` and `architecture.md` still describe the
  single-client white-label model (one backend per client,
  `clients/<id>` builds, "4 to 10 branches", "stop and ask", "do not
  add screens the spec does not ask for", the old requirements doc as
  source of truth). Module agents read these first. Asked for a short
  SaaS note at the top of each that points to `saas-plan.md` and says
  which old rules no longer hold (owner gave full autonomy; agents may
  add screens their module needs).
- `saas-plan.md` points to `context/agent-guide.md` (per-agent
  database from `agent_tmpl`); the file is not in the repo. Asked the
  lead to push it.
- `progress-tracker.md` SaaS status still says "S02 tenancy schema
  next"; S02-S04 are done. Asked the lead to update it.
- Spec naming for SaaS units not set; proposed
  `context/specs/S02-tenancy.md`, `M1-website-onboarding.md` and so on.

### 2026-12-24 18:25 UTC: first pass on all five module branches

Heads: M1 bf6d60b, M2 0205f04, M3 2cc520d, M4 41ba195, M5 e726dd7.
Database layers only so far (M3 also has API, hooks and nav); no screens
yet. Commits: all curvaxure, no Claude lines; no secrets found.

Blockers sent:
- **Migration versions clash:** M1, M2, M3 and M5 all start at
  `20261224100100`; pgTAP 59/60/61 reused. Ranges assigned in
  dependency order: M2 `202612241201xx` (tests 60-64), M5
  `202612241301xx` (65-69), M1 `202612241401xx` (70-74), M4
  `202612241501xx` (75-79), M3 `202612241601xx` (80-84). Lead's later
  migrations after `2026122417xxxx`. Merge order: M2, M5, M1, M4, M3.
- **M5 duplicates M2's support layer:** both create
  `public.support_tickets` and `grant_support_access`, plus parallel
  grant/visit/message tables. M2 owns the data layer (contract in
  `.task-notes/shared/contracts-billing.md`); M5 drops its copies, merges
  M2's branch and builds the centre-side screens on M2's functions.
  M5's `close_centre` sets M2's `centres.delete_after` (one deletion job).
- **M4 policies:** chat read `app_settings` 'policies' with camelCase
  keys; switched to M5's `centre_policy(key)` (snake_case), with a
  fallback to defaults until M5 is merged.
- **M3 / M4 edge:** M4's `chat_parent_children` stub is replaced by M3's
  later migration reading `parent_links`; M4 must not recreate it.

Fixes sent:
- M2: refuse `rzp_live_` keys unless the owner turns live on (env flag).
- M3, M5: no spec yet. M4: spec file name `M4-chat.md`.

Notes for the lead's merges: regenerate `database.types.ts` (every
branch edits it); union the `functions:deploy` line; M2, M3 and M4
drop-and-re-add check constraints (`centres_status`, `profiles_role`,
`files_area`), which raise Supabase's confirm prompt when applied. No
two branches rewrite the same constraint.

OK as built: M5 pins old pgTAP files to the old rules by inserting a
`centre_policies` row; M3 widens the role check to five roles; specs
for M1, M2, M4 follow the existing format.

### 2026-12-24 18:50 UTC: M4 chat, ready-to-merge review (1030ac4)

Result: **not signed off**, three blockers.

Passes: `npm run check` (typecheck, functions typecheck, lint, format,
Jest 80 suites / 430 tests, web export); RLS: members read only their
chats, messages only between joined/cleared and left; writes through
definer functions; Realtime broadcast topic per user; screens use repo
tokens and `src/components/ui` (only safe-area insets inline); new tokens
(`ink`, `inverse`, bubble/photo sizes) added to `tailwind.config.js` with
canvas references; tab bars match canvas boards S-Home, A-Dashboard;
architecture, ui-context, tracker, plan, code map updated. Decisions
(teachers message only students they teach; students reply to the Centre
head but can't start) fit the roles doc.

Blockers:
1. Migration still `20261224180100` (range is `202612241501xx`): at
   18xx it runs after M3's `1601` migration and would overwrite M3's
   `chat_parent_children` with the stub, and the hosted project would
   get versions out of order. Test `59_chat` to `75_chat`; spec file to
   `M4-chat.md`.
2. `chat_policy` still reads `app_settings` 'policies' (camelCase keys);
   must read M5's `centre_policy()` with a fallback until M5 lands.
3. `chat_report` notifies the Centre head and office staff ("Open the
   report") but no route or screen shows reports (roles doc:
   reports reach the Centre head and office staff). Staff Chat reports
   list and detail to be added.

For the lead's design pass: canvas teacher bar is Today, Timetable,
Classes, Doubts, Chat, Me (T-Today); chat's nav has no Doubts tab.
Nobody has looked at the screens by eye yet (no browser in the module or
review sessions).

### 2026-12-24 19:00 UTC: M4 re-check (bf347ef) and status of the others

- M4: blockers 1 and 2 fixed (migration `20261224150100_chat.sql`, test
  `75_chat`, spec `M4-chat.md`; `chat_policy` is plpgsql, reads
  `centre_policy()` when present, roles-doc defaults otherwise). Blocker 3
  (staff Chat reports screen) open. The parent chat page is M3's route
  `/parent/chats` rendering M4's `ChatHome` (no second chat UI).
- M1 08bfc73, M2 f39cb89, M3 d0ccd6a, M5 c4808e6: still on the clashing
  `20261224100100` versions; M5 still creates `support_grants`,
  `support_visits`, `support_tickets`, `support_ticket_messages` and does
  not contain M2's branch. The 18:25 notes had queued behind long turns;
  re-sent as interrupting messages.
- Base: two older fees tests reported failing after midnight IST (UTC
  date compared with the Indian date). Jest passes in UTC and
  Asia/Kolkata at 00:12 IST, so likely pgTAP. Sent to the lead.

### 2026-12-24 23:30 UTC: M1 website ready-to-merge review (76844f4), shared tokens

- Lead's `af1c264` closes the baseline docs points (SaaS notes on the old
  rule files, `agent-guide.md`, S02-S04 specs, tracker).
- M1: `npm run check` passes (83 suites / 455 tests, web export). Not
  signed off. Blockers: (1) migrations `20261224100100/100200` to
  `20261224140100/140200`, tests 59/60 to 70/71; (2) plan codes
  starter/growth in `src/features/site/plans.ts` and the onboarding SQL,
  while M2 replaces `centres_plan_check` with `plans` (solo, institute,
  pro, enterprise): switch to M2's codes, then read `public_plans()`
  once M2 is merged; (3) about 126 arbitrary values (`text-[14px]` and
  similar) against code-standards Styling; (4) token names (below).
  Email code in place of SMS and the template download waiting for
  storage keys are documented decisions: OK.
- Shared tokens: M1, M2, M3 and M4 each added the canvas "ink" colour
  and button under different names; `inverse` is a dark background in M1
  and light text in M2 and M4; `Button.tsx`, `Text.tsx`, `Icon.tsx` and
  `tailwind.config.js` conflict. One naming set written to
  `.task-notes/shared/contracts-ui-tokens.md` (bg `ink`, text `on-ink` /
  `on-ink-muted`, tones `onInk` / `onInkMuted`, Button `ink`,
  `inkOutline`, `destructive`, size `sm`, type `label` 14/18 and
  `body-tight` 15/20). Lead asked to add it to the base; modules asked to
  rename. M2 also has about 66 arbitrary values; M3 has 5 inline font sizes.
- M2, M3, M5: no pushes since 18:45 UTC; version and support-layer fixes
  not applied yet.

### 2026-12-24 23:40 UTC: M4 signed off; M1 and M3 re-checks

- **M4 chat: SIGNED OFF at 7d4069a** (sent to the lead). Since bf347ef:
  staff Chat reports list and detail (`/staff/chat-reports`, Centre head
  all, office staff their branches, `chat_can_review`, notification
  `screen` opens it, Mark handled / Reopen); shared `on-ink` /
  `on-ink-muted` text tokens and `onInk` / `onInkMuted` tones as in the
  token contract. `npm run check` at f9c8777: 81 suites / 435 tests,
  web export; 7d4069a: typecheck, lint, format, chat tests.
- **M3 parent 2df6829:** migration `20261224160100_parent_role.sql`,
  test `80_parent_role`; `chat_parent_children` reads `parent_links`
  (definer, revoked from clients, same as M4's grants). Open: hashed
  PIN, M3 spec and docs, 5 inline font sizes.
- **M1 website 44f7f51:** versions `1401xx`, tests 70/71, pricing reads
  `public_plans()` with a fallback, base merged. Still open: plan keys
  starter/growth do not match M2's codes (`find(p => p.code ===
  plan.key)` would miss two plans); 126 arbitrary values; token names
  (`inverse`, `on-inverse`, `inverseOutline`).
- Base fees date tests fixed by the lead (189e721).

### 2026-12-24 23:45 UTC: M2 and M5 fix pushes; M1 plan codes corrected

- **M1:** my plan-code point was wrong: M2's `plans` uses starter, growth,
  pro, enterprise (names Solo, Institute, ...); only M2's contract note
  said solo/institute. Withdrawn; M2 asked to correct its note. M1 open:
  126 arbitrary values, token names.
- **M2 59edcf7:** migrations `20261224120100/120200/120300`; live keys
  refused without `RAZORPAY_ALLOW_LIVE`; closed centres due for deletion
  logged. Open: token names, about 66 arbitrary values.
- **M5 9993dc1:** own support tables and functions removed; screens on
  M2's functions; `close_centre` sets `delete_after` and ends M2's grants
  and sessions; migrations `1301xx`, tests 65-67. Blocker: it merged M2
  before M2's rename, so it still carries M2's migrations as
  `20261224100100/100200/100300`: billing tables would be created twice.
  Asked to merge M2 again and drop the old files. Open: token names,
  phone Delete, choose centre / solo switch, M5 spec, docs, code map.

### 2026-12-24 23:55 UTC: M1 website signed off

- **M1: SIGNED OFF at 0c2f098** (sent to the lead). Shared token names
  (bg `ink`, `on-ink` / `on-ink-muted`, `onInk` / `onInkMuted`, Button
  `ink` / `inkOutline`, size `sm`, `label`, `body-tight`); arbitrary
  values replaced by named module tokens (gaps 18/22 rounded to 20/24,
  radius 10 to 12); pricing reads `public_plans()` by code. `npm run
  check`: 83 suites / 456 tests, web export. Follow-up (not blocking):
  inline style on the sign-up code boxes in `SignupSteps.tsx`.
- Test merge of base + M4 + M1: conflicts only in `context/code-map/*`,
  `database.types.ts` (regenerate), `locales/en.json`, `src/lib/errors.ts`
  (union) and `tailwind.config.js` (comments only on shared tokens).

### 2026-12-25 00:00 UTC: M2 console screens (dcf680c)

- Console screens (overview, institutes and detail, revenue, plans,
  coupons with Edit in place, tickets, support sign-in through the
  Centre head's grant, team) match their W-P-* boards by name; centre
  users are refused writes on plans, platform_settings and coupons (pgTAP 61).
- Blocking merge: tone/colour `inverse` still used (chat and M1, both
  signed off, use `on-ink` / `onInk`); 131 arbitrary values. Contract
  note's plan codes to be corrected (starter/growth).

- M1 sign-off moved to 3e91afb (otp size/tracking and border 1.5 tokens; no inline sizes left).

### 2026-12-25 00:15 UTC: M3 parent signed off

- **M3: SIGNED OFF at 6eeb592** (sent to the lead). Migration
  `20261224160100_parent_role.sql`, test `80_parent_role` (other family,
  other centre refused); `chat_parent_children` from `parent_links`; PIN
  as a salted, stretched SHA-256 on the device, 5 tries then sign-out;
  spec `M3-parent.md`; docs and code map updated; shared token names.
  `npm run check`: 84 suites / 442 tests, web export.
- Follow-ups (not blocking): 5 inline font sizes; `/parent/chats` is a
  placeholder until M4 is merged, then render M4's `ChatHome`.
- M1, M3 and M4 reference no M2 or M5 objects in SQL except M4's guarded
  `centre_policy()` and the base's `has_perm`, so the lead may merge
  them (M1, M4, M3) before M2 and M5.

- M3 sign-off moved to 46ea361 (inline sizes replaced by stat-sm, label, badge tokens).

### 2026-12-25 04:30 UTC: M2 billing signed off; design kit token clash

- **M2: SIGNED OFF at 5da7b59.** Shared token set copied from M1 (no
  `inverse`), arbitrary values replaced by named tokens with canvas
  comments, contract note corrected (trial, starter, growth, pro,
  enterprise). `npm run check`: 81 suites / 447 tests, web export. Open
  by design: closed centres past `delete_after` are logged
  (`delete_due`), not purged; a purge is a later unit with its own review.
- **Lead's `feat/saas-design-kit` (eb1582d):** defines textColor
  `inverse`, tone `inverse` and Button ink label `inverse`, against the
  shared names all four signed-off modules use (`on-ink`, `onInk`).
  Asked the lead to rename before merging; also check `danger` (now
  `bg-error-soft`) beside M2's `destructive`.
- Signed off and ready: M1 3e91afb, M4 7d4069a, M3 46ea361, M2 5da7b59.
  Not ready: M5 (still carries M2's old 1001xx migrations).

### 2026-12-25 04:45 UTC: M5 policies signed off; all modules signed off

- **M5: SIGNED OFF at e3d1675.** Contains M2 at 5da7b59 (old `1001xx`
  copies removed); own migrations `20261224130100`-`130500`, pgTAP 65-68.
  Shared UI files identical to M2's. Support screens on M2's functions;
  `close_centre` (Centre head, typed centre code) sets `delete_after`
  and ends M2's grants and sessions; `set_centre_policies` and
  `set_staff_levels` Centre head only, never one's own permissions,
  levels for office staff only; finishing jobs service-role only. Solo
  tutor ("I teach too", Teacher view switch) and choose centre added.
  Spec `M5-policies-permissions.md`. `npm run check`: 82 suites / 452
  tests, web export.
- Signed-off heads: M1 3e91afb, M2 5da7b59, M3 46ea361, M4 7d4069a,
  M5 e3d1675. Next: lead renames `inverse` in `feat/saas-design-kit`,
  merges, then a review pass over the merged `feat/saas-build`.
- Not checked by anyone: the screens by eye on a device or browser (no
  browser in the module or review sessions).

### 2026-12-25 10:40 UTC: full review of merged feat/saas-build (37baa72)

Owner asked for everything to be checked.

- Checks: `npm run check` 96 suites / 540 tests, web export; local
  `supabase db reset` + pgTAP 68 files / 1,561 tests PASS.
- Merges: all five signed-off heads are ancestors of the base; no module
  file missing; no migration, pgTAP or Edge Function file changed after
  sign-off. Parent Chat tab renders M4's `ChatHome`.
- Data separation (local DB): all 95 tables with `centre_id` have RLS and
  the restrictive `centre_isolation` policy; the 7 platform tables
  (`centres`, `platform_staff`, `plans`, `platform_settings`, `coupons`,
  `site_leads`, `policy_versions`) have RLS.
- Commits: curvaxure only, no Claude lines.

Sent to the lead:
1. Docs stale: `saas-plan.md` Units lists M3/M4 twice and "waiting to be
   merged"; tracker status still pre-merge.
2. 27 arbitrary values, mostly in S03 sign-in screens (`SignInScreen`,
   `BrandHero`, `FindCentreForm`, `TextField`) and three old quiz/exam lines.
3. Tenancy guard gap: the definer-owner check in `57_tenancy` covers only
   `public`; 12 M2 definer functions in `internal` are owned by postgres
   and not in `internal.cross_centre_functions`. No leak found (no usage
   on `internal` for clients; the public callers that take a centre id
   call `platform_check` first). Asked: list them, extend the check to
   `internal`, add a schema-wide assert for RLS + `centre_isolation`.
4. Screen checks at 360/768/1280, light/dark, on a device: open in every
   module spec; no session has a browser (headless download blocked here).
5. Owner hand-over items: Razorpay keys (and later live), prices, R2
   keys, SMS provider, EAS/push keys, Supabase confirm prompts for the
   remaining hosted loads (batch10 applied; modules not yet). Closed-centre
   wipe is logged only (later unit).

### 2026-12-25 14:40 UTC: lead's fixes; design pass part 2 edges

- Lead e9603b0: fix 1 (docs show the merged state) and fix 3 (internal
  definer helpers listed with reasons; `57_tenancy` checks `internal` and
  every `centre_id` table's RLS + `centre_isolation`) done. Local reset +
  pgTAP: 68 files / 1,563 tests PASS. Fix 2 (27 arbitrary values in the
  sign-in screens, TextField, quizzes, exams) still open.
- Design pass part 2: four role agents (student, teacher, office, Centre
  head) on `feat/saas-design-<role>`; ownership table in
  `.task-notes/shared/design-pass-edges.md`.
- `feat/saas-design-office2` (fb86527, the lead's earlier design-pass
  run) overlaps the office and head agents: SA-People, SA-Admins,
  SA-AddAdmin, SA-YearNew, transfers, consent and nine office screens.
  Checked: `npm run check` 96 suites / 540 tests; no arbitrary values; the
  only shared-kit edit is a tailwind `accent3` text colour; in-screen
  manage pattern. Signed off for merge. Office agent to merge it into
  `feat/saas-design-office`; head agent to branch off it and fix only gaps.
  Merge order: office2, office, head; student and teacher independent.
- Early look at `feat/saas-design-student` (3e6ce40), `-teacher`
  (332f09e), `-office` (1994a9d): no shared-kit edits except office's one
  `compare` width token; no arbitrary values; specs `M6-student.md`,
  `M6-teacher.md`, `M6-office-people.md`; commits clean.

- Office c59e977 (office2 merged in): `npm run check` green on my side (96 suites / 542 tests, web export). Centre head pages from office2 left to the head agent.

- Head 8cf3896 (on office2): typecheck, lint, Jest 96/540, web export pass; prettier fails on AdminsScreen.tsx and BranchesScreen.tsx (sent). No shared-kit edits, no arbitrary values. W-SA-Dashboard "All branches" variant routed to the office agent (owns DashboardScreen).
- Student d8a1bd5 (base e9603b0 merged): checks green per agent (99 suites / 550 tests), no shared-kit edits, no arbitrary values, spec `M6-design-student.md`. Ready to merge.
- Test merge of all four design branches in order student, teacher,
  office, head: student clean; teacher conflicts with student in
  `QuizScreen.tsx`; office conflicts with student in `SubjectArt.tsx` and
  with teacher in `AnnouncementsScreens.tsx`, `Composer.tsx`,
  `LectureChanges.tsx`; head clean after office. Teacher to merge student
  and resolve, then office to merge teacher and resolve.
- Shell items for the lead: per-screen header hook (sub-pages, no tab
  bar), side nav Exams and Doubts for students, teacher Doubts tab.

- Head 94c4010 + my formatting commit beba7a8 (owner of branch asked; prettier class order only): `npm run check` green, 97 suites / 542 tests incl. new admins.test.tsx. Ready after office merges.

- Office 80b7ee3 (Fee plans chip, Recently deleted, enquiry details): typecheck and lint pass; prettier fails on 6 files; deleted.test.tsx 2 failing ("render has not been called"); attendance.test.tsx flaky once in full run, passes alone. Sent.

### 2026-12-25 14:45 UTC: no double work (owner request)

- Owner: "make sure no one is trying to redo and waste credits". Board claims in each design branch's own commits (office2 history excluded): no board matched twice. Office/head shared files come only from office2, which both now build on. Remaining double edits are shared files handled by merge order. Rule sent to all agents and the lead: grep `git log --all` for a board before starting it (`.task-notes/shared/design-pass-edges.md`); reviewer runs checks so agents don't reinstall packages.

### 2026-12-25 14:50 UTC: student and teacher merged

- Lead merged student (to 3e6ce40) and teacher (332f09e), added the teacher Doubts tab (12322a9). `npm run check` on 12322a9: 100 suites / 559 tests, web export. Student's later commits (to d8a1bd5) still to merge; student asked to merge the base. Office 77c2ccc green (agent run); told to merge the base and resolve SubjectArt, announcements, lecture changes. Head beba7a8 green, after office.

- **Student: SIGNED OFF at 17baee6** (base 12322a9 merged): 101 suites / 560 tests, web export; no shared-kit edits, no arbitrary values. Flaky under full-suite load: AttendanceSheetScreen in attendance.test.tsx (passes alone); sent to the lead.

- **Office: SIGNED OFF at fd2bd6b** (office2 + base 12322a9 merged; teacher views in announcements unchanged, Composer keeps teacher batch chips, LectureChanges keeps both branches): 101 suites / 566 tests, web export. Head to merge the base after office lands.

- Teacher 73b92e5 (New assignment and New quiz editors): green alone (99 suites / 552 tests); behind the base (12322a9 already has its nav ask except Grading). Asked to merge the base, then sign-off.

### 2026-12-25 15:25 UTC: all four design branches signed off

- Lead merged student (17baee6 content) and office (fd2bd6b) into the
  base (d9f5066), added `useShellHeader` (1887d39), student side nav
  Exams/Doubts (bf45202), and chapters + restore (38d3ec1: `chapters` via
  `tenant_table`, `adopt_definer_functions`, pgTAP 85). Local reset +
  pgTAP on d9f5066: 69 files / 1,575 tests PASS.
- **Teacher: SIGNED OFF at 34ab53f** (103 suites / 565 tests); on d9f5066
  conflicts only in generated code map, tracker, en.json. Open ask:
  Grading side-nav item.
- **Head: SIGNED OFF at beba7a8**; merged onto d9f5066 only the tracker
  conflicts; merged result 104 suites / 571 tests, web export.

- Teacher sign-off moved to 7843f39 (d9f5066 merged in): 105 suites / 573 tests, web export.

### 2026-12-25 15:50 UTC: hourly pass 1

- All four design branches merged into the base (teacher 7843f39, head
  beba7a8). Base 4162d9a: `npm run check` 106 suites / 575 tests, web export.
- Hosted database: batch11 (billing and console) and batch12 (billing
  backend and policies) applied since the last pass. Security advisor on
  the hosted project, no errors; warnings: `internal.default_features`
  without a fixed search_path; `pg_net` in the public schema;
  `internal.cross_centre_functions.fn` uses `regprocedure` (blocks
  pg_upgrade); 3 anon and 253 authenticated definer RPCs (by design:
  look-ups and the RPC model).
- Double work: `feat/saas-design-office2` got a WIP commit 192e436 at
  14:34 (deleted records page, "not yet checked") that repeats the office
  agent's Recently deleted page, already merged. Not merged anywhere;
  office2 should be treated as closed.

### 2026-12-25 16:50 UTC: hourly pass 2

- No new commits on any branch since 4162d9a; no hosted groups since
  batch12. The main build stopped at 15:25 waiting for the owner: the 4th
  and 5th hosted groups (website/onboarding, chat, parent, centre head
  teaching, tenancy guard) and the chapters step need Supabase's confirm
  prompts answered.
- Correction to pass 1: fix 2 is done. The base has no arbitrary style
  values left in `src/` or `app/`.
- Still for the main build when it resumes: the three hosted advisor
  warnings and closing `feat/saas-design-office2` (stale WIP duplicate).

### 2026-12-25 19:30 UTC: final sign-off of feat/saas-build (1dff206)

- **SIGNED OFF for the merge into main** (owner approved the merge to
  main once the reviewer signs off).
- Every `feat/saas-*` branch has 0 commits outside 1dff206 (office2's
  WIP recorded with `-s ours`; its page is replaced by the office
  Recently deleted page).
- 228 commits, all curvaxure, no Claude lines; no keys in the repo;
  no arbitrary style values in `src/` or `app/`.
- `npm run check`: 106 suites / 575 tests, web export. Local reset +
  pgTAP: 69 files / 1,575 tests PASS.
- Hosted project: every migration through `advisor_fixes` listed; the
  security advisor shows no errors; the remaining warnings match
  `saas-plan.md` (site_leads RLS without policy, pg_net in public,
  regprocedure in internal, 5 signed-out RPCs with `submit_site_lead`
  limited per day, signed-in definer RPCs).
- Not verified by any session: the screens at 360/768/1280, light and
  dark, and on a device (no browser available). First owner check at
  hand-over, with the owner setup items (Razorpay keys, prices, R2 keys,
  SMS provider, EAS/push keys; closed-centre wipe as a later unit).

### 2026-12-25 19:50 UTC: merge into main confirmed (5573d68)

- `main` = `feat/saas-build` = 5573d68. Every branch, including the
  review log, is in it.
- Since the 1dff206 sign-off: README rewrite, hand-over note, and
  `advisor_hardening` (internal helpers off the API, pg_net in
  `extensions`, text signatures in `cross_centre_functions`, guard test
  86). Re-checked on main: `npm run check` 106 suites / 575 tests, web
  export; local reset + pgTAP 70 files / 1,585 tests PASS. Hosted
  project lists `advisor_hardening`. The security advisor now shows only
  `site_leads` without a policy and the signed-out and signed-in definer
  RPCs, all by design.
- **New sign-off rule (owner, Dec 25):** keep README.md up to date
  after every major change. A branch that changes anything the README
  describes (modules, roles, permissions, services, setup, the go-live
  list) must update the README in the same branch, or it is not signed
  off.

### 2026-12-25 20:00 UTC: fb98aec signed off (Recently deleted: enquiries and notes)

- **SIGNED OFF** for the merge into main. `npm run check`: 107 suites /
  578 tests, web export. Uses `deleted_items` / `restore_item` from
  `chapters_and_restore`, which check the Enquiries or Content right per
  branch; no database change. Tokens only; curvaxure only.
- README rule met: the Recently deleted row was updated in the same
  commit; the rule is added to agent-guide, ai-workflow-rules,
  CLAUDE.md and AGENTS.md.

### 2026-12-25 20:50 UTC: feat/saas-visual-check signed off (ea1b938)

- **SIGNED OFF** for the merge into main. Checked as main 2f8f8bc + the
  branch: clean merge; `npm run check` 107 suites / 578 tests, web
  export (one attendance offline test is flaky under full load; passes
  alone, same without the branch); local reset + pgTAP 71 files / 1,589
  PASS (guard test 86 passes with `is_platform_staff`).
- `20261225190100_platform_staff_requests` keeps the 170700
  `check_request` body and adds the platform staff branch; the lead
  applies it to the hosted project.
- README: visual check note present; the pgTAP count must read 71 after
  the merge (asked in the same merge).
- First browser look at canvas vs app: close match. Follow-up, not
  blocking: phone My pay rows cut the title; the canvas puts the month
  alone on the first line.

### 2026-12-25 20:55 UTC: fix/pay-row-title signed off (7efdd92)

- **SIGNED OFF**. My pay rows: month alone as the title, branch leads
  the second line (canvas T-Pay); one file; tsc clean; teacherPay Jest
  4/4. Follow-up from the visual check, built on it rather than redone.
- Open: `20261225190100_platform_staff_requests` is not on the hosted
  project yet (main build stopped since 19:52 UTC).

### 2026-12-26 09:40 UTC: 63875f1 signed off (closed-centre purge, teacher library)

- **SIGNED OFF**. Local reset + pgTAP 72 files / 1,608 PASS (test 91:
  denied callers, due-date guard, no second purge, the other centre's
  rows and login untouched, R2 queue). `purge_centre` /
  `purge_due_centres` backend-only, revoked from the API, allow-listed;
  ledger and receipt deletes only inside a backend purge of that
  centre; `purge-files` checks the secret in constant time; keys come
  only from the purged centre's rows. `library_subjects` teacher-only,
  own branches, policy-gated; the screen is read only.
- README, tracker, saas-plan, M2/M5 specs and S05 updated (README rule
  met). Lead applies `20261226000100` to the hosted project after merge.
- Flaky test (not from this change): attendance "no network" builds
  lectures from `Date.now()`; fails about one run in two even alone.
  Lead to make it deterministic.

### 2026-12-29 14:10 UTC: 54dd695 signed off (delete status rule)

- **SIGNED OFF**. `npm run check` 109 suites / 584 tests, web export;
  local reset + pgTAP 73 files / 1,612 PASS. The 16 functions had 17
  `no_data_found` raises on main; none are left after the migration.
  Table deletes use `count=exact` and answer `not_allowed` on 0 rows.
  README and code-standards updated.
- Notes (not blocking): `lecture_for_change` / `lecture_for_substitute`
  also serve cancel, reschedule and restore lecture and set_substitute,
  which now answer 403 for a missing lecture; `remove_substitute` and
  `platform_cancel_delete` described a state, not a missing row, and now
  read "Not allowed" (409 is an option).

### 2026-12-29 14:20 UTC: d4e5940 signed off (state answers)

- **SIGNED OFF**. pgTAP 73 files / 1,614 PASS; `npm run check` 109 /
  584, web export. `remove_substitute` resolves the lecture (403 when
  missing) before its "no substitute" check, and
  `platform_cancel_delete` runs `platform_check` first, so only the
  "nothing to do" case answers 400 with its hint. README and
  code-standards notes in.
- Hosted project is paused: apply `20261229000100` then
  `20261229000200` (in that order) once it is back.

### 2026-12-30 08:55 UTC: bbab686 (price per student): fix requested

- Checks pass: `npm run check` 109 / 588, web export; pgTAP 74 files /
  1,623 PASS. Trial keeps its cap; paid plans uncapped; quantity
  helpers backend-only and allow-listed; invoices use the charged
  amount; README, M2 and S06 updated.
- **Not signed off yet.** The site and billing copy say each bill counts
  the active students on that day, but the quantity is only set at each
  charge for the next cycle, so a bill uses the count from the previous
  bill (a year old on yearly plans). Asked for a daily quantity sync
  (recommended) or copy that says so.

### 2026-12-30 09:15 UTC: 21424e2 signed off (price per student)

- **SIGNED OFF**. Nightly `billing-quantity-sync` (20:15 UTC) sets each
  paid subscription's next charge to today's students; the count is
  noted only after Razorpay accepts it; a waiting downgrade keeps its
  plan id; helpers backend-only and allow-listed. Copy now says "the
  night before it", which matches. `npm run check` 109 / 589, web
  export; pgTAP 74 files / 1,630 PASS. README cron table updated.
- Hosted (paused): apply `20261229000100`, `000200`, `20261230000100`
  in order; deploy `billing-quantity-sync` and `purge-files`.

### 2026-12-30 09:30 UTC: hosted caught up; README 8761b39 checked

- Hosted project lists every migration through `per_student_pricing`.
- 8761b39 (README only): the function count of 25 matches
  `supabase/functions` and `functions:deploy`; the hosted note (no Edge
  Functions deployed, no Vault dispatch secrets) is accurate. Fine.

### 2026-12-30 09:15 UTC: 7867f7a signed off (Graphite dark theme)

- **SIGNED OFF**. Matches the owner's pick (option E) after asking for
  black and dark grey with no yellow tint. Only the dark neutrals and
  the dark accent blocks of `clients/demo` and `clients/_template`
  changed; light theme untouched; no old warm dark values left. Tests:
  no yellow cast, four contrast pairs >= 4.5:1. `npm run check` 109 /
  591, web export. ui-context, README, tracker updated.

### 2026-12-30 10:40 UTC: demo centre (b090cec, 43fcc8f): fix requested

- Good: no passwords in the script, no platform staff, every row on the
  demo centre, test domains only; removal scoped to the demo centre;
  logins script checks its count and removes the helper; README
  section. Hosted after the load: 1 centre (demo), only the owner has a
  password, no profiles outside demo.
- **Not signed off yet.** Copied seed lines delete notifications and
  outbox rows `where created_at >= now()` as postgres with no centre
  filter, which on a shared project can remove another centre's notices
  committed during the run. Asked to scope all four to the demo centre
  (in the build, with a check) and scope the notice counts.
- Process: it was loaded on hosted before sign-off (harmless here).

### 2026-12-30 10:50 UTC: demo centre signed off (7b32d82)

- **SIGNED OFF**. Every delete in `supabase/demo-centre.sql` is scoped
  to the demo centre (chat push outbox by the demo messages); counts and
  exists checks filter on the centre or the fixed demo ids; the build
  fails on any unscoped one. `apply_late_fines()` / `snapshot_month()`
  stay project-wide (same as the nightly jobs); a README line asked.
  The hosted copy needs no reload.

### 2026-12-30 11:00 UTC: 61d1a64 signed off (selected menu label colour)

- **SIGNED OFF**. Text passes a flattened style object, never an
  array; SideNav's edge style is a module constant; no `style={[` left
  in `src/` or `app/`. `npm run check` 109 / 591, web export.
- Follow-up asked (not blocking): a code-standards line and a lint or
  test guard against style arrays on NativeWind components.

### 2026-12-30 11:10 UTC: 265e2a8 checked (style array guard)

- In main. The ESLint `no-restricted-syntax` rule flags an array in any
  `*style` JSX attribute (checked with a probe file); `npm run lint`
  clean; code-standards line under Styling. Follow-up done.
