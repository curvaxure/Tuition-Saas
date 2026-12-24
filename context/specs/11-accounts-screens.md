# Unit 11: Accounts screens

## Goal

The screens for the accounts built in Unit 10: the SuperAdmin manages
Admins and their permission switches; Admins manage teachers and
students of their branch, admit students with a stepper (no fee step
until Unit 19), and use the account actions on any person.

Split in three (ai-workflow-rules: small units, a migration before the
screens that use it):

- **11a (done):** Admins screen (SuperAdmin), shared account pieces.
- **11b (done):** Teachers screen; teacher branches migration.
- **11c (done):** Students list, student profile, admit-student stepper.

## Design

### Shared (11a)

- **Username field** (`FormUsernameField`): typed by the Admin, checked
  400 ms after typing stops with `username_available()`: "Checking…",
  "Available", "Already taken, try another." The format rule is the
  database's (3-30 letters, digits, dot, dash, underscore).
- **Temporary password** (`TemporaryPasswordCard`): made by the server,
  shown once with Copy, never stored by the app (owner, 2026-12-10).
  Emailed too from Unit 12.
- **Account actions** (`PersonActions`, same on every person): change
  username, reset password, deactivate / reactivate, delete with a
  confirm ("Hidden now, can be undone for 30 days, then personal
  details are removed"), restore while deleted. Delete shows only when
  `can_manage_person(…, 'delete')` allows it.
- **Details:** name, contact email and phone through
  `update_person_details()` (migration `…0500_person_details`), which
  applies `can_manage_person`.
- Editors open in place above the list (`EditorCard`), as in Setup.

### Admins (11a)

- SuperAdmin only. List: name, username, branch, number of switches on,
  status label. New admin: name, username, branch, email, phone, a
  preset (Branch manager, Front desk, Academic coordinator) then the
  seven switches, each with a one-line hint.

### Teachers (11b)

- Teachers of the working branch (Admin: their own; SuperAdmin: the one
  picked in the top bar, under More). Row: name, username, subject
  count in the branch, pay ("₹600 a lecture") when the viewer may see
  pay (Accounts or Teacher pay switch).
- New / edit: name, username (new only), email, phone, pay model chips
  (fixed monthly, per lecture, per hour), rate typed in rupees (stored
  in paise, `src/lib/money.ts`), subjects ticked from the branch's list
  (owner, 2026-12-10). Inactive subjects are offered only if already
  ticked.
- **Branches** (owner, 2026-12-10, "super admin and admin"): the
  SuperAdmin ticks any branches, and subjects are grouped by branch. An
  Admin adds an existing teacher of another branch by exact username
  ("Add from another branch") and takes a teacher off their branch
  ("Remove from <branch>", shown instead of Delete when the teacher
  works elsewhere too). A teacher keeps at least one branch. Migration
  `…0600_teacher_branches`: `find_teacher`, `add_teacher_branch`,
  `remove_teacher_branch` (also drops that branch's subjects).
- Save order: new branches, then subjects, then removed branches.
- Without the Accounts switch: read-only list.

### Students (11c)

- **List** (`/staff/students`): search (name, username, admission
  number, parent phone) and filters: batch, status (Active,
  Deactivated, Deleted). Row: name, admission number (mono), batch,
  status label. "+ Admit student" for the Accounts switch. Search and
  filters run in the app on the branch's list (a branch has hundreds of
  students, not thousands); server search can come in Unit 24. Fee
  status filter and label come with Unit 19.
- **Profile** (`/staff/students/<id>`): `PersonHeader` (name, admission
  number, batch, status, "Call parent" as a `tel:` link). Overview only
  for now: student and parent details with Edit, and the account
  actions. The other tabs (Attendance, Fees, Content activity, Consent,
  History) arrive with their units rather than as empty tabs. Transfer
  to another branch (SuperAdmin, in the profile menu and the Transfers
  page) has no unit in the build plan yet: open question for the owner.
- **Admit student** (`/staff/students/admit`), a `Stepper`:
  1. Student and parent: username, name, date of birth, school, the
     student's phone, address; parent name, relation (mother, father,
     guardian), phone, email.
  2. Batch: active batches of the current year in the branch, filtered
     by class, board and medium chips, each with its number of active
     students. Rooms and capacity arrive with the timetable (Unit 14),
     so no seat limit yet.
  3. Consent: "Paper consent received" with form number (required when
     ticked) and who signed (pre-filled with the parent and relation).
     Left unticked, the parent gives consent in the app at first
     sign-in (Unit 05 gate).
  4. Review and create: everything on one card with "Edit" per step.
     Creates the account; the success card shows the admission number,
     username and temporary password once, with "View profile" and
     "Admit another".
  Fee step comes in Unit 19. Admission only into the current year: on a
  past year the page says so.
