# Progress Tracker

## SaaS build (current)

See `context/saas-plan.md` for the plan, decisions, tenancy design and
unit list. Status 2026-12-25:


## End-to-end fixes: secrets, storage errors, PDF text (2026-12-30)

Branch `fix/e2e-backend`. Every Edge Function secret is read through
`_shared/env.ts` (trimmed: the live R2 access key carried a line break).
R2 failures answer `storage_failed` (502) and the app says "The file
couldn't be saved"; edits and deletes of an item someone else removed say
so (`toChangeError`, codes `gone` and `change_refused`). Receipt, report
card and invoice PDFs keep long text inside its column and print
Indian-script names in Latin letters (`_shared/pdfText.ts`). The changed
Edge Functions need redeploying.

## Dark theme: Graphite (2026-12-30)

Owner found the warm dark greys dirty and picked option E, Graphite, from
the dark theme options page. `BASE_TOKENS.dark` neutrals, the client dark
accents (tint `#3A3214`, text on yellow `#111111`), `ui-context.md`,
README, and token tests (no yellow cast; yellow readable on graphite).

## Price per student (2026-12-30)

Spec S06. Migration `20261230000100_per_student_pricing`, pgTAP 93 (16
tests), Razorpay subscription quantity in checkout and the webhook, a
nightly `billing-quantity-sync` Edge Function and cron, and
the billing, change plan, Console > Plans and website wording. Not yet on
the hosted project (it is paused), together with `20261229000100` and
`20261229000200`.

## Closed-centre purge and teacher library (2026-12-26)

Spec S05. Migration `20261226000100_purge_and_library`, Edge Function
`purge-files`, pgTAP 91 (19 tests), Jest for the teacher library and the
purge helpers. Both items leave the hand-over's "later units" list.

## Hand-over (2026-12-25)

`feat/saas-build` is merged into `main` after the reviewer's final sign-off
(every `feat/saas-*` branch merged; 575 Jest tests, web export, 1,575 pgTAP
tests; hosted schema matches a local reset). Owner checks, in order:

1. Not yet checked by anyone: every screen at 360, 768 and 1280 px in
   light and dark, and on a real device (no session could open a browser).
2. Razorpay test keys, then `RAZORPAY_ALLOW_LIVE` when ready.
3. Real plan prices, brand name, domain and `APP_DOMAIN`.
4. R2 keys, an SMS provider, EAS and push keys.
5. Later units: none from the hand-over list (the 30-day purge and the
   teacher library are built, 2026-12-26).

- Done and merged into `feat/saas-build`: S01-S04 (scaffold and port,
  tenancy, centre sign up and sign in, design tokens), M1 website, sign
  up, onboarding wizard and student import, M2 plans, billing and the
  platform owner console, M3 parent role and PIN switch, M4 chat, M5
  centre policies, office staff levels, support access and closing a
  centre, and the design pass part 1 (UI kit, app shell, sign-in pages,
  notifications, settings, report a problem). Checks: 540 Jest tests,
  web export, 1,563 pgTAP tests.
- Design pass part 2 merged 2026-12-25 (student, teacher, office staff,
  Centre head; specs `M6-*.md`), plus the per-screen top bar
  (`useShellHeader`), chapters per class subject and Recently deleted
  with restore. Checks: 575 Jest tests, web export, 1,575 pgTAP tests.
- Hosted database `wyjnxxubeamuoybmcgmf`: see "Hosted database" in
  saas-plan.md. Every migration is loaded (2026-12-25) and the hosted
  schema hashes the same as a local reset; security advisor shows no
  errors and only the expected warnings (listed there).
- Browser visual check (M7, `feat/saas-visual-check`, spec
  `M7-visual-check.md`, 2026-12-25): every route of every role at 390 and
  1440 px, light and dark, in headless Chromium on the local stack.
  Fixed platform staff sign-in (pre-request gate), seed logins, one page
  head per screen, cut phone titles, hidden doubt names. Still not
  checked: 360 and 768 px, and native builds on a device.
- Owner set-up before launch: Razorpay test keys (then
  `RAZORPAY_ALLOW_LIVE`), real plan prices, R2 storage keys (files,
  import template), an SMS provider (sign up uses an email code for
  now), EAS and push keys, `APP_DOMAIN`, brand name and domain.
- Later units: the 30-day wipe of closed centres (only logged as
  `delete_due` now); teachers browsing other batches' content.
unit list. Status 2026-12-24: S01-S04 done (scaffold and port, tenancy,
centre sign up and sign in, design tokens; specs `S02-tenancy.md`,
`S03-centre-signup.md`, `S04-design-tokens.md`). Modules M1-M5 are built in
parallel threads on their own branches (see saas-plan.md); the lead
thread merges them, applies migrations to the hosted project and does
the design pass (M6). Hosted project `wyjnxxubeamuoybmcgmf`: see
"Hosted database" in saas-plan.md for what is loaded.

- M3 Parent role (`feat/saas-parent`, spec `M3-parent.md`): built
  2026-12-24 and waiting for merge. Migration
  `20261224160100_parent_role.sql`, pgTAP `80_parent_role` (46), Edge
  Function `create-parent-login`, parent screens on phone and web
  (`app/parent/*`), office "Parent logins" card on the student profile,
  parent/child switch with a hashed 4-digit PIN. Chat tab waits for M4's
  `ChatHome`.

- M6 Centre head design pass (`feat/saas-design-head`, spec
  `M6-design-head.md`, 2026-12-25): built on `feat/saas-design-office2`;
  office staff person page and side panel (SA-Admins), branch manager
  column on Branches. Checks not run yet (packages not installed).

Everything below this section is the history
"Hosted database" in saas-plan.md for what is loaded. M2 (plans, billing, owner console) is ready on `feat/saas-billing-console`
(spec `M2-plans-billing-console.md`; Razorpay keys still to add).
M5 (centre policies, office staff levels, support access screens, close
centre / export / delete account, choose centre, solo tutor Teacher view)
is ready on `feat/saas-policies` (spec `M5-policies-permissions.md`; it
already merges M2; migrations 20261224130100-130500 for the lead to apply). Everything below this section is the history
of the single-client Tuition-App it was ported from.

- M1 (website, sign up, setup wizard, student import) built 2026-12-24
  on `feat/saas-website-onboarding`: 8 website pages, email sign up with
  a 14-day trial, 8-step setup wizard, import from Excel or CSV in the
  wizard and on Students. Checks pass (typecheck, lint, format, 455 Jest
  tests, web export); pgTAP 1,295 tests pass. Review fixes: migrations
  renumbered to `202612241401xx`, tests to 70-71, pricing reads M2's
  `public_plans()` with placeholder fallback, `centres.gstin` shared
  with M2 (added only if missing). Open questions:
  sign ups that stop after the email code leave a login with no centre
  (it can resume; clean-up later); SMS code once a provider is chosen;
  plan prices and limits come from M2 (website shows placeholders);
  website copy, brand name and domain are placeholders; no pixel check
  in a browser was possible from the build machine.

Update this file after every meaningful implementation change.

### M4 Chat (branch `feat/saas-chat`, 2026-12-24)

- Status: built and checked locally; waiting for the lead session to
  merge and apply `20261224150100_chat.sql`. Spec `context/specs/M4-chat.md`.
- Done: tables, `chat_*` functions, who-may-message rules and policies,
  Broadcast topics, chat file area, push outbox and sending in
  `dispatch-notifications`; Chat tab for every role, list, conversation,
  info, media, new group, add members, requests, menus and sheets; wide
  split view; staff Chat reports list and detail (More, and the report
  notification opens it). pgTAP `75_chat` (87 checks), Jest
  `features/chat` (19).
