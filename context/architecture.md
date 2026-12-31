# Architecture Context

> **SaaS build (2026-12-24 on).** This repo is now a multi-centre SaaS:
> one shared app and one shared Supabase project for every tuition centre
> (solo tutors and coaching institutes), branded at runtime per centre.
> `context/saas-plan.md` is the source of truth and wins over anything
> below. Old rules that no longer hold: one backend per client and
> `clients/<id>` builds (branding is per centre at runtime); "4 to 10
> branches" (any number, by plan); the old requirements doc as the source
> of truth (now the SaaS canvas, `design/`, and
> `context/roles-and-permissions.md`); "stop and ask" and "do not add
> screens the spec does not ask for" (the owner gave full autonomy: make
> the best choice, note it in the spec, and add the screens a module
> needs). Parallel agents: read `context/agent-guide.md`.

Items marked **(guess)** are my choices or assumptions and are not yet
confirmed by the owner. Versions were checked on 2026-12-09: Expo SDK 58
(React Native 0.88, released 2026-10-15) is current. Pin exact versions in
`package.json` when the repo is created and record them in
`progress-tracker.md`.

## White-label: one install per client (decided 2026-12-09)

The app is sold as a personalised app to each tuition owner ("client").
The owner decided each client gets **a separate backend and database**,
because different owners can need the app to work differently.

### What each client gets

| Piece | Per client | Notes |
| --- | --- | --- |
| Supabase project | Own project (Pro, Mumbai region) | Own Postgres, Auth, Edge Functions, secrets. No tenant id in tables; the `branch_id` model is unchanged. |
| R2 bucket | Own bucket (`tuition-<client-id>`) | Own access keys, used only by that client's Edge Functions |
| Email sender | Own verified domain or subdomain in Resend | e.g. `noreply@mail.<owner-domain>`, held in the `EMAIL_FROM` Edge Function secret; staging uses `noreply@mail-staging.curvaxure.com` |
| App build | Own EAS build profile, bundle ids, icons, name | `clients/<client-id>/config.ts` |
| Store listing | On the owner's own Google Play and Apple accounts | Owner pays store fees |
| Web app | Own Cloudflare Pages project and domain | e.g. `app.<owner-domain>` |
| Push | Own Expo project id (per app) | Push tokens live in the client's database |
| Sentry | Free Developer plan (1 user, about 5,000 errors a month), events tagged with `client_id`, no personal data | Decided 2026-12-09 |

Code is shared: **one repository, one `main` branch, no forks per
client.** Every client runs the same app code, migrations and Edge
Functions.

### How clients can work differently without forking

1. **Feature flags (on/off modules):** `clients/<id>/config.ts` has a
   `features` object (e.g. `quizzes`, `doubtForum`, `enquiries`,
   `teacherPay`, `selfAbsence`, `offlineAttendance`). Build-time flags
   hide routes and tabs; the same flags are copied into the client's
   `app_settings` table so Edge Functions and RLS can refuse disabled
   features too.
2. **Settings (behaviour inside a module):** rows in `app_settings` that
   the SuperAdmin can change in the app, e.g. fee due day default, grace
   days before a late fine, whether teachers can cancel lectures, receipt
   footer text.
3. **Client-only features:** if one owner needs something no one else
   does, it is built once in the shared code behind a new flag that is
   off for everyone else. Never a `if (client === 'x')` check, never a
   separate branch.
4. Tables for every module exist in every client database (migrations are
   identical everywhere); a disabled module simply has empty tables.

### Setting up a new client (onboarding)

A script `scripts/new-client.ts` plus a checklist in
`clients/_template/README.md` (guess at the exact steps):

1. Copy `clients/_template/` to `clients/<client-id>/`; fill name, ids,
   colours (contrast check runs), feature flags, store text; add icon,
   splash and logo.
2. Create the Supabase project with the Supabase Management API or CLI
   (Mumbai region), save its URL, anon key and service key as secrets
   (GitHub environment `client-<id>` and EAS environment variables).
3. Create the R2 bucket and an access key scoped to it; save as Edge
   Function secrets.
4. Verify the email sender domain in Resend (owner adds DNS records).
5. Run `supabase db push` and deploy all Edge Functions to the new
   project; run the production seed (roles, first SuperAdmin, default
   settings, feature flags).
6. Create the EAS project and build profile; build; submit to the
   owner's store accounts (owner invites us as a developer/admin user on
   their Play Console and App Store Connect).
7. Create the Cloudflare Pages project for the web app on the owner's
   domain.
8. Add the client to `clients/registry.json` (id, Supabase project ref,
   environment name, release ring) so rollouts include it.

Target: a new client from signed contract to store submission in one
working day, excluding store review time. (guess)

### How updates reach every client

- **Database migrations:** a GitHub Actions workflow reads
  `clients/registry.json` and runs `supabase db push` for each client
  project, one at a time: staging first, then every client directly
  (owner, 2026-12-10: no pilot client, no waiting period).
  It stops on the first failure and reports which clients are on which
  migration. Each database records its applied migrations
  (`supabase_migrations` table), so a failed client can be retried
  alone.
- **Migrations must be backward compatible** (expand, then contract),
  because older app versions stay on phones for weeks: add columns and
  tables first; remove or rename only in a later release once no
  supported app version uses them.
- **Edge Functions:** deployed per client project by the same workflow,
  right after that client's migrations.
- **App code:** JS-only changes go out with EAS Update, one update per
  client (each client has its own EAS project/channel). Native changes
  need a new store build per client, submitted to each owner's store
  account; a script loops over the registry.
- **Minimum version check:** each client's `app_settings` holds
  `min_app_version`; the app shows "Please update" if it is older.
- **Backups:** Supabase Pro daily backups per project, plus (Phase 3) a
  weekly export of each client database to that client's R2 bucket.

### Cost per client (checked 2026-12-09, USD, rough)

Supabase bills per organisation: Pro is $25 a month per organisation,
includes $10 compute credit (covers one Micro project), and each extra
project adds about $10 a month (Micro compute). Usage quotas (storage,
egress) are shared across the organisation.

