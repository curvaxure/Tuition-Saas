# Tuition App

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

## Overview

A single app (web, Android, iOS, built with Expo) that runs a tuition
business with 4 to 10 branches and 300 to 1,000 students. The owner
(SuperAdmin) sees every branch from one dashboard; each branch is run by
Admins with switchable permissions; Teachers teach in one or more branches;
Students (usually on a parent's phone) see their timetable, notes,
assignments, fees and announcements. It replaces registers, WhatsApp
groups and spreadsheets for timetable, attendance, fees, study material
and parent communication, while keeping the business in control: no
self signup, no online payments, and every record tied to a branch and an
academic year.

**Delivery model:** the app is sold as a personalised (white-label) app
to each tuition owner. Each owner gets a build with their own name, logo
and colours, published on the owner's own Google Play and Apple developer
accounts. Each client also gets a **separate backend and database**
(own Supabase project, file bucket and email sender), because owners can
need the app to work differently. One shared code base serves every
client; differences come from feature flags and settings, never from
separate copies of the code. Details in `architecture.md`.

## Roles

| Role | Scope | Created by |
| --- | --- | --- |
| SuperAdmin | All branches, all settings, cross-branch dashboard, branch switching | Seeded at setup |
| Admin | One branch, minus any permission switch that is off (Fees, Teacher pay, Accounts, Academics, Enquiries, Reports, Announcements) | SuperAdmin |
| Teacher | Only the batches and subjects assigned to them, in one or more branches. Sees own pay summary, not own performance view. Announcements need Admin approval. | Admin or SuperAdmin |
| Student | Own data and own class. Exactly one branch and one batch at a time. Used on a parent's phone. No Parent role. | Admin or SuperAdmin |

## Goals

1. A branch can go live on the MVP and stop using paper registers for
   attendance and paper books for fee receipts within its first month.
2. An Admin can admit a new student (account, batch, fee plan, consent)
   in under 5 minutes.
3. A teacher can mark attendance for a 40-student lecture in under
   60 seconds on a phone.
4. The SuperAdmin sees today's attendance, this month's collections and
   total dues for every branch on one screen, without switching branches.
5. No user can ever read or change another branch's data unless their
   role allows it, enforced in the database (RLS), not only in the app.
6. Running cost stays under about $45 a month per client at launch
   (one Supabase project, R2, email free tier), excluding the owner's
   store and domain fees.
7. A new client's personalised app (name, logo, colours, store listing)
   can be produced from one config file without code changes.

## Core User Flow

1. SuperAdmin sets up branches, rooms, academic year, boards, mediums,
   classes, subjects and batches, then creates Admin accounts with
   permission switches.
2. Admin creates teacher accounts (subjects, branches, pay model and rate)
   and assigns teachers to batch + subject.
3. Admin builds the weekly timetable per batch (room, teacher, optional
   Meet/Zoom link); the app blocks room, teacher and batch clashes.
4. Admin admits a student (often converted from an enquiry): parent
   details (one parent email in the profile), batch, paper consent
   ticked, fee (the batch's two installments, discount). The app creates the
   login (username typed by the Admin, temporary password) and emails it
   to the parent.
5. Student signs in, is forced to change the password, then the parent
   gives in-app consent. Without consent the app stays on that screen.
6. Student sees today's lectures, notes, recordings, assignments,
   and announcements; their own fees sit privately under Me and are
   never shown on Home. They can mark themselves absent in advance;
   Admin calls the parent and approves or rejects.
7. Teacher opens today's lecture, marks attendance (all present by
   default, tap the absent ones), uploads notes or a recording link,
   posts assignments and grades submissions. Teacher announcements go
   to the Admin for approval before students see them.
8. Admin records fee payments by hand (cash, UPI, bank, cheque); the app
   issues a numbered branded PDF receipt, emails the parent and shows it
   in the student's app.
9. Push notifications and email tell people about cancellations, leave
   decisions, receipts, new assignments and announcements.
10. At year end, the promotion wizard moves each class forward (untick
    exceptions), carries unpaid balances forward and archives the old year.

## Features

Full detail and the permission matrix are in the requirements doc.
Phase split (MVP / Phase 2 / Phase 3) is a proposal the user has not yet
confirmed.

### MVP (Phase 1)

- Setup: branches, rooms with capacity, academic years, boards, mediums,
  classes, subjects, batches (morning/evening), branch branding.
- White-label: app name, logo, colours, bundle ids and store listing
  come from a per-client config file; each client has its own backend.
- Feature flags per client (turn modules such as quizzes, doubt forum,
  enquiries, teacher pay on or off) and SuperAdmin-editable settings.
- Accounts: Admin permission switches with presets; admin-created teachers
  and students; forced password change; consent screen; reset by Admin or
  by email link; deactivate; delete (soft delete with a 30-day undo,
  then personal fields are anonymised while fee and mark rows stay).
  Consent withdrawal and data export are done by an Admin on request in
  the MVP (self-service comes in Phase 3). Siblings on one phone stay signed in
  together and switch between children in one tap; each child's
  notifications are labelled with their name.
- Teacher setup: subjects, branches, batches, pay model (fixed monthly,
  per lecture, per hour) and rate.
- Timetable: weekly lectures, room/teacher/batch clash check, room capacity
  warning, cancel or reschedule with push alert, Google Meet link per
  lecture for live online classes (free group calls run 60 minutes).
  Holiday calendar per batch, because Classes 10-12 get fewer holidays;
  lectures on a holiday are skipped.
- Attendance: per lecture (present, absent, late); student self absence as
  a leave request; Admin approve/reject with call note.
- Fees: set per batch and paid in two installments (amount and due date
  each), discount and scholarship per student; other plan types can be
  added later. Manual payments (cash, UPI, bank, cheque), partial
  payments applied to the oldest unpaid installment, numbered PDF receipts, dues list, reversal instead of
  edit. No GST for now.
- Fee reminders only when an Admin sends them (push + email to the
  parent, polite wording). Students never see a standing "fee due" alert
  on Home; fee details live under Me → My fees.
- Content: notes and images on R2, recordings as YouTube unlisted videos
  played inside the app in an embedded player for logged-in students of
  that batch, link never shown or copyable, shared class notes, assignments with file
  upload (PDF, images, Word, PowerPoint, Excel), grading with marks and
  reply.
- Announcements: one feed for students and teachers; target all, branch,
  class or batch. Teachers draft for their assigned classes; an Admin
  approves before it goes out.
- Notifications: app push (Expo) and web push (browser, free) + email
  for key events; in-app inbox.
- Light and dark themes.
- Dashboards: SuperAdmin cross-branch; Admin branch.
- Basics: academic year on every record, audit log, search and filters,
  report-a-problem button. English UI only, with all text kept in
  translation files so a language can be added later.

### Phase 2

- Quizzes (MCQ auto-marked, written answers graded).
- Exams, marks entry (marks only, no grades), report card PDFs,
  progress charts.
- Subject-wise doubt forum.
- Teacher leave with substitutes.
- Teacher pay calculation from lectures and hours actually taken (after
  cancellations and substitutions), payouts, and a pay summary the
  teacher can see.
- Late fines, refunds, carry forward. (No automatic fee reminders:
  Admin-sent only.)
- Year rollover: SuperAdmin creates the next academic year and copies
  batches, subjects and fee settings; bulk promotion wizard per class
  (everyone ticked, untick exceptions such as repeaters or leavers);
  unpaid balances become next year's opening due; old year archived
  read-only.
- Enquiry / lead tracking (Admin only): enquiry with source, status
  (new, contacted, trial, joined, lost) and follow-up date shown on the
  Admin dashboard; one-tap convert to student pre-fills admission.
- Reports with Excel and PDF export.
- Teacher performance view.

### Phase 3

- Offline notes (downloaded inside the app).
- Self-service consent withdrawal, data export and delete.
- Scheduled database backup export to R2.
- Permission preset editor, richer audit log filters.

## Scope

### In Scope

- One Expo codebase for web, Android and iOS.
- Supabase backend with row-level security per branch and role.
- Manual fee recording with receipts and dues.
- Push (Expo on phones, Web Push in browsers) and email notifications.
- India DPDP consent flow, audit log, soft delete with anonymisation.
- Everything listed in the three phases above.

### Out of Scope

- Online payments, payment gateways, UPI collect links.
- WhatsApp and SMS messages.
- Student or parent self signup, and a separate Parent role or app.
- Built-in video calling or streaming (Google Meet links only).
- Paid video hosting or true copy protection for recordings (decided:
  YouTube only; a shared link can still be watched outside the app).
- UI languages other than English (text stays in translation files so
  one can be added later).
- Grades (A1, A2...); marks only.
- GST on receipts (not for now).
- Teachers seeing their own performance view.
- A student in two branches or two batches at the same time.
- Digital ID cards.
- Payroll compliance (PF, ESI, TDS); teacher pay is a calculation and a
  payout record only.
- Accounting / GST filing; receipts only, with no GST lines (decided:
  no GST for now).
- AI features such as auto-generated questions.

## Success Criteria

1. SuperAdmin can create a branch, an Admin with the "Front desk" preset,
   and that Admin cannot see the Fees menu or read fee rows via the API.
2. An Admin of branch A gets zero rows when querying any branch B table
   directly with their session (proven by an automated RLS test).
3. A newly admitted student can sign in on Android, iOS and web, is forced
   to change password, cannot pass the consent screen without consent,
   and then sees only their batch's timetable.
4. A teacher marks attendance for a lecture; the student and the Admin
   dashboard see it within a minute.
5. Recording a partial payment updates dues, creates a receipt with the
   next number in the branch series, emails the parent and shows the PDF
   in the student app.
6. A student's self-absence request reaches the Admin as a push alert, and
   the decision reaches the student as a push alert.
7. Cancelling a lecture sends a push to every student in that batch.
8. Every create/update/delete on business tables appears in the audit log
   with who, what, before and after.
9. No hard-coded UI strings: every label comes from `locales/en.json`.
10. A teacher's announcement is not visible to students until an Admin
    approves it.
11. Changing the client config (name, logo, primary colour) and building
    produces a correctly branded app without code edits.
12. On one phone, a parent can add a second child's login, switch between
    the two in one tap without typing a password again, and each push
    notification shows which child it is for.
13. Receipts are numbered `PUNE/2026-27/0001` style (4-letter branch code
    / academic year / running number), with no gaps or duplicates.
14. A new client can be set up (backend, app build, web app) from the
    onboarding script and checklist in one working day.
15. A migration rolled out with the rollout workflow reaches every client
    database, and the workflow reports each client's schema version.
16. Turning a module off in a client's flags hides it in the app and the
    server refuses its actions.