- Decisions taken without the owner (owner: "take the recommended
  option"), open until confirmed: policies read from M5's `centre_policy()` with the roles doc defaults
  until M5 is merged; students may not start a chat
  with the Centre head (canvas) but may answer one; teachers message only
  students they teach; office staff only students of their branches;
  group approvers are office staff of the group's branch with the
  Announcements permission; push text shows the message (like WhatsApp);
  phone tabs follow the canvas Chat boards (student Updates moves to
  Home, admin Students/Teachers move under More).
- Shared code touched (merge with care): `can_upload_file`,
  `begin_upload`, the `files_select` policy, `files_area_check`,
  `files_org_logo_branch_check` (area chat added); `navConfig.ts` phone
  tabs; `app/_layout.tsx` (ChatRealtimeBridge); `dispatch-notifications`;
  `tailwind.config.js` (chat tokens); `lib/errors.ts` (chat codes).
- For M3 (parents): replace `chat_parent_children(uuid)`; the parent
  rules in `chat_can_message` and the `/parent/chats` home are ready.
- At merge with M3: `ParentChatsScreen` (`/parent/chats`) should render
  `ChatHome` from `@/features/chat` in place of its "coming soon" note.
- For M5: chat reads `centre_policy('teacher_chat_groups' |
  'student_chat_groups' | 'students_message_students' |
  'parents_message_parents' | 'parents_message_teachers')`.
- Review fixes (2026-12-24): migration renamed `20261224150100_chat.sql`,
  pgTAP `75_chat`, spec `M4-chat.md`; policies from M5; M3 replaces
  `chat_parent_children`, no later chat migration recreates it. Chat
  reports screen added (list, detail with the copied messages, mark
  handled/reopen), reached from the notification and from More.
  Ink text renamed to the shared `text-on-ink` (tones `onInk`,
  `onInkMuted` in Text and Icon), per the reviewer's token set.
- Suggestions (not built): an unread badge on the Chat tab,
  delete for everyone, typing indicators, push on the web.
- Not checked: no browser could run in the build session (the network
  blocks the Chromium download), so the screens were checked by Jest
  only, not by eye at 360/768/1280 px or in dark mode.

## Current Phase

- Planning. Requirements and design agreed (2026-12-09); context files
  written and updated for the owner's answers (fees, since changed to two installments per batch, English
  only, marks only, YouTube only, teacher pay summary, announcement
  approval, white-label per owner, separate backend per owner, sibling
  switch, receipt format, white + #FFDA08 look, status style B, no fees
  on student Home, dashboard trends). Audited against every decision on
  2026-12-09.
- Build started 2026-12-09: Units 01-08 and 06b done and verified on web and
  Android (specs in `context/specs/`).

## Current Goal

- Units 09 (files) and 12a-12c (notifications, email, password reset,
  inbox) are done. 12d (push) app side done 2026-12-15; needs the owner's
  EAS project id and FCM/APNs keys, and a development build. Unit 13 (timetable backend) is done. Unit 14 (timetable
  screens) is done. Unit 15 (lecture changes: cancel, move, restore,
  notify the batch) is done. Units 16a (attendance backend) and 16b
  (teacher Today, attendance sheet) 16c (offline sheet) and 16d (student
  attendance, Admin board) are done: Unit 16 is complete. Unit 17a
  (leave requests backend), 17b (student Leave pages under Me, "On
  leave" on the sheet, Today and the board) and 17c (Admin leave
  requests, live) are done: Unit 17 is complete. Unit 18 (fees ledger,
  record-payment and reverse-payment functions, receipt PDF emailed with
  the PDF attached) is complete. Organisation logo (2026-12-11, owner's
  choice): one logo for all receipts, optional per-branch override
  (spec 09). Unit 19a (fee reminders backend) and 19b (Admin Fees screen: dues
  with reminders, payments with PDF and cancel, batch fees, payment form)
  done. 19c (profile fee card, admission Fee step) and 19d (student My
  fees under Me) done: Unit 19 is complete. Unit 20a (content backend:
  notes, recordings, class notes), 20b (teacher Classes, Admin Content,
  class note on the lecture page) and 20c (student Classroom, embedded
  recording player) done: Unit 20 is complete. Unit 21a (assignments
  backend), 21b (set and grade, To grade on Today) and 21c (student
  answer, marks and reply) done: Unit 21 is complete. Unit 22 (announcements:
  backend, Admin composer and approvals, teacher posts, student and teacher
  feeds) done. Unit 23 (dashboards: today per branch, monthly
  snapshots and trends, stat cards, collection chart, Needs action, branch
  table) done. Unit 24 (audit log viewer, report a problem, hard-coded
  strings test, search/filters pass on the list screens) done; Sentry
  waits for the owner (see specs/24-hardening.md). MVP units 01-24 built.
  Student transfer between branches: Unit 39 (2026-12-15).
  Phase 2: Unit 27 (teacher leave and substitutes: backend, teacher
  "My leave", Admin Leave requests → Teachers with substitute picker)
  done 2026-12-13. Unit 28 (teacher pay: pay months per branch from
  lectures taken, bonus or deduction, close, payouts; teacher My pay;
  flag teacherPay, on for the demo client) done 2026-12-13. Unit 29
  (late fees and refunds: branch late-fee rule, nightly fine per
  installment, waive with reason, refunds on the fee card, Payments tab
  and My fees) done 2026-12-13. Unit 30 (quizzes: builder with
  multiple choice and written questions, publish, one attempt, auto and
  written marks, results; flag quizzes, on for the demo client) done
  2026-12-13. Unit 31 (exams and marks: Admin sets up exams per batch
  with subjects and maximum marks, teachers enter marks or Absent,
  publish results, student results with totals and a chart; no grades)
  done 2026-12-13. Unit 32 (report cards: make-report-card Edge Function
  makes an A4 PDF per student with marks, class average and attendance,
  stored on R2; Admin makes them from the exam page, student downloads
  own) done 2026-12-13. Unit 33 (doubt forum: students ask per batch and
  subject with an optional photo, teachers answer, Academics Admins hide
  with a reason; flag doubtForum, on for the demo client) done
  2026-12-13. Unit 34 (enquiries: Admin lead list with status and
  follow-ups, dashboard count, admit pre-filled from an enquiry; flag
  enquiries, on for the demo client) done 2026-12-13. Unit 35 (year
  rollover: SuperAdmin copies batches, subjects and fees into the new
  year; Promotion wizard per batch promotes, repeats or lets students
  leave, carrying unpaid balances into new fee plans) done 2026-12-13.
  Unit 36 (reports: fee collection, dues, attendance and class
  performance per branch or across branches, with Excel and PDF export
  through the export-report Edge Function; Reports switch, money reports
  also need Fees) done 2026-12-13. Unit 37 (teacher performance: a
  Teachers report with lectures held, attendance marked and on time, exam
  results and homework submitted per teacher and branch; same rights and
  export) done 2026-12-13. Phase 2 units 27-37 are done; MVP units 25
  (multi-client tooling) and 26 (release) are still open.
- Demo data (2026-12-13, owner asked for realistic users):
  `supabase/seed-demo.sql` (`npm run db:seed-demo`, runs once) loaded on
  staging. Adds the Aundh branch, Admins sandeep.kale26 (KOTH) and
  anjali.bhide26 (AUND), Teachers sneha.patil26, amit.joshi26,
  kavita.deshpande26, nikhil.gokhale26, 34 students with full details,
  timetable from 15 June, attendance, fees and receipts (no PDFs),
  homework, class notes, leave, announcements, monthly snapshots. All
  logins use the seed password; all emails are @example.com. The old
  test accounts were deactivated (not deleted).

## Completed
- Requirements and design doc:
  https://claude.ai/artifact/B9WDwRL1SJmt1d4nZo2Lp6
- Context files filled: project overview, architecture, UI context (with
  screens), code standards, AI workflow rules, progress tracker (with the
  build plan).
- Unit 01 project scaffold (2026-12-09), in `tuition-app/`:
  - From the official `create-expo-app` default template (latest stable),
    reset with its `reset-project` script; config files from generators
    (`expo customize`, `tailwindcss init`, `expo lint`).
  - NativeWind v4 with the `ui-context.md` tokens in `global.css` +
    `tailwind.config.js` (token-only colours, 4-pt spacing, radius scale).
  - White-label: `clients/types.ts`, `clients/index.ts` (registry),
    `clients/demo/`, `clients/_template/` (+ README checklist);
    `app.config.ts` picks the client with `CLIENT` (default `demo`);
    accent colours applied at the root with NativeWind `vars()`;
    `useFeature()`.
  - Route group `(auth)` and role folders `student/`, `teacher/`,
    `staff/` (URL prefix per role) with placeholder screens and an
    `ErrorBoundary` each.
  - `npm run check` = typecheck + lint + Prettier check + Jest + web
    export; passes with no warnings. 5 unit tests (client config, flags).
  - Android verified in Expo Go 58.0.6 on emulator `Tuition_API_36`
    (Android 36.1); web export verified (served, token CSS present).
- Unit 02 UI kit, part 1 (2026-12-09): Text/Heading, Icon, Button,
  IconButton, TextField, PasswordField, Card, ListItem, Badge,
  StatusLabel, Banner, Skeleton, EmptyState, ErrorState, Toast in
  `src/components/ui/`; tokens in `src/theme/tokens.ts` with
  `ThemeProvider` / `useTheme()`; dark mode with per-client dark accent;
  Inter + JetBrains Mono; lucide icons; `/dev/ui` gallery (dev only).
  16 tests; `npm run check` passes; verified light and dark on Android.
  Web visual check still to do. Findings in
  `context/specs/02-ui-kit-part-1.md`.