| Item | If we host all clients in our Supabase org | If each owner has their own Supabase org |
| --- | --- | --- |
| Supabase | $25 total + about $10 per client after the first | $25 per client |
| R2 | $0 up to 10 GB per account, then about $0.015/GB-month | same |
| Resend | Free tier per account (3,000 emails/month) (guess: verify limit) | same |
| Expo EAS | Free, or Starter $19/month for our org if builds exceed the free quota | same |
| Store accounts | Owner pays: Google Play about $25 once, Apple about $99 a year | same |
| Domain | Owner pays, about ₹800-1,500 a year | same |

So hosting is roughly **$10-35 a month per client** depending on who
holds the Supabase account, plus the owner's store and domain fees.
**Decided 2026-12-09: separate accounts per client.** Each client gets
its own Supabase organisation, Cloudflare (R2) account and Resend
account, and that client's data lives only there (right-hand column:
about $25 a month per client for Supabase). We are given access to each
one; rollouts loop over every client's accounts. Because we still
process the owner's student data, each owner contract needs a data processing agreement (the owner
is the data fiduciary under DPDP; we are the processor), and an exit
plan: on termination we export their database and files and hand over
or delete the project.

## Stack

| Layer | Technology | Role |
| --- | --- | --- |
| App framework | Expo SDK 58 + React Native + TypeScript (strict) | One codebase for Android, iOS and web |
| Routing | Expo Router (file-based) | Screens, role-based route groups, deep links, web URLs |
| Styling | NativeWind v4 (Tailwind 3 classes for RN) with tokens from `ui-context.md` | Same styling on web and native. v4 chosen 2026-12-09 because npm `latest` was 4.2.7 (v5 still RC); move to v5 once it is stable. |
| UI primitives | Own small kit in `src/components/ui/` built on RN primitives | Buttons, inputs, cards, lists. No big UI library, to keep bundle small and look consistent. One exception (owner, 2026-12-15): calendars use `react-native-calendars` (pure JS, web and native), wrapped as `AppCalendar`. |
| Icons | lucide-react-native | Stroke icons, same set on all platforms |
| Server state | TanStack Query v5 | Fetching, caching, retries, refetch on focus, offline-persisted cache |
| Client state | Zustand | Small global state only: active branch, academic year, language, account switch |
| Forms | react-hook-form + zod | Forms with schema validation; the same zod schemas validate Edge Function input |
| Lists | @shopify/flash-list | Long lists (students, attendance sheet, dues) on low-end Android |
| i18n | i18next + react-i18next | English only for now; all UI strings still live in `locales/en.json` so a language can be added later |
| Dates | date-fns + date-fns-tz, business time zone Asia/Kolkata (IST only, confirmed 2026-12-09) | Lecture times, due dates |
| Database | Supabase Postgres (region Mumbai, ap-south-1) (owner confirmed 2026-12-10) | All business data; RLS enforces branch and role |
| Auth | Supabase Auth behind `authService` | Password login, sessions, password reset |
| Server logic | Supabase Edge Functions (Deno, TypeScript) behind `api` | Privileged actions: account creation, payments + receipts, transfers, promotion, signed file URLs, exports |
| Scheduled jobs | pg_cron + Edge Functions | Notification outbox, nightly dues snapshot, backups (Phase 3). Never automatic fee reminders |
| Realtime | Supabase Realtime behind `realtimeService` | Live updates for staff screens only (see invariants) |
| File storage | Cloudflare R2 (S3 API) behind `fileService` | Notes, submissions, receipts, report cards, logos |
| Video | YouTube unlisted, played in an embedded player (react-native-youtube-iframe on native, iframe on web) | Recordings; decided to stay on YouTube |
| Live classes | Google Meet link stored per lecture (decided 2026-12-09) | Opened with Linking, never embedded. Meet's free plan allows about 100 people and group calls of up to 60 minutes (Zoom free stops at 40), so MVP classes fit in 60 minutes; longer classes need the centre's paid Workspace plan or a restarted call |
| Push | expo-notifications + Expo Push Service; Web Push (VAPID) for browsers | Push to Android and iOS, and to the web app in browsers that allow it (decided 2026-12-09: in MVP because it is free; browser push services charge nothing) |
| Email | Resend (owner created the account 2026-12-09) | Login details, receipts, reset links, announcements digest |
| PDF | pdf-lib inside Edge Functions | Receipts (MVP), report cards (Phase 2) |
| Excel | SheetJS (xlsx) inside Edge Functions | Report exports (Phase 2) |
| Error tracking | Sentry (@sentry/react-native), PII scrubbed | Crash and error reports from app and functions (owner confirmed 2026-12-10) |
| Build / release | EAS Build, EAS Submit, EAS Update | Store builds and over-the-air JS updates |
| Web hosting | Cloudflare Pages, static/SPA export of Expo Router web | Admin and student web app (owner confirmed 2026-12-10) |
| CI | GitHub Actions | Typecheck, lint, tests, RLS tests, web export, EAS build on tags |
| Tests | Jest + React Native Testing Library; pgTAP via Supabase CLI; Maestro (mobile E2E) | Unit, RLS/SQL, end to end |

### Why these choices

- **Expo Router**: file-based routes give real URLs on web (Admins will
  mostly use desktop browsers) and route groups map neatly onto roles.
- **TanStack Query instead of Redux**: almost all state is server state.
  Query gives caching, retries and a persisted cache for weak networks
  with very little code. Zustand covers the few bits of local state.
- **NativeWind**: one styling system that renders the same on web and
  native; tokens live in one Tailwind config. Alternative considered:
  Tamagui (more powerful, heavier learning curve) and gluestack-ui (more
  ready-made components, but larger and more opinionated).
- **Edge Functions for privileged writes**: account creation, money and
  bulk moves need the service key, audit entries and multi-table
  transactions. Keeping them server side means the app never holds broad
  write rights.