- Without the Accounts switch: list and profile are read-only.
- SuperAdmin: Students under More, for the branch picked in the top
  bar (same as Teachers).

## Implementation

- `src/features/accounts/`: `schema.ts`, `queries.ts`,
  `UsernameField.tsx`, `TemporaryPasswordCard.tsx`,
  `PermissionSwitches.tsx`, `PersonActions.tsx`, `AdminsScreen.tsx`,
  `TeachersScreen.tsx`; 11c adds `StudentsScreen.tsx`,
  `StudentProfileScreen.tsx`, `AdmitStudentScreen.tsx`.
- `src/components/ui/`: `Switch` (11a); 11c adds `Stepper`,
  `SearchField`.
- `src/components/editor.tsx`, `formFields.tsx`: list-and-editor pieces
  shared with Setup (moved there in 11a).
- `src/services/accountsApi.ts`: functions and queries for all of the
  above.
- Routes: `app/staff/super/admins.tsx`, `app/staff/teachers.tsx`; 11c
  turns `app/staff/students.tsx` into a folder (`_layout`, `index`,
  `[id]`, `admit`).

## Dependencies

Units 06 (shell), 07-08 (branches, classes, subjects, batches), 10
(accounts backend and Edge Functions on staging).

## Verify when done

- Jest: forms (schemas), presets, username check, teacher create / edit
  / branches / remove, student list search and filters, stepper
  validation per step and the create body, read-only without the
  switch.
- pgTAP: `09_person_details`, `10_teacher_branches`.
- Web at phone, tablet and desktop widths, light and dark, no sideways
  scroll.
- Android emulator: each screen, keyboards (phone, number, email),
  copying the password, long forms scrolling, the stepper.
- Staging writes (creating test people) only with the owner's go-ahead.

## Findings (2026-12-10)

- On web, `Modal` content renders outside the themed view, so colour
  tokens were missing in menus; `Menu` now applies `tokenStyle` inside
  the modal (code-standards rule).
- RNTL: use `toBeChecked()` / `toBeSelected()` and `await fireEvent`.
- An Admin can't see a teacher's other branches (RLS), so whether
  Delete is allowed is asked from the server (`can_manage_person`).
- Android: the Students tab first opened the admission form, because
  the new nested Stack had no initial route; fixed with
  `initialRouteName: 'index'` (now a code standard). Web hid it.
- Android keyboards checked: rate 0x2002 (number with decimals),
  phones 0x3, email 0x21, username 0x80001 (no suggestions). Date of
  birth opens the native picker; it can't be in the future.
- Expo Go sometimes fails the first bundle load after the emulator
  starts ("Compiling JS failed … ';' expected" at valid auth-js code);
  reopening the app fixes it. Not our code; watch it with dev builds.
- A single-file Jest run seemed to hang: TanStack Query cache timers
  kept it alive; test clients now use `gcTime: Infinity`.
- Real admission on staging from Android (owner's go-ahead): PUNE26005
  created, password copied and pasted back, profile opened, then
  deleted.
- Profile layout: Edit details sits in the header next to Call parent,
  so the Student and Parent columns start level on desktop.
- Follow-ups: editor cards stretch full width on desktop; the Select
  menu isn't anchored under its field on wide screens.