- Unit 03 Supabase + core schema (2026-12-09), on the hosted staging
  project (no Docker): 8 migrations (branches, academic_years,
  profiles, staff_branches, admin_permissions, access helpers, RLS,
  insert-only audit_log with trigger, app_settings, explicit API
  grants); 73 pgTAP tests in 4 files pass through
  `scripts/db-test.mjs`; generated `src/types/database.types.ts`;
  seed loaded on staging and checked through the real Auth/REST APIs.
  Findings in `context/specs/03-supabase-core-schema.md`.
- Unit 04 Service wrappers + sign in (2026-12-09): `supabaseClient`
  (typed), `authService` (encrypted session on native, localStorage on
  web), `api.getMyProfile`, `AppError` with 9 codes, i18n with typed
  `en.json` keys, sign-in screen with client logo and name, role
  routing with a basic `RequireSection` guard, sign out. 50 Jest tests;
  `npm run check` passes; verified on Android and on web at three
  widths in light and dark. Findings in
  `context/specs/04-service-wrappers-sign-in.md`.
- Unit 05 Gates and role routing (2026-12-09): forced password change
  and parent consent, enforced by RLS (`my_gate()`, gated `my_role()`)
  and routing (`startFor`, `RequireGate`, `RequireSection`);
  `policy_versions` (v1 draft text) and `consents`; `give_consent()`;
  trigger clears `must_change_password` on a real password change;
  Checkbox and RadioGroup; TanStack Query added. 110 pgTAP tests,
  70 Jest tests; verified on web (three widths, light and dark) and
  Android against staging. Findings in
  `context/specs/05-gates-role-routing.md`.
- Unit 06 App shell (2026-12-09): bottom tabs (phone) and collapsible
  side menu (tablet, desktop) per role from `navConfig.ts`, More page,
  top bar with bell and account menu, branch and year pickers for staff
  (Zustand scope store), past-year banner, Settings with the theme
  choice (stored on the device), placeholder pages for every route,
  Avatar / Menu / Select; UI kit moved to `aria-*` props for web
  accessibility. 89 Jest tests; verified on web (three widths, light
  and dark) and Android. Findings in `context/specs/06-app-shell.md`.
- Unit 07 Organisation setup schema (2026-12-10): boards, mediums
  (shared), rooms, classes, subjects (per branch), batches,
  batch_subjects, batch_holidays, batch_fees (per branch and year),
  branding (per branch); `can_act()`, `is_staff_of()`, past years
  read-only for Admins; sample setup rows in the seed. 162 pgTAP tests
  (52 new). Findings in `context/specs/07-org-setup-schema.md`.
- Unit 11a Admins screen (2026-12-10): SuperAdmin adds Admins (username
  checked live, branch, preset + switches, temporary password shown
  once), edits details and switches, changes username, resets password,
  deactivates, deletes / restores. Migration `…0500_person_details`
  (owner's go-ahead). Switch component; editor pieces moved to
  `src/components/`. expo-clipboard ~58.0.4. Checked on web (three
  widths, light and dark).
- Unit 11b Teachers screen (2026-12-10): teachers of a branch
  (subjects there, pay as "₹600 a lecture"). Admin: add a teacher in
  their branch (pay model, rate typed in rupees and stored in paise,
  subjects from the branch list; temporary password shown once), add an
  existing teacher from another branch by exact username, edit details,
  pay and subjects, take a teacher off the branch, account actions.
  Delete shows only when `can_manage_person(…, 'delete')` allows it;
  a teacher who works elsewhere too gets "Remove from <branch>" instead.
  SuperAdmin: Teachers under More, for the branch picked in the top bar;
  ticks the teacher's branches, subjects grouped by branch. Without the
  Accounts switch the list is read-only. Migration
  `…0600_teacher_branches` (`find_teacher`, `add_teacher_branch`,
  `remove_teacher_branch`; owner's go-ahead), 15 pgTAP tests.
  `src/lib/money.ts`. Checked on web as Admin Priya and the SuperAdmin
  (three widths, light and dark).
- Unit 11c Students (2026-12-10): list with search (name, username,
  admission number, parent phone) and batch and status filters;
  profile (PersonHeader with Call parent and Edit details, student and
  parent details, account actions); admit-student stepper (student and
  parent, batch with class/board/medium chips and headcounts, paper
  consent, review) through `create-account`. SuperAdmin sees Students
  and Teachers under More. `Stepper` and `SearchField` components.
  Spec `context/specs/11-accounts-screens.md`. Checked on web (three
  widths, light and dark) and on the Android emulator, including a real
  admission on staging (PUNE26005, owner's go-ahead; copied password
  pasted back, then deleted). 148 Jest tests.
- Unit 09a Files backend (2026-12-11): `files` table (key, type, size,
  owner, pending/ready), `can_upload_file()` / `can_view_file()` per
  area (only `logo` so far), `begin_upload()` (type, 10 MB, 30 an hour),
  `finish_upload()` (service role only), `set_branch_logo()` with
  `branding.logo_file_id`; `sign-file-url` Edge Function (upload link
  with signed Content-Type, confirm by HEAD, view or download link, 10
  minutes) with our own Signature V4 signer (checked against the AWS
  example); `fileService` and `src/services/functions.ts`. Applied and
  deployed to staging with the owner's go-ahead; 22 new pgTAP tests (207
  in all), 163 Jest tests; 28 live checks on staging (CORS, wrong type,
  tampered link, not public, who may view, oversize refused and
  deleted, logo set and removed). Spec `context/specs/09-files.md`.
- Unit 09b Files screens (2026-12-11): `FileUploader` (photo library or
  document picker, images shrunk to 1600 px, progress, retry),
  `FileViewer` (image inline, other files opened by the system),
  `ProgressBar`, `fileTransfer` (native upload through expo-file-system),
  branch logo upload, change and remove on the SuperAdmin branch editor.
  sign-file-url now also checks each upload's first bytes. Checked on web
  (three widths, light and dark) and Android with real uploads on
  staging; PUNE left without a logo. 172 Jest tests.
- Unit 14c Student and teacher timetable (2026-12-11): shared
  `TimetableWeek`; student (own batch) and teacher (own lectures)
  timetables; lecture detail with "Join online class". 211 Jest tests;
  web and Android checked. Unit 14 is done.
- Unit 14b Timetable week editor (2026-12-11): week columns on wide
  screens, day chips on phones; add a weekly or one-off lecture, change
  every week or only one lecture, clash check before saving (blocks,
  with the clashes listed), room capacity warning, stop a weekly
  lecture. IST date helpers in `src/lib/dates.ts`. 208 Jest tests; web
  and Android checked.
- Unit 14a Timetable service and teacher assignments (2026-12-11):
  `timetableApi.ts`, clash and timetable error messages, staff Timetable
  screen (batch picker, Week and Teachers parts), assign teachers per
  subject with dates. 203 Jest tests; checked on web. Spec
  `context/specs/14-timetable-screens.md`.
- Unit 13 Timetable backend (2026-12-11): `teacher_assignments`,
  `lecture_series` (weekly rule), `lectures` (dated, made by the rule or
  one-off), `lecture_changes`; clashes (room, teacher across branches,
  batch) refused by exclusion constraints, listed first by
  `series_clashes` / `lecture_clashes`; holiday lectures marked when
  read; `timetable()` read function for every role; `save_series`,
  `end_series`, `save_lecture` (Academics switch); teachers and students
  read their own batches (`my_batches()`). Applied to staging; 41 pgTAP
  tests. Spec `context/specs/13-timetable-backend.md`.
- Unit 12c Inbox and notification setting (2026-12-11): inbox at
  `/notifications` (unread dot, time, "Show older", tap opens the
  notification's screen, "Mark all as read"), unread count on the bell
  (checked every minute), Settings switch to mute announcements by push
  and email. New width token `max-w-reading` (720 px). 197 Jest tests;
  web (three widths, light and dark) and Android checked. 12d (push)
  waits for the owner's Expo account.
- Unit 12b Sending and password reset (2026-12-11): Edge Functions
  `dispatch-notifications` (email through Resend, push through Expo;
  needs the dispatch secret) and `request-reset` (username in, reset
  link by email, same answer for everyone, 3 an hour); login details
  emailed when an account is made (`emailed_to` shown on the password
  card). App: "Forgot password?" on sign-in, forgot and reset screens,
  reset link verified with `verifyOtp`. Deployed to staging; full reset
  run checked on web. 188 Jest tests, 12/12 pgTAP files. Findings in
  `context/specs/12-notifications.md`.
- Unit 12a Notifications backend (2026-12-11): `notifications` (inbox),
  `notification_outbox` (email and push rows, 5 tries with back-off),
  `push_tokens` (one row per person and device, so siblings share a
  token), `notification_settings` (mute announcements),
  `reset_requests`; `notify()`, `claim_outbox()`, `finish_outbox()`,
  `register_push_token()`, `mark_all_read()`; pg_cron job every minute
  runs `kick_dispatch()` (pg_net, URL and secret from Vault). Applied to
  staging (recommended option while the owner was away); 24 pgTAP tests.
  Spec `context/specs/12-notifications.md`.
- Unit 10 Accounts backend, part 1 (2026-12-10): students (admission
  number PUNE26001 generated per branch and year), teachers (pay model,
  rate, subjects), enrolments (one active), data requests; who manages
  whom in `can_manage_person()`; create, rename, deactivate, delete,
  restore and require-password-change functions; anonymisation after 30
  days by pg_cron. Applied to staging with the owner's go-ahead. 241
  pgTAP tests. Part 2 (2026-12-10): Edge Functions create-account,
  reset-password, change-username deployed to staging and tested end to
  end (20 checks); `accountsApi.ts`; permission presets. Spec
  `context/specs/10-accounts-backend.md`.
- Unit 06b Sibling account switch (2026-12-10): "Add another child"
  (students only, at most 4), "Switch child" in the top bar, sign out
  one child at a time; inactive children saved encrypted on the device.
  Fixed Menu/Select colours on web (Modal portal outside the theme).
  Seed students PUNE26002 and PUNE26003 added to staging. 113 Jest
  tests; web and Android checked. Findings in
  `context/specs/06b-sibling-switch.md`.
- Unit 08 Setup screens (2026-12-10): SuperAdmin branches (with
  branding), academic years ("Make current"), boards and mediums;
  Setup (Admin with Academics, and SuperAdmin) for classes, subjects,
  batches, holidays and rooms, editing in place; classes and subjects
  applied to ticked branches, subjects to ticked batches, one holiday to
  ticked batches (grouped by class); all-or-nothing database functions;
  holidays as date ranges. DateField, Select field variant. 189 pgTAP and
  105 Jest tests; web (three widths, light and dark) and Android checked.
  Findings in `context/specs/08-setup-screens.md`.
- GitHub repository created by the owner (private,
  `curvaxure/Tuition-App`); all branches pushed 2026-12-10.

## In Progress

- 2026-12-14 Audit follow-up (security audit run-1 and the functional
  audit in `../functional-audit/`): all findings and owner decisions are
  built, except M2, which waits for the owner's R2 CORS change (the
  switch `R2_UPLOAD_NO_OVERWRITE` is ready, see specs/09-files.md).
  Fixed: gates fail closed (H1, H4, M3, M4, L6), teacher branch removal
  (H3), shared teacher rights (H2), audit money rows (M1), reversal vs
  refunds (M5/F13), clash checks (M6, L3), per-branch pay terms (M7,
  F09), small limits (L1, L2, L4, L5), F01-F08, F10, F14-F18, and the
  owner's decisions below (net collections, undo turn in, year dates,
  class and batch start dates, past results, outdated report cards,
  marks per subject, quiz feedback after close, leave screen while
  pending, attendance sheet audit row).
  Follow-up (owner, 2026-12-14): answer files removed before turning in
  are deleted at once; a draft left after undo turn in is turned in at
  the due time (on time, student told); teachers choose late turn-ins:
  allowed, until a close date, or not allowed (Teams-style close date).
  Known limits: carried debt is written only by promotion; admins
  without Academics still read all marks; scheduled moves and the
  due-time turn-in need pg_cron.