- **White-label from one code base**: `app.config.ts` reads a client
  config (`clients/<client-id>/config.ts` + assets) selected by the
  `CLIENT` environment variable at build time (default `demo`; ids
  starting with `_` and unknown ids are rejected). It puts `clientId`,
  `accent` and `features` in `extra`; the app reads them with
  `getClientConfig()` / `useFeature()` (`src/lib/`) and the root layout
  applies the accent colours as CSS variables with NativeWind `vars()`.
  Expo's config loader does not transpile imported TypeScript, so
  `clients/index.ts` lists the clients statically and files in
  `clients/` import each other with explicit `.ts` extensions (loaded by
  Node's built-in type stripping; `import type` for types, no enums).
  `clients/package.json` marks the folder as ES modules. Each client has its own
  EAS build profile, bundle ids, store listing and theme colours. No
  client-specific code paths in `src/`.
- **One app, not three**: all roles share one binary and route by role
  after login. Simpler store listings and one review. Staff and student
  experiences are separated by route groups and RLS, not separate apps.

## System Boundaries

Single repository, single Expo app (no monorepo for MVP (guess)).

- `clients/<client-id>/` — per-client white-label config: `config.ts`
  (app name, slug, bundle ids, primary/highlight colours, support
  contact, store listing text) and `assets/` (icon, splash, logo). Backend
  keys for the client live in EAS environment variables and GitHub
  environment secrets, not in this folder. `config.ts` also holds the
  `features` flags.
- `clients/types.ts` — the `ClientConfig` type and `FEATURE_NAMES`;
  imported by `app.config.ts` and by the app, so no React Native imports.
- `clients/index.ts` — static registry of buildable client configs
  (one line per client). `app.config.ts` reads it.
- `clients/registry.json` — list of live clients with their Supabase
  project ref, GitHub environment and release ring. Used by rollout
  workflows.
- `scripts/` — `new-client.ts`, `rollout-migrations.ts`,
  `build-all-clients.ts` (no app code here).
- `clients/_template/` — the starting point for a new client.

- `app/` — Expo Router routes only. Each file imports a screen from
  `src/features/*` and adds layout or guard logic. No data fetching or
  business rules here.
- `app/(auth)/` — sign-in, forgot password, change password, consent.
- `app/student/`, `app/teacher/`, `app/staff/` — one folder per
  experience, so every URL starts with the role (`/student/timetable`,
  `/teacher/timetable`). Decided 2026-12-09: route groups (`(student)`)
  do not add to the URL, so two roles' screens would share one address.
  `staff` serves both Admin and SuperAdmin; SuperAdmin-only routes live in
  `app/staff/super/` and are guarded. `/` redirects to the signed-in
  role's home.
- `src/features/<feature>/` — one folder per feature (timetable,
  attendance, fees, content, announcements, accounts, setup, dashboard,
  enquiries, exams ...). Holds that feature's screens, components, query
  hooks (`queries.ts`), mutations (`mutations.ts`), zod schemas
  (`schema.ts`) and query keys. Features may import from `src/services`,
  `src/components`, `src/lib`, never from another feature's internals
  (only from its `index.ts`).
- `src/services/` — the portability wrappers. The only place that imports
  `@supabase/supabase-js` or an R2/S3 client:
  - `supabaseClient.ts` — the single client instance
  - `authService.ts` — signIn, signOut, changePassword, getSession,
    onAuthChange, requestPasswordReset, account switch
  - `api.ts` — typed table reads/writes and `callFunction(name, input)`
  - `fileService.ts` — `uploadFile` (sign, PUT with progress, confirm),
    `getFileLink` (view or download); `functions.ts` — `invokeFunction`
    and the function error codes
  - `realtimeService.ts` — subscribe/unsubscribe to a channel
  - `notificationService.ts` — push token registration, permission prompt
- `src/components/ui/` — design-system primitives from `ui-context.md`.
- `src/components/` — shared composite components (AppShell, RoleTabBar,
  SideNav, BranchPicker, EmptyState, ErrorView, DataTable).
- `src/lib/` — pure helpers: money (paise ⇄ ₹ display with Indian
  grouping), dates (IST), permissions (`can(user, 'fees')`), errors,
  i18n setup, query client setup.
- `src/stores/` — Zustand stores (session context, active branch, year,
  language).
- `src/types/` — `database.types.ts` generated by `supabase gen types`,
  plus shared domain types. Never hand-edit the generated file.
- `locales/` — `en.json` (English only for now).
- `supabase/migrations/` — SQL migrations: tables, RLS policies, helper
  functions, triggers. The only way the schema changes.
- `supabase/functions/` — Edge Functions, one folder each; shared code in
  `supabase/functions/_shared/` (auth check, zod schemas, audit, R2,
  email, push, pdf).
- `supabase/tests/` — pgTAP tests, especially one RLS test file per role.
- `supabase/seed.sql` — local/staging seed: 2 branches, users for every
  role, a timetable, fee plans.
- `e2e/` — Maestro flows.

- `scripts/` — dev scripts, e.g. `db-test.mjs` (runs the pgTAP files
  against the linked project without Docker).

Folders are created by the unit that first adds code to them, not ahead
of time as empty `.gitkeep` placeholders.

Database work runs against the hosted staging project for now (decided
2026-12-09: no Docker on the dev machine): `npm run db:push`,
`db:test`, `db:types` all pass `--remote`. Tables that are deliberately
not branch-scoped: `academic_years` (shared by all branches),
`profiles` (a teacher has several branches; a student's branch comes
from the enrolment), `app_settings` (one database per client).
`audit_log` carries the branch of the row it records.
- `context/` — these docs and specs.

### Shared code across web and native

- Default: one `.tsx` file works everywhere.
- Platform files (`Foo.web.tsx`, `Foo.native.tsx`) only where an API
  differs: secure storage, file picking/download, PDF viewing, push.
- Layout adapts by width, not platform: below 768 px use bottom tabs,
  768 px and up use a side navigation (useful on tablets too).

## Storage Model

- **Postgres (Supabase)**: every business record. Every business table has
  `id uuid`, `branch_id`, `academic_year_id` (where meaningful),
  `created_at`, `created_by`, `updated_at`, and `deleted_at` on people and
  content tables. Money is stored as integer paise (`bigint`), never
  floats. Times are `timestamptz`, shown in Asia/Kolkata.
- **Cloudflare R2**: all files (notes, images, submissions, receipt and
  report card PDFs, branch logos). Postgres stores only the object key,
  size, mime type and owner. Bucket is private; access only through
  short-lived signed URLs (uploads 10 minutes, views 2 minutes) issued by an Edge Function
  after the same permission check RLS would apply. Key layout:
  `{branch_id}/{year_id}/{area}/{uuid}.{ext}`; files not tied to a year
  (logos) `{branch_id}/{area}/{uuid}.{ext}`. The extension comes from
  the type, never the user's file name. Upload: `sign-file-url` gives a
  PUT link whose signature covers the Content-Type, the app sends the
  bytes straight to R2, then asks the function to confirm (it checks the
  object's size and type in R2 before the row becomes `ready`). View:
  the caller must be able to select the `files` row. Each feature adds
  its area to `can_upload_file()` / `can_view_file()` (Unit 09, spec
  `context/specs/09-files.md`).
- **YouTube**: recordings, unlisted; Postgres stores the video id only.
  The app plays them in an embedded player for logged-in students of
  that batch and never shows or copies the link. (A link shared outside
  can still be watched; accepted.)
- **Device**: session tokens in secure storage (Keychain/Keystore via
  expo-secure-store, using an encrypted-blob pattern because the session
  is bigger than SecureStore's per-item limit); on web, Supabase's default
  localStorage. TanStack Query cache persisted to AsyncStorage for
  read-only offline viewing (timetable, announcements, dues, last
  attendance). Downloaded notes (Phase 3) in the app's private document
  directory.
- **Dashboard trends:** a `monthly_stats` table (branch, year, month,
  students, attendance %, collected, pending) filled by pg_cron on the
  1st of each month and updated nightly for the current month. Month and
  year trend views read from it, so old months never need recomputing.
- **No separate cache server.** Dashboard numbers come from SQL views;
  if they get slow, add materialised views refreshed by pg_cron.

## Data Model Summary

Table list is in the requirements doc. Rules that shape every table:

- Batch = class + board + medium + shift + branch + academic year.
- Organisation setup (Unit 07): `boards` and `mediums` are shared by
  every branch (SuperAdmin writes); `rooms`, `classes` and `subjects`
  belong to a branch (Academics switch writes); `batches`,
  `batch_subjects`, `batch_holidays` and `batch_fees` belong to a branch
  and year, and the rows hanging off a batch copy its branch and year in
  a trigger. `branding` is one row per branch (logo key, receipt
  footer). Classes and subjects can be shared between branches (owner,
  2026-12-10): each branch keeps its own rows, and a change made in
  setup is applied to the branches (SuperAdmin) or batches (Admin) the
  person picks, matched by name, in one transaction (`apply_class`,
  `apply_subject`; holidays through `save_holiday`; the current year
  through `set_current_year`, Unit 08). Setup rows are deactivated (`is_active`), not deleted, and a
  row's branch never changes. Rows of an ended academic year are
  read-only for everyone but the SuperAdmin (`guard_past_year()`).
- Consent (Unit 05): `policy_versions` (one current; text shared by
  all clients, `{centre}` filled in by the app; a new version is a
  migration and asks everyone again) and `consents` (per student and
  version, method `app` or `paper`, withdrawn_at). Not branch-scoped:
  they belong to the student.
- A student is in exactly one branch and one batch at a time (unique
  active enrolment per student).
- Enrolment links student to batch per year; promotion closes one
  enrolment and opens the next. History is never overwritten.
- `teacher_assignments` has from/to dates, so current and upcoming
  assignments coexist.
- Timetable (Unit 13): a weekly rule (`lecture_series`: batch, subject,
  teacher, room, weekday, times, dates) writes one dated `lectures` row
  per week; one-off lectures have no rule. Editing a rule rewrites only
  lectures still to come that were not changed on their own
  (`is_custom`); `series_date` stops a moved lecture being made again.
  Exclusion constraints refuse overlapping scheduled lectures per room,
  teacher (across branches) and batch. Holiday lectures are kept and
  marked when read. Reads go through `timetable(from, to, ...)` (names
  for every role, 62 days at most); writes through `save_series`,
  `end_series`, `save_lecture` (Academics switch). `lecture_changes`
  logs each change to one lecture. Spec
  `context/specs/13-timetable-backend.md`.
- Lecture changes (Unit 15): `cancel_lecture` (reason required),
  `restore_lecture`, `reschedule_lecture` for the lecture's teacher
  (setting `teachers_change_lectures`, default on) and Academics Admins,
  only before it starts. The `lecture_changes` trigger notifies the
  batch's students, the teachers involved and (for a teacher's change)
  the Academics Admins, by inbox and push only (`notify(..., p_email =>
  false)`). Spec `context/specs/15-lecture-changes.md`.
- Attendance (Unit 16): one row per lecture and student (present,
  absent, late), written only by `save_attendance` (the whole sheet;
  safe to repeat, so offline sends never conflict). The lecture's
  teacher marks from its start until 48 hours after its end; Academics
  Admins any time in a current year. Reads: `attendance_sheet`,
  `attendance_board` (a day's lectures with counts), `student_attendance`.
  Spec `context/specs/16-attendance.md`.
- Self absence (Unit 17): `leave_requests` (student, batch, from/to
  date, reason, status pending/approved/rejected/withdrawn, call note,
  decided by). Written only by `request_leave`, `withdraw_leave` and
  `decide_leave` (Academics Admins or SuperAdmin; call note required).
  Approved leave makes the student `on_leave` on the batch's lectures
  those days (attendance status `on_leave`, locked on the sheet). In the
  Realtime publication for the Admin screen. Role checks in functions
  use `is distinct from` / `coalesce`, because a student held at a gate
  has a null role. Spec `context/specs/17-self-absence.md`.
- Fees are a ledger: plans, installments, adjustments, payments, refunds.
  MVP plan type is **two installments** (decided 2026-12-09, replacing
  monthly fees). The fee is set **per batch**, so batches can differ:
  `batch_fees` holds the year's total and each installment's amount and
  due date (the Admin sets them per batch; academic year June to May;
  confirmed 2026-12-09). At admission the
  student's `fee_plans` row copies the batch fee, with discount /
  scholarship and opening due on top, and two `fee_installments` rows
  are created. `plan_type` stays so other types can be added later.
  One plan per student, year and branch: a branch transfer (Unit 39)
  carries the unpaid amount to a new plan at the new branch
  (`branch_transfers`, `transfer_student()`).
  Due = installments due to date + opening due + fines − discounts −
  payments + refunds, computed in a view, not stored. Partial payments
  are applied to the oldest unpaid installment. Payments are never edited or deleted, only
  reversed by a negative entry. No GST lines for now.
  Built in Unit 18: credits (discounts, scholarships, waivers,
  payments − refunds) are applied to the opening due, then installment
  1, then 2, computed by `fee_installment_status` (not stored); ledger
  tables are append-only by trigger; reads go through `student_fees`,
  `fee_dues` and `payments_between` (Fees switch or the student). Spec
  `context/specs/18-fees-backend.md`.
- Receipt numbers come from a per-branch, per-year sequence table updated
  inside the payment transaction, so numbers have no gaps or duplicates.
  Format: 4-letter branch code / academic year / running number, for
  example `PUNE/2026-27/0001`. `branches.code` is a unique 4-letter
  uppercase code; the running number restarts each academic year and is
  padded to 4 digits (more digits allowed past 9999). Receipt PDFs are A4
  (decided 2026-12-09).
- Holidays: a holiday calendar **per batch** (decided 2026-12-09), not
  per branch or class, because Classes 10-12 get fewer holidays than
  others. `batch_holidays` (batch, from, to, reason; ranges of one batch never
  overlap, owner 2026-12-10); lectures of a batch inside its holiday are
  skipped.
- Announcements have a status: `draft` → `pending_approval` → `published`
  (or `rejected`). Admins can schedule one for later (decided
  2026-12-09): `publish_at` is set and a pg_cron job publishes it and
  sends the notifications at that time. Teacher posts start as pending; only an Admin with the
  Announcements switch (or SuperAdmin) can publish. Students' RLS only
  returns `published` rows.
- Teacher pay (Phase 2) counts lectures and hours actually taken
  (after cancellations and substitutions). Teachers can read their own
  pay summary and payouts; they have no access to performance views.
- Notifications use an outbox: business writes insert a row into
  `notification_outbox` in the same transaction; a pg_cron job (every
  minute) calls the `dispatch-notifications` function, which sends push
  and email and marks rows sent, with retries.
- Audit log rows are written by triggers on every business table and are
  insert-only (no update/delete policy for anyone).
- Who may manage whom (owner, 2026-12-10): an Admin with the Accounts
  switch creates, resets, renames, deactivates and deletes students of
  their branch and teachers who work in their branch (delete only when
  the teacher works in no other branch); Admins are managed only by the
  SuperAdmin. A teacher's branches: the SuperAdmin adds or removes any;
  an Admin adds an existing teacher to their own branch
  (`find_teacher` by exact username, `add_teacher_branch`) or takes one
  off it (`remove_teacher_branch`, which also drops that branch's
  subjects; never the last branch). New and reset passwords are generated by the server and
  shown once to the Admin (emailed too from Unit 12).
- Deactivate and delete (both in MVP, Admin with Accounts switch or
  SuperAdmin): deactivate blocks sign-in and hides the person from
  active lists; delete sets `deleted_at` (hidden by policy, undo for 30
  days), then a scheduled `anonymise_person()` replaces name with
  "Former student #1234" and clears phone, email and address, while fee,
  attendance and mark rows stay for the accounts. Consent withdrawal and
  data export requests are logged in `data_requests` and handled by an
  Admin in the MVP.

### SaaS website, sign up and onboarding (M1, 2026-12-24)

- `site_leads` (no API reads; `submit_site_lead` for anyone, 5 a day per
  phone or email, a hidden field drops bots). Read by platform staff in
  M2's console.
- Sign up: Edge Function `signup-start` (anon) checks
  `signup_email_state` and `reserve_signup` (5 an hour per email, 300 a
  day) and makes the login; the app verifies the emailed code, then
  `create-centre`. `suggest_centre_code(name)`.
- Onboarding state on `centres` (`onboarding_status` pending, skipped or
  done; `onboarding_steps`), `gstin`; batches get `usual_days`,
  `usual_starts_at`, `usual_ends_at`, `usual_room_id`. Wizard functions:
  `my_centre_setup`, `save_centre_profile`, `save_centre_brand`,
  `save_onboarding_branches`, `save_onboarding_academics`,
  `save_onboarding_batch`, `mark_onboarding_step`, `skip_onboarding`,
  `finish_onboarding`.
- Student import: Edge Function `import-students` (staff; actions
  `template`, `check`, `import` in turns of 25, at most 5,000 rows);
  `usernames_taken(names)`.

## Auth and Access Model

- Every person signs in with username + password. Supabase Auth needs an
  email or phone, so each login gets an internal address
  `{username}@login.{app-domain}` that never receives mail; the parent's
  real email (one per student, kept in the profile) is used for notices
  and reset links. Usernames are **typed by the Admin or SuperAdmin**
  for every account, students included (owner, 2026-12-09, replacing
  generated admission numbers and staff codes), so a centre can use
  its own codes or roll numbers:
  - Rule for all roles: 3-30 characters, letters, digits, `.` `_` `-`,
    starting with a letter or digit; kept as typed (`PUNE-101`,
    `riya.s`). Migration `…1200_manual_usernames`.
  - Unique across the whole client (all branches), ignoring case. The
    create and edit forms check availability as the Admin types
    (`username_available()`, Unit 10) and show "already taken"; the Admin
    then picks another. The form may pre-fill a suggestion (`firstname.
    surnameYY` for staff), which the Admin can overwrite.
  - An Admin (Accounts switch) or SuperAdmin can change a username later
    (`change-username` function, Unit 10): it updates `profiles.username`
    and the internal login address together, writes the audit log, and
    the person is told the new username (email to the parent or staff
    member). Passwords and sessions are unchanged.
  - Typing is case-insensitive at sign-in: the app trims and lower-cases
    for the login address.
  - The admission number stays, as a separate field on the student
    record (Unit 10), not the username: 4-letter branch code + 2-digit
    admission year + 3-digit serial per branch per year (`PUNE26001`),
    generated at admission, kept if the student changes branch, shown
    on the profile, lists and receipts. Roll numbers used as usernames
    need a class prefix (`9A-101`) to stay unique.
- The app reads the user's Admin permission switches with the profile
  (`MyProfile.permissions`; SuperAdmin gets all) only to hide menu
  items; RLS and Edge Functions still enforce them. The branch and
  year a staff member is looking at are client state (`src/stores/
  scope.ts`, reset on sign-out) and go into every scoped query key.
- Accounts are created only by the `create-account` Edge Function, called
  by an Admin (Accounts switch on) or SuperAdmin. There is no sign-up
  screen; public sign-ups are disabled in Supabase Auth.
- First login sets `must_change_password`; the app routes to change
  password, then to consent (students) before anything else (built in
  Unit 05). `my_gate()` returns the next gate (`change_password`,
  `consent`, `ok`); `my_role()` returns null until it is `ok`, so every
  policy is gated by default, and only own profile, settings, policy
  text and own consents use `my_account_role()`. A trigger on
  `auth.users` clears `must_change_password` when the password really
  changes; an Admin reset sets it again afterwards. In-app consent goes
  through `give_consent()` only (server sets time, student, method). Consent is
  stored with policy version, date, parent name, relation and device;
  when the policy version changes, consent is asked again at next login.
  (Paper consent is also recorded by the Admin at admission.) These gates
  are also checked by RLS helper `my_gate_ok()` so an app bug cannot skip
  them.
- Password reset: Admin resets from the person's page (temporary password,
  forced change), or the user taps "Forgot password" and the
  `request-reset` function (built in Unit 12 with Resend) emails a reset link to the stored email
  (parent's email for students).
- Role and branch membership live in `profiles`, `staff_branches` and
  `admin_permissions`. SQL helpers `my_role()`, `my_branches()`,
  `has_perm(text)`, `can_act(permission, branch)` (SuperAdmin, or an
  Admin of that branch with the switch), `is_staff_of(branch)`,
  `my_student_id()`, `my_batches()` are `stable security
  definer` and read the user id from one function `current_user_id()`.
  Today that wraps `auth.uid()`; on Neon it would read
  `current_setting('app.user_id')`. Only that function changes.
- RLS policy summary:
  - SuperAdmin: all rows.
  - Admin: `branch_id = any(my_branches())`; money tables also need
    `has_perm('fees')` or `has_perm('pay')`.
  - Teacher: rows of batches/subjects in a live `teacher_assignments`
    row; write attendance only for own lectures.
  - Student: own rows, own batch's rows; insert only own submissions,
    leave requests, doubts.
  - Parent phone and email in a student's profile: readable by Admins of
    the branch and by teachers with a live assignment to the student's
    batch (decided 2026-12-09).
- **Sibling account switch (decided):** several student accounts can be
  signed in on one device. `authService` keeps a list of saved accounts
  (user id, display name, encrypted refresh token) in secure storage;
  one is active in the Supabase client at a time, and switching calls
  `setSession` with the other account's tokens, clears the TanStack
  Query cache and reloads the role home. "Add another child" opens the
  sign-in screen without signing the first child out. Signing out
  removes only that child. Each account registers the device's push
  token for itself, so every child on the phone gets their own alerts;
  the push title starts with the child's first name, and tapping it
  switches to that child before opening the screen. Switching is limited
  to student accounts (staff accounts sign in alone). (owner confirmed 2026-12-10: limit of
  4 children per device)
  Built in Unit 06b: the vault (`accountVault.ts`) holds only the
  children who are not active, so their refresh tokens never rotate
  while saved; every swap parks the current child first and restores
  them if the swap fails; auth events during a swap are ignored.
- Session storage (Unit 04): on native the session is AES-encrypted in
  AsyncStorage with the key in SecureStore (`sessionStorage.ts`); on web
  Supabase's default localStorage (`sessionStorage.web.ts`). Tokens
  refresh only while the app is in the foreground. Sign out is
  `scope: 'local'` (this device only).
- Routing guard: `RequireSection` in each role folder's layout sends
  signed-out people to `/sign-in`, gated people to their gate and a
  wrong role to their own home (Student `/student`, Teacher `/teacher`,
  Admin and SuperAdmin `/staff`). Gate screens use `RequireGate`.
  `startFor(profile)` decides the next stop.
- SuperAdmin branch switching only changes a client filter (the active
  branch); the database already allows all branches. Admins never see a
  branch picker.
- Privileged multi-step actions (create account, transfer, promote, record
  payment, reverse payment, delete/anonymise, export) run in Edge
  Functions that: verify the JWT, load role and permissions, validate
  input with zod, run in one SQL transaction (via an RPC function), write
  the audit log, then enqueue notifications.

## Chat (M4)

Spec: `context/specs/M4-chat.md`. Migration `20261224150100_chat.sql`.

- Tables (tenant tables, centre-scoped by `internal.tenant_table`):
  `chat_conversations` (direct with one row per pair through
  `direct_key`, or group with name, status pending/active/rejected and
  the approving branch), `chat_members` (per person: admin flag, joined,
  left, last read, cleared, hidden, pin, favourite, mute, block),
  `chat_messages` (text, image, file, link, system; never updated; one
  message per file; `client_id` makes sends idempotent),
  `chat_reports` (copy of the last 5 messages, the reporter's branches,
  open or handled; read by the Centre head and those branches' office
  staff through `chat_can_review`), `chat_push_outbox`.
- All reads and writes go through `chat_*` SECURITY DEFINER functions
  (owned by `app_definer`, so the centre policy applies); members may
  also select their rows directly. Who may message whom is one function,
  `chat_can_message(a, b)`; centre policies come from M5's
  `centre_policy(key)` (roles doc defaults until it exists).
- Realtime: Supabase Broadcast from the database (`realtime.send`) to a
  private topic per person, `chat:<user id>`; a policy on
  `realtime.messages` lets each person read only their own topic. Events
  carry ids only; the app refetches (`ChatRealtimeBridge` in the root
  layout).
- Push: `chat_push_outbox` (never the inbox or email), sent by
  `dispatch-notifications` (`claim_chat_push` / `finish_chat_push`),
  woken at once by an insert (`kick_chat_push`, at most every 2 seconds)
  and by pg_cron every minute. Already-read or muted rows are skipped.
- Files: area `chat`, no branch, key `chat/{id}.{ext}`; `files_select`
  lets the uploader and members of the message's chat see it.
### Parent role (SaaS M3)

- Parent logins are optional; the student login stays main. The office
  (Centre head, or admin with Accounts for the student's branch) creates
  one from the student's profile (`create-parent-login` Edge Function)
  or links an existing parent to a sibling. `parent_links` (parent,
  student, relation) is the only link; every parent read goes through
  `is_parent_of(student)` or functions that check it, and the restrictive
  centre policy still applies. Spec: `context/specs/M3-parent.md`.
- A parent reads what their child sees (attendance, published results,
  fees and receipts, lectures, updates) but not content, students rows or
  other people. They may ask for and withdraw a child's leave and send a
  data request; they never pay in the app.
- Shared phone: the device vault keeps at most one parent beside the
  saved children. Child to parent needs the parent's 4-digit PIN, kept on
  the device as a salted SHA-256 (2,000 rounds), five wrong tries remove
  the parent's saved login. Parent to child needs no PIN.
- Chat (M4) reads a parent's children through the internal
  `chat_parent_children(parent)`.

## Notifications

- Push: on login the app asks for permission (after consent), registers
  the Expo push token in `push_tokens` (user, device, platform, last
  seen). Tokens that Expo reports as invalid are deleted.
- Web push (MVP, decided 2026-12-09): the web app registers a service
  worker and a Web Push subscription (VAPID keys per client, stored as
  Edge Function secrets) in `push_tokens` with platform `web`;
  `dispatch-notifications` sends to it with the Web Push protocol.
  Browsers that refuse or do not support it still get the in-app inbox
  and email.
- Email: Resend from a verified sender domain (SPF/DKIM).
- Each notification also lands in the in-app inbox (`notifications`
  table), so nothing depends on push being allowed.
- Fee reminders are sent only by the `send-fee-reminder` Edge Function,
  called by an Admin with the Fees switch (or SuperAdmin) for chosen
  students; no scheduled job sends them. Each send is written to
  `fee_reminders` (student, sent by, sent at, channel) and the audit log.
- Per-user settings: mute announcements; cannot mute fee receipts or
  leave decisions. (owner confirmed 2026-12-10)

## Offline Approach

- MVP is online-first. Persisted query cache lets users read their last
  loaded timetable, announcements, dues and notes list without network,
  with a clear "Offline, showing data from 10:42" banner.
- Writes need network, with one exception proposed: the teacher's
  attendance sheet can be saved offline and sent automatically when back
  online. Built in Unit 16c as a small per-person queue in AsyncStorage
  (not TanStack's persisted paused mutations, because the query cache is
  cleared on every account switch); see `context/specs/16-attendance.md`.
  Server rejects it if the lecture is older than 48 hours. (confirmed
  2026-12-09)
- Phase 3 offline notes: download PDF to app storage, list shows
  "downloaded", files removed on logout.

## Environments and Release

| Environment | Backend | App |
| --- | --- | --- |
| Local | `supabase start` (Docker) with seed data | Expo dev build / Expo Go, web on localhost |
| Staging | Separate Supabase project (free tier), separate R2 bucket | EAS "preview" channel, internal testers, staging web URL |
| Production | One Supabase Pro project per client, Mumbai region, daily backups; one R2 bucket per client | One EAS build profile per client; submitted to the owner's own Play Store and App Store accounts; one web URL per client |

- Only `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`,
  `EXPO_PUBLIC_ENV` and `EXPO_PUBLIC_SENTRY_DSN` are in the app. R2 keys,
  service role key, Resend key live only in Edge Function secrets.
- Migrations are applied to staging by CI on merge to `main`, and to
  client projects by the manual ring rollout described above.
- JS-only fixes ship with EAS Update; native changes need a store build.
- Releasing a change means building and submitting once per client.
  A script loops over `clients/*` to build and submit; each client's
  store review happens on the owner's account (Apple needs a demo
  student login every time).
- See "How updates reach every client" at the top of this file.

## CI (GitHub Actions)

- On every pull request: install, `tsc --noEmit`, ESLint, Jest, start
  local Supabase, apply migrations, run pgTAP tests (RLS per role), and
  `expo export -p web` to prove the web build.
- On merge to `main`: deploy migrations and functions to staging, publish
  EAS Update to the preview channel, deploy web to staging.
- On a version tag: EAS Build for stores, manual approval to production.

## Testing

- Unit (Jest + RNTL): money/date helpers, permission helper, form schemas,
  key components (AttendanceSheet, FeeSummary).
- Database (pgTAP): one file per role proving allowed and denied reads and
  writes per table, fee ledger maths, receipt numbering, audit triggers.
  This is the main safety net for branch isolation.
- Edge Functions: Deno tests for input validation and permission checks.
- End to end (Maestro on Android, later iOS): login + forced change +
  consent; teacher marks attendance; admin records a payment.
- Before each release: manual smoke test on one low-end Android phone.

## Error Handling and Security

- `api.ts` converts Supabase/Postgres errors into one `AppError` type with
  a code (`network`, `not_allowed`, `not_found`, `validation`,
  `conflict`, `invalid_credentials`, `rate_limited`, `account_inactive`,
  `unknown`) and a translated message key (`src/lib/errors.ts`).
  Screens never show raw database errors.
- Edits and deletes of an item the person already had open go through
  `toChangeError()` (2026-12-30): a missing row (PGRST116, P0002, a
  function's `not_found`, an update or delete that matched 0 rows) is
  `gone` ("This was deleted or changed by someone else. Refresh to see the
  latest."), and 42501, which our SQL also answers for a missing item, is
  `change_refused` (names both a deletion and lost access). Storage (R2)
  failures are `storage_failed`, never `not_allowed`.
- Each route group exports an Expo Router `ErrorBoundary` with a retry
  button; queries show inline error states, mutations show a toast.
- Sentry captures unexpected errors with user id and role only (no names,
  phones or emails), consistent with DPDP.
- Input validated on the client (zod) and again on the server (zod in
  functions, constraints and RLS in the database).
- Rate limit sign-in and reset attempts (Supabase Auth settings plus a
  per-username counter in `request-reset`).
- Uploads (decided 2026-12-09): PDF, images (JPG/PNG/WebP), Word
  (DOC/DOCX), PowerPoint (PPT/PPTX) and Excel (XLS/XLSX). No video or
  audio uploads; lecture recordings go to YouTube. Max 10 MB, images
  compressed on device first.

## SaaS: plans, billing and platform console (M2)

- `plans` (codes `trial`, `starter`=Solo, `growth`=Institute, `pro`,
  `enterprise`; limits and feature keys) and `platform_settings` are
  platform tables: everyone reads plans through functions, only the
  platform owner writes them (`platform_save_plan`).
- Centre state comes from the dates (`internal.centre_state`): trial,
  active, past_due (grace 7 days), cancelled (runs to `cancel_at`),
  paused, closed. `my_gate()` returns `paused` first, so every gated
  policy refuses a paused centre; the app sends it to `/paused`.
- Limits: AFTER triggers on branches and profiles raise `plan_limit`;
  features: `plan_feature_enabled()` and the app's `RequirePlanFeature`.
- Billing: Razorpay subscriptions (web only) through `billing-checkout`;
  `razorpay-webhook` verifies the HMAC signature and records payments
  idempotently into `invoices` (GST split CGST/SGST or IGST,
  `INV-YYYY-NNNN`); `invoice-pdf` writes the PDF to R2. Live keys are
  refused unless `RAZORPAY_ALLOW_LIVE=true`.
- Hourly cron `billing-tick` writes paused states and logs closed centres
  due for deletion.
- Platform console `/platform` for `platform_staff` (owner, support,
  sales, billing). Cross-centre `platform_*` functions are postgres-owned,
  listed in `internal.cross_centre_functions`, check the role, and return
  counts and the owner's contact, never students' or staff names.
- Support sign-in needs the Centre head's live grant
  (`support_access_grants`); each visit (`support_sessions`, 15-60
  minutes, reason required) is audited in the centre's audit log. v1
  shows a read-only summary, not the owner's login.

## SaaS: centre policies, staff levels and closing a centre (M5)

- Office staff levels: `staff_permission_levels` (user, one of 13
  permissions, level 0-3 = None/View/Edit/Full). `staff_level(perm)`
  falls back to the old `admin_permissions` switches (counted as Full)
  for staff with no rows; `has_perm()` takes old names, new names (Edit
  or more) and `:view` / `:full`. Only the Centre head writes levels
  (`set_staff_levels`, never their own). Fee changes need `fees_adjust`
  (`require_fees_adjust`); recording needs `fees_record`.
  `can_manage_person` needs Full to delete or deactivate.
- Centre policies: one `centre_policies` row per centre, read through
  `centre_policies_get()` (defaults merged in) and `centre_policy(key)`;
  written by the Centre head (`set_centre_policies`). Attendance marking,
  the window, self absence, lecture changes, teacher announcements,
  anonymous doubts and the content library are checked inside the
  existing functions. Lecture change requests:
  `lecture_change_requests` with `request_lecture_change`,
  `decide_lecture_change`, `withdraw_lecture_change`.
- Support access and tickets use M2's functions (see above).
- Closing: `centre_closures`, `centre_data_export()`, `close_centre(code,
  reason)` (sets `closed`, `delete_after` +30 days, switches logins off),
  finished by the `close-centre` Edge Function as the service role
  (`finish_centre_close`). `delete_my_account()` plus
  `finish_account_deletion()` in `delete-my-account`; students raise a
  delete data request instead.
- Solo tutor: `set_my_teaching(subjects)` / `my_teaching()`; a Centre head
  may hold `staff_branches` rows for teaching. Staff who work at several
  centres keep one login per centre in the device vault, with the centre
  saved beside it (Choose centre).

## Invariants

1. Every business table has RLS enabled with explicit policies. A table
   without RLS fails CI.
2. Every business row carries `branch_id`; every year-scoped row carries
   `academic_year_id`. No query or policy may return rows of a branch the
   user is not allowed to see.
3. Only files in `src/services/` import Supabase or S3/R2 SDKs. Screens and
   features call the wrappers.
4. The service role key, R2 keys and email keys never appear in app code
   or `EXPO_PUBLIC_` variables.
5. Money is integer paise. Payments and receipts are never updated or
   deleted; corrections are reversal entries.
6. Account creation, branch transfer, promotion, payment, reversal,
   anonymisation and exports happen only in Edge Functions, each writing
   the audit log.
7. Files are never public. The app only receives short-lived signed URLs.
8. A student cannot reach any screen except change password and consent
   until both are complete, enforced in routing and in RLS.
9. Students do not hold Realtime subscriptions (free tier allows 200
   concurrent, Pro 500); they rely on push plus refetch on focus. Realtime
   is for staff screens such as leave requests and the attendance board.
   Chat (M4) narrows this: a student or parent holds the one chat
   subscription (their private Broadcast topic) only while a chat screen
   is on screen; staff and teachers hold it while signed in.
10. Schema changes happen only through migrations in
    `supabase/migrations/`; generated types are regenerated in the same
    change.
11. No client-specific logic anywhere (app, functions, SQL). Anything
    that differs between clients comes from feature flags, the client
    config or `app_settings`. One `main` branch serves every client.
12. Every migration is backward compatible with the app versions still
    in use and is applied to every client in the registry; no client is
    left on a different schema except during a rollout.
13. All user-visible text goes through i18n; no hard-coded strings in
    components.
14. Students never get an automatic fee reminder and never see fee
    information on Home; fee reminders are sent only by an Admin action.
