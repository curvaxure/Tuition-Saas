# Unit 24: Basics and hardening

## Goal

From the build plan: search/filters pass, audit log viewer,
report-a-problem, check no hard-coded strings remain, Sentry, error
boundaries everywhere.

## Done

- **24a, audit log viewer** (`/staff/audit-log`): `audit_list()` and
  `audit_tables()` (migration `20261211001700_audit_and_problems.sql`).
  Newest first, 50 at a time ("Show older changes"), filter by records
  (table) and day; a row opens to show the fields (updates: before →
  after). Admins see their branch's rows; the SuperAdmin every row (or
  the branch picked in the top bar). Rows without a branch (profiles,
  for example) stay SuperAdmin only. The table keeps its SuperAdmin-only
  policy; Admins read only through the function.
- **24b, Report a problem** (`/report-problem`, from the account menu for
  every role): message (10-1000 characters) plus the screen they came
  from, platform and app version. `problem_reports` table; at most 10 a
  day per person; every active SuperAdmin is told in the inbox (no
  email). SuperAdmin list `/staff/problems` ("Problem reports" under
  More): open / resolved, mark resolved or open again.
- **24c, hard-coded strings:** `src/lib/__tests__/noHardcodedStrings.test.ts`
  fails on English written straight into JSX (text between tags, or
  label/title/placeholder/hint/message/accessibility props). None found.
- **24d, search/filters pass** (the owner, 2026-12-12: "almost on every
  screen"): `matchesText` (`src/lib/search.ts`: every typed word must
  appear in some field, case and accents ignored, phone digits typed
  with spaces or dashes still match) and `ListSearch`
  (`src/components/listSearch.tsx`). Filtering runs in the app on the
  list already loaded. Added to:
  - Admins: search (name, username, phone, email, branch), branch,
    status (active by default).
  - Teachers: search, subject, status (active by default).
  - Setup: Subjects (search), Batches (search, class).
  - Fees, Payments: search (name, admission no., receipt, reference),
    paid by (cash, UPI, bank, cheque); the total counts what is shown.
  - Leave requests: search (name, admission no., batch, parent phone).
  - Attendance board: search (subject, batch, teacher, room), Still to
    mark; the summary card still counts the whole day.
  - Subject content (notes, recordings, class notes): search; reset on
    tab change. Assignments: search, To grade (staff) / Not handed in
    (students).
  - Announcements: search on every feed; status on the Admin's Posts
    and the teacher's My posts.
  - Inbox: search, Unread. Audit log: search over who, branch, changed
    fields and text values. Both search the pages loaded so far.
  - Problem reports: search.
  Already there before: Students (search, batch, status), Fees dues and
  student picker, attendance sheet.
  Left without search (short lists): branches, years, boards and
  mediums, rooms, classes, holidays, a student's own leave, fees and
  attendance, timetables (week views with their own pickers).
  Searches show only when the list has more than one item on the
  smaller lists (setup, content, assignments, feeds).
- **Error boundaries:** already in place on every route group (Unit 06,
  `RouteErrorBoundary`); nothing to add.

## Skipped (ask the owner)

- **Sentry:** needs the owner's Sentry project and DSN
  (`EXPO_PUBLIC_SENTRY_DSN`) and the `@sentry/react-native` config plugin
  with a development build. Owner step.

## Decisions (taken 2026-12-11 as the recommended options while the owner was away; change any of them)

- Admins can read their branch's audit rows (the nav already showed
  "Audit log" to Admins, but only the SuperAdmin could read it).
- Problem reports go to the SuperAdmin only, inbox and push, no email
  (Resend's 100 a day).

## Findings

- 25_audit_problems: 20 pgTAP tests. The first dry run caught a missing
  `grant select` on the new table (this project grants per table) and
  one wrong expectation (an Admin reading `audit_log` directly gets no
  rows, not an error).
- Live check on web (staging): Priya opened the audit log, reported a
  problem from the dashboard (sent with "/staff, web, 1.0.0"); the
  SuperAdmin saw it, resolved it, and the audit log showed both changes.
  Staging keeps that one resolved test report.