- 2026-12-14 My profile and profile photo (owner request, specs/38-profile.md):
  every role adds, changes or removes their photo (initials by default),
  sees their own details read-only with who to contact for changes.
- 2026-12-15 Look and colour pass (owner request): deep blue secondary and
  purple tertiary colours, button kinds (primary, secondary, outline,
  ghost, danger), amber waiting and blue upcoming statuses, coloured
  notification kinds; subjects like Google Classroom (colour + drawings:
  banner, card grid, lecture badge); react-native-calendars for the date
  picker and the timetable month view; Dashboard without charts, six
  coloured cards that open their page (students, attendance, lectures
  marked, collected, dues, leave requests).
- 2026-12-15 Filters on every list screen (owner request, after Fees):
  shared `FilterButton` beside the search box (Students, Teachers, Admins,
  Enquiries, Doubts, Quizzes, Assignments, Notifications, Problems,
  Payments mode, Announcements status, Attendance board); page tabs slide
  on one line (`ChoiceChips oneLine`). Nothing wraps onto extra lines on
  phones. Batch, branch and subject dropdowns stay as they were.
- 2026-12-15 Unit 12d push, app side: device registration after sign-in,
  banner while open, tap opens the screen (switching sibling first),
  token removed on sign-out. Works once the owner adds the EAS project id
  and FCM/APNs credentials (specs/12-notifications.md); web push later.
- 2026-12-15 Unit 40 Consent and data requests (specs/40-data-requests.md):
  student My data (consent on record, ask for a copy, delete or
  withdrawal); office queue for the SuperAdmin and Admins with Accounts
  (download JSON, delete, withdraw and close, or decline). Me no longer
  shows the "coming soon" placeholder.
- 2026-12-15 Unit 39 Branch transfers (owner request, specs/39-transfers.md):
  SuperAdmin moves a student to a batch in another branch; the unpaid
  fee moves to a plan at the new branch, receipts stay with the old.
  Units 25-26 stay open until the owner has met clients (2026-12-15).
- 2026-12-15 Profile: staff date of birth, age, address and joining date
  (entered on the teacher and Admin edit forms); the SuperAdmin edits
  their own details.

- 2026-12-14 UI pass (owner request): smaller type scale; missing size
  tokens added (profile photo was invisible, report cards squashed); page
  titles hidden on phones; month-calendar timetable; Student Home and
  teacher day numbers (metrics per role in specs/23-dashboards.md).

## Next Up

- Owner setup tasks (need the owner's accounts and credentials; Claude
  will not create these):
  1. Private GitHub repository (done 2026-12-10).
  2. Supabase organisation: a staging/demo project (free) now; Pro plan
     and one project per client when the first client goes live.
  3. Cloudflare account: R2 bucket for staging, then one per client.
     Staging bucket and key done: R2_ACCOUNT_ID, R2_ACCESS_KEY_ID,
     R2_SECRET_ACCESS_KEY and R2_BUCKET set as Supabase secrets
     (2026-12-10). Bucket `tuition-staging` (APAC): public dev URL off,
     no custom domain, CORS allows GET and PUT with `content-type` from
     `http://localhost:8081` (2026-12-11; add the staging web URL later).
     Cloudflare Pages for each client's web app.
  4. Expo account (EAS).
  5. Domain for the web app and email sender; Resend account. Staging
     email: `mail-staging.curvaxure.com`, verified in Resend, sender
     `noreply@mail-staging.curvaxure.com`; RESEND_API_KEY set as a
     Supabase secret (2026-12-11). No mailbox needed; emails carry a
     Reply-To with a real contact address (Unit 12).
  6. Per client: the owner's own Google Play developer account and Apple
     Developer Program membership (they invite you as an admin user),
     and the owner's domain for the web app and email sender.
- Expo Go now warns that its next version supports only SDK 59: testers
  (iPhone friends) should not update Expo Go, or use a development
  build (EAS, needs the owner's Expo account).
- Optional (owner): in Supabase (Authentication → Providers → Email →
  Password requirements) choose "Letters and digits", so the server
  enforces the same rule as the app.
- The consent text (policy version 1, in migration `…1100_gates.sql`)
  is a draft; the owner has no lawyer yet (2026-12-10). Recommended
  before the first client goes live.

## Open Questions

Still unanswered:

- None.

Answered by the owner (2026-12-10):

- An Admin's menu hides Fees, Announcements and Setup when that switch
  is off; a branch manager gets every switch on (preset "Branch
  manager"), so nothing is hidden for them.
- Holidays are stored as a date range (from, to, reason) per batch, not
  one row per date; done at the start of Unit 08. Adding a holiday lets
  the Admin pick the batches (grouped by class), so Classes 1-8 and
  9-12 can get different breaks.
- New-password form shows a live checklist (8 characters, a letter, a
  number; grey until met, then green with a tick).
- Consent relation choices stay Mother / Father / Guardian ("Other" not
  needed).
- Passwords: at least 8 characters with both letters and digits
  (symbols allowed, not required); 72 is the upper limit. Done in the
  change-password form.
- Several batches may share class, board, medium and shift, told apart
  by name.
- Admins with the Fees switch set and change batch fees for their own
  branch; batches and holidays need the Academics switch.
- "Forgot password" (`request-reset`) is built in Unit 12 with Resend;
  the link stays off the sign-in screen until then.
- Unused template dependencies are reviewed in Unit 24.
- Updates go from staging straight to every client (no pilot, no
  24-hour wait).
- No lawyer yet for the data processing agreement and consent text.
- Confirmed defaults: at most 4 children's accounts per device;
  students can mute announcements but not fee receipts or leave
  decisions; Supabase in Mumbai, Sentry, Cloudflare Pages.
- Owner tasks done: minimum password length 8 and new sign-ups turned
  off in Supabase. The owner chose not to rotate the R2 and Resend
  keys pasted earlier in chat.

- Classes and subjects can be shared between branches. Each branch
  keeps its own rows (Unit 07 schema unchanged), and the setup screens
  (Unit 08) let the person choose where a change applies: the
  SuperAdmin picks branches when adding or editing a class or subject
  (rows with the same name in the chosen branches change together); an
  Admin picks which batches of their branch get a subject. Done in one
  database call so it applies everywhere or nowhere.

Answered by the owner (2026-12-09, second round; recorded in the
context files and the requirements doc):

- Each role gets its own URL prefix: `/student/...`, `/teacher/...`,
  `/staff/...` (route folders, not groups). Done in code.
- Dark mode is in the MVP (first release), with light.
- Usernames are typed by the Admin or SuperAdmin for every account
  (owner, 2026-12-09; replaces generated `PUNE26001` / `priya.kulkarni26`
  formats, which stay only as seed examples). 3-30 characters, letters,
  digits, `.` `_` `-`; unique across the client ignoring case; "already
  taken" shown while typing; can be changed later (Unit 10).
  Confirmed: unique across the whole centre (all branches). The
  admission number is kept as a separate student record (branch code +
  year + serial, e.g. `PUNE26001`, generated at admission, shown on the
  profile and receipts); it is not the username (owner, 2026-12-09).
- Admins and SuperAdmin: desktop-first, but every screen, including
  timetable editing, must also work on a phone.
- Business time zone: IST only.
- Uploads: PDF, images, Word, PowerPoint and Excel. No video or audio
  (third round; recordings stay on YouTube).
- Web push in the MVP for the web app (free).
- Live classes: Google Meet (free group calls run 60 minutes).
- Holiday calendar per batch, not per branch or class (third round):
  Classes 10-12 get fewer holidays.
- Teachers' offline attendance with sync within 48 hours: yes.
- Teachers can see a student's parent phone (and Admins).
- Fee receipts: A4, printed at the desk as well as emailed.
- Email provider: Resend (owner created the account).
- Builder: the owner with an AI coding agent.
- Fees (third round, replaces monthly fees): two installments a year;
  the fee can be different for each batch.
- Sentry: free Developer plan (owner checked).
- Accounts: a separate Supabase, Cloudflare R2 and Resend account per
  client; each client's data lives only in its own accounts.
- Admins can schedule announcements for later.
- The Admin sets each batch's two installment amounts and due dates; the
  academic year runs June to May.
- All of the above recorded in the requirements doc on 2026-12-09
  ("Decided by the owner on 9 Dec 2026" under Open questions).

Answered (2026-12-09, recorded in the requirements doc):

- A student is never in two branches or two batches at once.
- Fees are monthly for now; other plan types may come later.
  (Superseded 2026-12-09: two installments, fee set per batch.)
- Teacher pay per hour counts hours actually taken.
- No GST for now.
- English UI only (strings stay in translation files).
- Teachers see their own pay summary, not their performance view.
- Teacher announcements need Admin approval.
- Marks only, no grades.
- Soft delete undo window is 30 days.
- One parent email per student, kept in the profile.
- White-label: personalised app per owner, on the owner's store accounts.
- Recordings stay on YouTube.
- Fee visibility: no fee-due alert on the student's Home; fees only under
  Me → My fees in neutral colours; reminders go out only when an Admin
  sends them (so students don't feel singled out).
- UI look: pure white background, one yellow primary (#FFDA08, owner's pick)
  with dark text on it, clean and bright, no blue or second accent.
- Siblings on one phone: allowed, with a one-tap account switch and
  notifications labelled by child (now in MVP, Unit 06b).
- Receipt numbers: 4-letter branch code / academic year / running
  number, for example `PUNE/2026-27/0001`.
- Backend: one separate backend and database per tuition owner, because
  owners can need different functioning (decided 2026-12-09).
- Pricing to owners: first-year lump sum plus a retainer; the retainer
  rises in later years, or a major revamp is sold as a new lump sum.
- Status style "B": icon + coloured word, no pill, everywhere.
- Dashboards show Month / Year trends (sparklines, change vs previous
  period, fee collection chart) in the MVP.

Answered by the owner (2026-12-10, before Unit 10):

- Temporary passwords: the app generates one when an account is
  created or a password is reset and shows it once to the Admin to hand
  over; from Unit 12 it is also emailed. The person changes it at first
  sign-in.
- Student record: besides name, username, admission number, branch and
  batch, and the parent's name, phone and email: date of birth, address,
  school name and the student's own phone (all optional).
- Delete (soft, 30-day undo): an Admin with the Accounts switch deletes
  students and teachers of their branch; only the SuperAdmin deletes
  Admins, or teachers who also work in another branch.
- A teacher's subjects are ticked from the subject lists of the
  teacher's branches.
- A teacher's branches: the SuperAdmin sets any; an Admin with the
  Accounts switch adds an existing teacher (exact username) to their own
  branch or takes one off it. A teacher keeps at least one branch.

Agreed earlier in the requirements chat (2026-12-09):

- Roles: SuperAdmin, Admin (branch-wise, with permission switches),
  Teacher, Student. No Parent role; students use a parent's phone.
- Accounts are created only by Admin/SuperAdmin; no self signup.
- No online payments (processing fees); fees recorded by hand as total
  due minus paid; unpaid balance carries to next year.
- Notifications: in-app push and email only; no WhatsApp or SMS.
- Teacher pay model set by the Admin when creating the teacher.
- Teachers mark attendance; students can mark themselves absent, the
  Admin is notified and calls the parent to verify.
- Subject doubt forum; teachers grade submissions with marks and reply.
- Exams, marks, report cards: SuperAdmin, Admin, Student. Teacher
  performance view: SuperAdmin and Admin.
- Branch switching by SuperAdmin only; teachers can teach in several
  branches; SuperAdmin has one cross-branch dashboard.
- Lead tracking: light Admin-only enquiry list. Bulk promotion: class
  list with untick exceptions.
- Storage: YouTube unlisted for videos, Cloudflare R2 for files.
  Backend: Supabase for the MVP, possible move to Neon later (wrappers).
- Password reset by Admin or by email link. No digital ID cards; shared
  class notes section.
- DPDP: parent consent on paper at admission and in-app at first login;
  deactivate and delete options.
- Accepted: admin permission levels, audit log, Excel/PDF export,
  offline notes, protected recordings (within YouTube), room capacity
  and clash check. Multiple languages later replaced by English only.

## Architecture Decisions

- 2026-12-09 Expo SDK 58 + Expo Router, one app for all roles. Why:
  one codebase, real web URLs, route groups per role.
- 2026-12-09 Supabase for MVP with all access behind
  `src/services/*` and RLS helpers reading `current_user_id()`. Why:
  fast start, RLS gives branch isolation in the database; wrappers keep
  a later move to Neon to two functions and four service files.
- 2026-12-09 TanStack Query + Zustand, react-hook-form + zod,
  NativeWind with own component kit. Why: server-state heavy app;
  small bundle; one styling system on web and native.
- 2026-12-09 Privileged writes in Edge Functions calling SQL RPCs in one
  transaction. Why: money, accounts and bulk moves need service rights,
  audit and atomicity.
- 2026-12-09 Fees as a ledger in integer paise; payments never edited.
  Why: audit trail and no rounding errors.
- 2026-12-09 Notification outbox table + pg_cron dispatcher. Why:
  notifications never lost if a send fails; retries.
- 2026-12-09 Students do not use Realtime. Why: connection limits
  (200 free / 500 Pro); push + refetch is enough for students.
- 2026-12-09 R2 private bucket with 10-minute signed URLs from an Edge
  Function. Why: notes and submissions must not leak; egress is free.
- 2026-12-09 Username login mapped to an internal email in Supabase
  Auth. Why: students have no email of their own; parents' email used
  for notices.

- 2026-12-09 White-label via `clients/<id>/config.ts` read by
  `app.config.ts` at build time (name, ids, colours, icons, store text).
  Why: owner sells a personalised app to each tuition owner from one code
  base.
- 2026-12-09 One Supabase project, R2 bucket and email sender per client;
  one shared code base and `main` branch; client differences via feature
  flags and `app_settings`; migrations and functions rolled out to all
  clients in rings from `clients/registry.json`; migrations backward
  compatible. Why: owner wants separate data per owner and room for
  owners to work differently, without maintaining forks.
- 2026-12-09 ~~Monthly fee plan~~ replaced the same day by: fee set per
  batch (`batch_fees`), two installments per student copied at
  admission, payments applied to the oldest unpaid installment,
  `plan_type` kept for later types. Why: owner chose two installments
  and different fees per batch.
- 2026-12-09 Separate Supabase, R2 and Resend accounts per client. Why:
  owner wants each client's data in its own accounts.
- 2026-12-09 Holiday calendar per batch (`batch_holidays`). Why: Classes
  10-12 get fewer holidays; batch is the finest unit.
- 2026-12-09 Announcements have an approval status; students see only
  published ones. Why: teacher posts need Admin approval.
- 2026-12-09 Recordings in an embedded YouTube player, link never shown.
  Why: owner chose YouTube only; this is the best available safeguard.

- 2026-12-09 Sibling switch: several student sessions saved on one
  device, one active in the Supabase client; switching swaps the session
  and clears the query cache. Why: siblings share a parent's phone.
- 2026-12-09 Receipt format `PUNE/2026-27/0001` from a per-branch,
  per-year sequence; `branches.code` is a unique 4-letter code
  (changed from 3 letters at the owner's request, 2026-12-09).

- 2026-12-09 Client configs are loaded by `app.config.ts` through a
  static registry `clients/index.ts` with explicit `.ts` imports. Why:
  Expo's config loader does not transpile imported TypeScript; Node's
  built-in type stripping loads `.ts` files when the extension is
  written. Consequence: files in `clients/` use `import type` for types
  and no enums or namespaces.
- 2026-12-09 Web output `single` (SPA) for Cloudflare Pages. Why: every
  screen is behind sign-in, so static pre-rendering gains nothing.
- 2026-12-09 Tailwind colours defined per utility (`bg-*`, `text-*`,
  `border-*`) and the default palette, spacing and radius replaced. Why:
  only token values can be written; no clash between colour and font-size
  names.

- 2026-12-14 Owner decisions after the audits:
  * Net collections = payments - cancellations - refunds, on the
    dashboard and the Fee collection report (refunds shown as a line).
  * A teacher's pay can differ per branch: each branch's Teacher pay
    Admin sets that branch's model and rate, effective from a month
    (closed months never change).
  * A teacher in several branches: password reset from any shared branch;
    rename, deactivate and delete need Accounts in every branch of the
    teacher, or the SuperAdmin.
  * Carried fee debt moves to the new year's plan (the old plan gets a
    "carried forward" entry), and stays traceable: the new plan shows
    where it came from, and last year's year-end dues can still be
    reported.
  * Students can undo "turned in" on an assignment, change the files and
    turn it in again, until the teacher gives marks; after the due date
    it shows "turned in late" (Teams-style statuses).
  * A year is read-only after its end date (the next year is open for
    setup); the student attendance "this year" uses the configured year.
  * Each class can have its own start date within the academic year
    (e.g. Class 10 from 1 March); batches copy it and can change it.
    Promotion moves a student on the new batch's start date; until then
    they stay in the old batch.
  * Students see published results and report cards of past years.
  * A report card made before a mark correction is shown as outdated
    until staff remake it; remaking tells the student.
  * Teachers read exam marks of their own subjects only (Academics Admins
    and the SuperAdmin all); quizzes show the total at once and per-
    question feedback after the quiz closes.
  * Student leave requests: any Admin of the branch, the batch's teachers
    and the SuperAdmin may read them (as now).
  * Self-absence switched off: the staff Leave requests screen stays while
    requests are pending, then hides.
  * The audit log gets one row per attendance sheet first saved (who,
    when, how many absent/late); corrections stay per student.

## Session Notes

### 2026-12-30/31: end-to-end test on the live project (first round)
- Review (2026-12-31): inactive branches no longer use a plan slot, reactivating one takes it again (migration 20261231000200); Change plan and Plan and billing no longer show the "[X]%" yearly placeholder.
- Tested against the live project with QA logins (qa.*); checklist doc https://claude.ai/artifact/Vh66DR9xejfs7VAPvgUQxq, screenshots in the project files under test-run/.
- All 25 Edge Functions deployed on the live project (verify_jwt off). Live still needs APP_DOMAIN (logins), DISPATCH_SECRET + Vault dispatch_url/dispatch_secret, APP_URL, and a re-saved R2_ACCESS_KEY_ID (33 characters: a pasted space or line break).
- Fixed and merged (fix/e2e-backend, fix/e2e-screens, fix/e2e-forms): secrets trimmed; storage_failed / gone / change_refused errors; PDF text wraps and Indian scripts print in Latin letters; active centres skip the wizard; dashboard never shows negative collected; "On now" lectures; chat resend after reconnect; sign-in layout and dark contrast; audit log hides pending uploads; one-press saves (src/lib/useMutation.ts); invisible-only names refused; staff levels gate Setup and other screens; subject in use can't go inactive (migration 20261230120100); confirm before changing the current year; fee plan batch has no default; money with paise shows two decimals.
- Round 2 database fixes (fix/e2e-db, migration 20261231000100_e2e_round2, pgTAP 95): parents read only their own child's marks (R2SEC-1); receipt PDFs read the receipt's centre branding (R2SEC-5); restoring a note restores its file (R2SEC-2); can_act checks the Centre head's centre (R2SEC-4); Centre head can add a branch (R2STAFF-1); a paused centre's head reaches the plan picker and everyone the paused reason (PLAT-3, PLAT-2); view links 2 minutes and long-deleted note files purged daily (R2L-4). Needs: migration pushed, sign-file-url redeployed.
- Round 2 app fixes (fix/e2e-app2, 2026-12-31): paused page reason and dates, Talk to us opens /contact; staff menu and routes follow levels (View shows, None hides; Enquiries, Teacher pay, Announcements read only at View); attendance names the office policy and the policy's hours; lecture requests in IST; web upload refused while online is storage_failed; platform-team refused address is a field error and leaves no login; pricing yearly saving and FAQ, plan price cap, support grant time, ticket role labels, wizard plan wording, waiting posts in Needs action. The paused page still needs check_request to let my_centre_state through (fix/e2e-db).
- Round 3 database fixes (fix/e2e-db3, migration 20261231000300_e2e_round3, pgTAP 96): a student can be moved back to a branch they left this year, reusing that branch's fee plan (R3STAFF-4; fee_plans.returned_due_paise, fee_installments.is_carried_back); reopening a closed centre switches its logins back on (R3STAFF-7); waivers no longer count as paid towards installments (R3STAFF-2); student_fee_alerts decides whether the student gets fee notices, parent logins always do (R3STAFF-1); reasons and names made only of invisible text are refused by the database, hint blank (R3STAFF-6, R3L-12). Needs: migration pushed; then qa.student2 can be moved back to PUNE through the app.
- Round 3 app fixes part 2 (fix/e2e-app3b, 2027-01-01): Text lets a className colour beat its tone, so dark mode keeps dark ink on yellow tiles, chips and the selected day (R3L-14); year set-up copy asks first, promotion summary and 'Move 1 student' wording (R3STAFF-5); a quick second My data request reads as sent (R3STAFF-3); count-aware subject counts (R3L-1); assignments name the author and stop promising 'after the due date' (R3L-4); formatMoment in IST (R3L-5); teacher-leave substitutes only for lectures to come (R3L-6); holiday lectures labelled (R3L-7); formatDayShortYear for other-year dates and past fee wording (R3L-8); parent fees list refunds and cancelled receipts (R3L-10); parent My profile layout (R3L-11; phone needs my_profile to return parent_phone/parent_email, fix/e2e-db).
- Round 4 fixes (fix/e2e-r4, 2027-01-01, migration 20270101000100_e2e_round4, applied live): attendance_select wraps its role and user calls in (select ...), so a student's plain read of attendance takes about 1 s instead of hitting the 8 s timeout (R4-1); a fee plan made mid-year dates its past installments on the day it is made, so a student admitted late is not overdue on day one (R4-3); the office dashboard hides tiles, Needs action rows and today's lectures whose pages the person's staff level leaves out (R4-4, useCanViewStaff); the import finish note says students get a first password through Reset password (R4-5); login and reset emails log Resend's status code when they fail (R4-2). Temporary passwords now end with a symbol and have upper, lower and digit (R3L-2) and are live in create-account, reset-password, create-parent-login and import-students.
- Round 4 fixes part 2 (fix/e2e-r4b, 2027-01-01, migration 20270101000200_moved_back_fees, applied live): a student moved away from a branch and back in the same year no longer shows the old installments as Paid (R4-6) or 0 installments due in Dues (R4-7). internal.fee_plan_undone() works out how much of a plan's branch-move credit (carried_forward to a same-year plan) the move back undid, up to what came back (returned opening due first, then carried-back installments); fee_installment_status and fee_plan_totals leave that part out on both sides, so the balance is unchanged, the old installments show their real status and fully undone carried-back installments are not listed twice. student_fees gives each carry moved_to, undone_paise and back_on; the office fee card says 'Moved to Kothrud' (or 'Moved to Kothrud and back on 1 Jan 2027') instead of 'Carried to next year' for a branch move. pgTAP 96 and 28 set their test installments back to overdue after the plan is made, because R4-3 dates past installments on the day the plan is made.

- Every screen unit is checked at phone, tablet and desktop widths in
  light and dark (owner, 2026-12-09; rule in `ai-workflow-rules.md`).
- No iPhone or Mac (owner, 2026-12-09): iOS is untested until a real
  iPhone (borrowed or the client's) runs it through Expo Go or
  TestFlight, required before the first iOS release (Unit 26).
- Git: commit after every completed unit and after every change asked
  for once a unit is done (owner, 2026-12-09).
- Versions pinned 2026-12-09 (owner asked for latest stable; exact
  versions in `package.json`):
  - expo 58.1.2, react-native 0.88.2, react / react-dom 19.3.0,
    expo-router 58.0.35, react-native-web 0.21.4,
    react-native-reanimated 4.7.1, react-native-worklets 0.13.0,
    react-native-screens 4.31.0, react-native-safe-area-context 5.11.1,
    react-native-gesture-handler 3.3.0, expo-constants 58.0.16.
  - nativewind 4.2.7 + react-native-css-interop 0.2.7 + tailwindcss
    3.4.19: NativeWind npm `latest` is 4.2.7 (v5 is 5.0.0-rc.2, not
    stable), so v4 per the rule.
  - Unit 02: lucide-react-native 1.89.0 (icons, per ui-context),
    react-native-svg 15.16.0 (needed by lucide), @expo-google-fonts/inter
    0.4.2 and @expo-google-fonts/jetbrains-mono 0.4.1 (fonts per
    ui-context). Installed with `npx expo install`, then pinned exactly.
  - Unit 03: supabase CLI 3.5.0 (dev; migrations, types, remote
    queries).
  - Unit 04: @supabase/supabase-js 2.120.0 (backend client),
    expo-secure-store 58.0.4 + @react-native-async-storage/async-storage
    2.2.0 + aes-js 3.1.2 + react-native-get-random-values 2.1.0
    (encrypted session on native), i18next 27.2.11 + react-i18next
    18.0.3 (text), react-hook-form 7.93.0 + zod 4.6.7 +
    @hookform/resolvers 7.0.12 (forms), @types/aes-js 3.1.4 (dev).
  - Unit 05: @tanstack/react-query 5.108.7 (server data, as decided in
    the architecture; first needed by the consent screen).
  - Unit 11: expo-clipboard ~58.0.4 (copy a temporary password).
  - Unit 08: @react-native-community/datetimepicker 9.2.1 (date picker on
    phones; Expo SDK 58's version).
  - Unit 06: zustand 5.1.0 (client state: branch and year scope, theme
    preference).
- Database runs on hosted staging for now (owner's choice 2026-12-09,
  no Docker). Supabase CLI v3 needs `--remote`; `supabase test db`
  needs Docker, so `scripts/db-test.mjs` runs pgTAP through
  `db query --remote`. New Supabase projects grant no table privileges
  by default: every table's migration grants explicitly.
  - Dev: typescript 6.0.3, eslint 9.39.5 + eslint-config-expo 58.0.4 +
    eslint-config-prettier 10.2.0, prettier 3.10.2 +
    prettier-plugin-tailwindcss 0.8.1, jest 30.5.2 + jest-expo 58.0.16,
    @testing-library/react-native 14.1.1, @types/jest 30.0.0,
    @types/node 26.6.11, @types/react 19.3.3.
  - `npx expo install --check` wants react-native 0.88.1; the official
    SDK 58 template ships 0.88.2 (newer patch). Kept 0.88.2.
  - Toolchain used: Node 26.13.0, npm 11.20.0.
- New dependencies and why (Unit 01): nativewind, react-native-css-interop,
  tailwindcss (styling system chosen in architecture); jest, jest-expo,
  @testing-library/react-native, @types/jest (unit tests); prettier,
  prettier-plugin-tailwindcss, eslint-config-prettier (formatting);
  @types/node (types for `app.config.ts` under TypeScript 6). The rest
  came with the Expo template.
- TypeScript 6 no longer loads every `@types` package by default, so
  `tsconfig.json` lists `"types": ["jest", "node"]`.
- Routes live in root `app/` (the SDK 58 template defaults to `src/app`).
- Local Android: emulator `Tuition_API_36` (Android 36.1, Google Play,
  x86_64, WHPX). `emulator -avd Tuition_API_36`, then
  `npx expo start --android` (Expo Go 58.0.6 installed on it). The SDK
  has no `cmdline-tools`; install them from Android Studio's SDK Manager
  if `avdmanager`/`sdkmanager` are needed.
- Supabase free projects pause after 7 idle days; keep staging active or
  expect a manual restore.
- Each client's build is reviewed on the owner's own store account.
- Apple review needs a demo student login and a note that accounts are
  created by the centre.


## Build Plan

Ordered units for the MVP, then Phase 2 and 3 in outline. Each unit
gets its own spec file (`NN-name.md`) written just before it is built,
using the spec template in the playbook (Goal, Design, Implementation,
Dependencies, Verify when done). Rules: security before features,
database before UI wiring, UI shell before real data, dependencies just
in time. Estimates are rough **(guess)** for one developer working with
an AI coding agent.

**White-label:** decided 2026-12-09, one separate backend per client
(see `architecture.md`). No unit is blocked. Local development and
staging use one "demo" client.

### MVP (Phase 1), about 11-15 weeks (one extra week for multi-client tooling)

| # | Unit | What it builds | Depends on |
| --- | --- | --- | --- |
| 01 | Project scaffold | Expo SDK 58 app, TypeScript strict, Expo Router, NativeWind + tokens, ESLint/Prettier, Jest, `npm run check`, folder layout from architecture.md, empty route groups, `app.config.ts` reading `clients/<id>/config.ts` (name, ids, colours, icons, `features` flags) with a `demo` client and `clients/_template/`, `useFeature()` hook, runs on web + Android | Repo created by owner |
| 02 | UI kit, part 1 | Light and dark themes wired (system setting by default), fonts, icons; Text, Button, IconButton, TextField, PasswordField, Card, ListItem, Badge, StatusLabel, Banner, Skeleton, EmptyState, ErrorState, Toast; a hidden `/dev/ui` gallery screen | 01 |
| 03 | Local Supabase + core schema | Supabase CLI, migrations for branches (with unique 4-letter `code`), academic_years, profiles, staff_branches, admin_permissions, helper functions (`current_user_id`, `my_role`, `my_branches`, `has_perm`), audit_log + trigger, `app_settings` (settings + feature flags + `min_app_version`), RLS, pgTAP tests, seed with 2 branches and one user per role, generated types | 01 |
| 04 | Service wrappers + sign in | `supabaseClient`, `authService` (secure storage), `api` with `AppError`, i18n setup with `en.json` only, sign-in screen with client logo and name, sign out | 02, 03 |
| 05 | Gates and role routing | `must_change_password` and change-password screen, consent tables + consent screen, root guard, redirect to role home, `my_gate_ok()` in RLS | 04 |
| 06 | App shell | Bottom tabs (phone) / side nav (wide) per role, top bar, notification bell placeholder, branch picker (SuperAdmin), year picker, settings (notifications, theme: System / Light / Dark) | 05 |
| 06b | Sibling account switch | Saved accounts list in `authService` (secure storage), `AccountSwitcher` and Switch child sheet, "Add another child" sign-in, per-child sign out, cache cleared on switch; tested with two seeded students | 06 |
| 07 | Organisation setup schema | rooms, boards, mediums, classes, subjects, batches, branding, holiday calendar per batch, batch fees (two installments); RLS + tests | 03 |
| 08 | Setup screens | SuperAdmin: branches, years, boards/mediums; Admin: rooms, classes, subjects, batches; "apply to" branches (SuperAdmin) or batches (Admin) when adding or changing a class or subject; branding with logo upload placeholder | 06, 07 |
| 09 | R2 + fileService | `sign-file-url` Edge Function (upload and view), files table, `fileService`, `FileUploader`, `FileViewer`; logo upload wired | 08, owner R2 bucket |
| 10 | Accounts backend | students, teachers, enrolments, data_requests tables + RLS; `create-account` (username typed by the Admin), `username_available()`, `change-username`, `reset-password`, `deactivate`, `delete-person` (soft delete, 30-day undo) and `restore-person` functions; scheduled `anonymise_person()` after 30 days; permission presets | 07 |
| 11 | Accounts screens | SuperAdmin: admins with permission switches; Admin: teachers (subjects, branches, pay model), students list/profile with deactivate, delete and change username, admit-student stepper (no fees step yet); username field with live "already taken" check | 06, 10 |
| 12 | Email + notifications backbone | notification_outbox, notifications inbox table, push_tokens, `dispatch-notifications` + pg_cron, Resend, expo-notifications registration, inbox screen; web push (service worker + VAPID) for the web app; login details email on admission; push tokens registered per child on shared phones, push title prefixed with the child's name, tapping switches child; "Forgot password" (`request-reset` function, link on the sign-in screen) | 10, owner Resend + domain |
| 13 | Timetable backend | teacher_assignments, lectures, lecture_changes; clash check SQL function; lectures skipped on the batch's holidays; RLS + tests | 10 |
| 14 | Timetable screens | Admin editor (week grid on wide, day list on phone) with clash/capacity warnings; student and teacher timetable views; lecture detail with Join link | 06, 13 |
| 15 | Lecture changes | Teacher/Admin cancel or reschedule, push to batch | 12, 14 |
| 16 | Attendance | attendance table + RLS; teacher Today screen and attendance sheet (offline queue if confirmed); student view of own attendance; Admin attendance overview | 14 |
| 17 | Self absence | leave_requests; student request screen; Admin leave requests with call note, approve/reject, Realtime for Admin, push both ways; "on leave" on sheet | 12, 16 |
| 18 | Fees backend | fee_plans copied from the batch fee (`plan_type` = installments), two installment rows per student, adjustments, payments applied to the oldest unpaid installment first, receipts sequence (`PUNE/2026-27/0001`: branch code / year / running number), refunds table (refund screens in Phase 2); dues view; `record-payment` and `reverse-payment` functions with receipt PDF to R2 and email; pgTAP for ledger maths | 09, 10, 12 |
| 19 | Fees screens | Fee step in admission (batch's two installments, discount); Admin dues/payments/batch fees and payment form; student "My fees" screen under Me (neutral, no due alert on Home) with installment list and receipts; Admin "Send fee reminder" on the Dues tab (`send-fee-reminder` function, `fee_reminders` table) | 11, 18 |
| 20 | Content | notes, recordings (YouTube ids, embedded `RecordingPlayer`, link never shown), class_notes; teacher upload screens; student classroom and subject pages | 09, 14 |
| 21 | Assignments | assignments, submissions; teacher create + grading queue; student upload and see marks/reply; push on new assignment | 12, 20 |
| 22 | Announcements | announcements with audience and status (draft, pending approval, published, rejected); Admin composer (send now or schedule; pg_cron publishes at `publish_at`) and approval queue; teacher draft screen; feed for students and teachers shows published only; push on publish | 12 |
| 23 | Dashboards | SuperAdmin cross-branch and Admin branch dashboards from SQL views; Month / Year toggle; stat cards with sparkline and change vs previous period (students, attendance, collected, fees pending); fee collection trend bar chart; "Needs action" list | 16, 17, 19 |
| 24 | Basics and hardening | search/filters pass, audit log viewer, report-a-problem, check no hard-coded strings remain, Sentry, error boundaries everywhere | all above |
| 25 | Multi-client tooling | `clients/registry.json`; `scripts/new-client.ts` (Supabase project, secrets, db push, functions, seed); ring rollout workflow for migrations + Edge Functions with per-client status report; EAS Update and build-all-clients scripts; `min_app_version` check in the app; onboarding checklist | 24 |
| 26 | Release readiness (first client) | CI complete, staging, first client onboarded with the tooling, EAS build, submission to the owner's store accounts, demo account for review, Maestro E2E for the three key flows, pilot in one branch | 25, first client's store accounts and domain |

### Phase 2 (planned 2026-12-12, owner: "complete the whole phase 2")

Units 25-26 (multi-client tooling, first release) stay open; Phase 2 is
built first at the owner's request. Each unit: migration + RLS + pgTAP,
then screens, per the requirements doc's permission table (doc wins
where the tracker is shorter). Quizzes, doubt forum, enquiries and
teacher pay sit behind the existing client flags (`quizzes`,
`doubtForum`, `enquiries`, `teacherPay`, off by default); the rest has
no flag.

| # | Unit | What it builds | Depends on |
|---|------|----------------|------------|
| 27 | Teacher leave and substitutes | `teacher_leaves` (teacher asks, Admin with Academics approves or rejects), `substitutions` (lecture, original teacher, substitute); Admin picks a substitute per affected lecture (clash check), lecture shows the new teacher, students and substitute alerted; teacher Leave screen, Admin teacher-leave queue | 15, 17 |
| 28 | Teacher pay | `pay_periods` (branch, month), `pay_lines` computed from lectures actually taken (after cancellations and substitutions; per lecture, per hour, fixed monthly), `payouts` (amount, mode, date, by); Admin pay screen (Teacher pay switch), teacher "My pay" summary (read only) | 27 |
| 29 | Late fines and refunds | branch fine settings (grace days, amount), scheduled fine adjustments with waive (reason), refunds (amount, mode, reason, by) in the dues ledger and on the student fee card; refund screens | 18, 19 |
| 30 | Quizzes | `quizzes`, `quiz_questions` (MCQ with options, or written), `quiz_attempts` (answers, auto marks for MCQ, teacher marks for written); teacher create and grade, student attempt and result; flag `quizzes` | 21 |
| 31 | Exams and marks | `exams` (batch, name, dates), `exam_subjects` (subject, max marks, date), `marks` (student, marks or absent); teacher enters marks for assigned subjects, Admin manages exams; student marks list and progress chart (marks only, no grades) | 14 |
| 32 | Report cards | `report_cards` (exam, student, file key); `make-report-card` Edge Function (pdf-lib, branding, marks table, attendance %) to R2; Admin generates per exam, student downloads own | 31, 9 |
| 33 | Doubt forum | `doubt_threads` (batch, subject, student, question, optional file), `doubt_replies`; teacher answers assigned subjects, Admin moderates (hide), student asks and views own class; flag `doubtForum` | 20 |
| 34 | Enquiries | `enquiries` (name, phone, class, branch, source, status new/contacted/trial/joined/lost, follow-up date, notes, converted student); Admin board with follow-ups due on the dashboard; convert pre-fills admission; Enquiries switch; flag `enquiries` | 11, 23 |
| 35 | Year rollover and promotion | SuperAdmin creates the next year and copies batches, subjects, batch fees; promotion wizard per class (all ticked, untick repeat/leave, target batch); closes and opens enrolments, unpaid balance becomes opening due, old year read-only | 18, 29 |
| 36 | Reports and export | fee collection, dues, attendance, class performance reports per branch (cross-branch for SuperAdmin); `export-report` Edge Function writes Excel (SheetJS) or PDF (pdf-lib) to R2; Reports switch | 23, 31 |
| 37 | Teacher performance | per teacher: class averages and pass rate from marks, assignment completion, attendance marked on time; SuperAdmin and Admin only | 31, 21 |

### Phase 3 (outline)

Offline notes ·
Self-service consent withdrawal, export and delete · Scheduled backups
to R2 · Permission preset editor and audit log filters.
