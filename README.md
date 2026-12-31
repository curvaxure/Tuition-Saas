# Tuition SaaS

One app for tuition centres, sold as a subscription. A solo tutor or a
coaching institute with several branches signs up on the website, gets a
14-day free trial, sets up the centre in a guided wizard and then runs
timetables, attendance, fees, notes, homework, quizzes, exams, chat and
parent updates from one Expo app on the web, Android and iOS.

Every centre shares the same app and the same Supabase database. Each
centre's data is kept apart by row-level security, and each centre gets
its own logo, colour and web address (`{centre code}.{app domain}`) at
runtime (basic white-label).

This README is the map. The detail lives in [`context/`](context/), which
is kept up to date with the code; where a doc and the code disagree, the
code wins and the difference is listed in
[Where code and docs differ](#where-code-and-docs-differ).

> Brand name, prices, phone, email, address, GSTIN and the domain are
> still placeholders (`[Your brand]`, `[YOUR PRICE]`). See
> [Before going live](#before-going-live).

## Contents

- [What the product does](#what-the-product-does)
- [Tech stack](#tech-stack)
- [Services we use](#services-we-use)
- [Architecture](#architecture)
- [Repository layout](#repository-layout)
- [Modules](#modules)
- [Roles](#roles)
- [Permissions](#permissions)
- [Plans, limits and centre states](#plans-limits-and-centre-states)
- [Tenancy and data separation](#tenancy-and-data-separation)
- [Local setup](#local-setup)
- [Environment variables](#environment-variables)
- [Tests and checks](#tests-and-checks)
- [Database migrations](#database-migrations)
- [Deployment](#deployment)
- [Demo centre](#demo-centre)
- [Before going live](#before-going-live)
- [Known gaps](#known-gaps)
- [Where code and docs differ](#where-code-and-docs-differ)
- [Docs index](#docs-index)

## What the product does

| For                      | What they get                                                                                                   |
| ------------------------ | --------------------------------------------------------------------------------------------------------------- |
| Tuition owners (buyers)  | Public website, sign up with a free trial, setup wizard, plan and billing, centre policies, staff and branches  |
| Office staff             | Admissions, students, teachers, timetable, attendance, fees and receipts, leave, announcements, reports         |
| Teachers                 | Today's lectures, attendance (if the centre allows), notes, assignments, quizzes, doubts, marks, leave, own pay |
| Students                 | Timetable, classroom (notes, recordings, assignments, quizzes), doubts, exams and results, fees, chat           |
| Parents (optional login) | Each child's classes, attendance, published results, fees and receipts, leave requests, chat                    |
| You (the platform owner) | A console for every centre: plans and prices, revenue, coupons, tickets, support sign-in, your own team         |

Buyers are **tuitions only**: solo tutors and coaching institutes,
including chains with many branches. Schools and colleges are out of
scope.

## Tech stack

| Layer         | Technology                                                                                                                                 |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| App           | Expo SDK 58, React Native 0.88, React 19, TypeScript (strict)                                                                              |
| Routing       | Expo Router (file based, typed routes); the web export is a single-page app                                                                |
| Styling       | NativeWind 4 (Tailwind 3 classes) with tokens in `tailwind.config.js`, matched to the design canvas                                        |
| UI kit        | Own components in `src/components/ui/`, icons from `lucide-react-native`, calendars from `react-native-calendars`                          |
| Server state  | TanStack Query 5                                                                                                                           |
| Client state  | Zustand 5 (centre on this device, branch and year in view, parent's chosen child, saved accounts)                                          |
| Forms         | react-hook-form + zod (the same zod schemas check Edge Function input)                                                                     |
| Text          | i18next; every string in `locales/en.json` (English only for now)                                                                          |
| Database      | Supabase Postgres 17 with row-level security, pg_cron, pg_net, Vault                                                                       |
| Auth          | Supabase Auth: username logins on an internal address, email logins for Centre heads and the company team, email one-time codes at sign up |
| Server logic  | Supabase Edge Functions (Deno, TypeScript), 23 functions in `supabase/functions/`                                                          |
| Realtime      | Supabase Realtime (Broadcast from the database, one private topic per person) for chat and staff screens                                   |
| Files         | Cloudflare R2 through signed URLs                                                                                                          |
| Email         | Resend                                                                                                                                     |
| Push          | Expo push service (`expo-notifications`)                                                                                                   |
| Payments      | Razorpay subscriptions, on the web only                                                                                                    |
| PDF and Excel | `pdf-lib` (receipts, invoices, report cards); own small `.xlsx` reader for imports; `xlsx` only for writing templates and exports          |
| Tests         | Jest + React Native Testing Library; pgTAP for SQL and row-level security                                                                  |

## Services we use

Every outside service the app talks to, what it is for, where the code
calls it, its status and what it needs. Key names only: real values live
in Edge Function secrets, Supabase Vault and EAS, never in this repo.

| Service                                                                 | What we use it for                                                                                                                                              | Where in the code                                                                             | Plan, region and status                                                                                                                                                                                                                                                                                                                                                                      | Needs                                                                                                                                                                                     |
| ----------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Supabase** (Postgres, Auth, Edge Functions, Realtime, pg_cron, Vault) | The whole backend: every table and rule, sign in, server actions, scheduled jobs, live chat updates                                                             | `src/services/supabaseClient.ts` (the only client), `supabase/`                               | One shared project "Tuition SaaS", Mumbai (ap-south-1), free plan today. Every migration is loaded and the hosted schema matches a local reset (2026-12-30). No Edge Functions are deployed and Vault has no `dispatch_url` or `dispatch_secret` yet, so the scheduled jobs that call functions do nothing until go-live setup. Move to a paid plan before launch for backups and no pausing | App: `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`. Functions: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` or `SUPABASE_SECRET_KEYS` (set by Supabase) |
| **Supabase Auth email**                                                 | Sign-up one-time codes (`signInWithOtp`, `verifyOtp`) and password reset for email logins (Centre heads, company team)                                          | `src/services/authService.ts`, `src/services/signupApi.ts`                                    | Built-in mailer for now, which sends only a few emails an hour; set a custom SMTP sender (Resend can be it) before launch                                                                                                                                                                                                                                                                    | SMTP settings in the Supabase dashboard                                                                                                                                                   |
| **Cloudflare R2**                                                       | Every file: notes, assignment answers, logos, profile photos, receipts, invoices, report cards, chat photos and documents, exports, the student import template | `supabase/functions/_shared/r2.ts`, `sign-file-url`, `src/services/fileService.ts`            | Not set up on this project yet: until the keys are added, uploads, receipt and invoice PDFs, exports and the import template don't work                                                                                                                                                                                                                                                      | `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, optional `R2_UPLOAD_NO_OVERWRITE`                                                                               |
| **Resend**                                                              | Email: login details, reset links for username logins, receipts, fee reminders, announcement and leave notices                                                  | `supabase/functions/_shared/email.ts`, `dispatch-notifications`, `request-reset`              | Account exists from the single-client app; key and sending domain still to be set on this project                                                                                                                                                                                                                                                                                            | `RESEND_API_KEY`, `EMAIL_FROM`, `APP_URL` (reset links)                                                                                                                                   |
| **Razorpay**                                                            | Plan subscriptions: hosted checkout page, upgrades, downgrades at renewal, cancel, coupons as offers, payment and invoice events                                | `billing-checkout`, `razorpay-webhook`, `invoice-pdf`, `_shared/razorpay.ts`                  | Not set up yet. Without keys checkout answers `payments_not_set_up`. Live keys (`rzp_live_`) are refused unless `RAZORPAY_ALLOW_LIVE=true`                                                                                                                                                                                                                                                   | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `RAZORPAY_ALLOW_LIVE`; each plan's monthly and yearly Razorpay plan id in Console > Plans                            |
| **Expo push service**                                                   | Push notifications on Android and iOS (inbox notices and chat messages)                                                                                         | `supabase/functions/_shared/push.ts`, `dispatch-notifications`, `src/services/pushService.ts` | Free. Needs the EAS project id and the store push credentials                                                                                                                                                                                                                                                                                                                                | `easProjectId` in `clients/<id>/config.ts`; FCM (Android) and APNs (iOS) keys in EAS                                                                                                      |
| **EAS** (Expo Application Services)                                     | Store builds, store submission, over-the-air updates                                                                                                            | `app.config.ts`, `clients/<id>/config.ts`                                                     | Not set up in this repo yet (no `eas.json`)                                                                                                                                                                                                                                                                                                                                                  | Expo account, Apple and Google developer accounts                                                                                                                                         |
| **Cloudflare Pages** (planned host)                                     | Hosting the web app and the marketing website (`npm run export:web` makes `dist/`)                                                                              | none in code                                                                                  | Chosen in the architecture doc; not deployed yet. Needs a wildcard for `{centre code}.{app domain}`                                                                                                                                                                                                                                                                                          | Domain and DNS                                                                                                                                                                            |
| **YouTube** (unlisted videos)                                           | Class recordings, played inside the app for that batch's students                                                                                               | `src/services/contentApi.ts`, `src/features/content/`                                         | Free; the centre uploads to its own channel                                                                                                                                                                                                                                                                                                                                                  | none                                                                                                                                                                                      |
| **Google Meet** (links)                                                 | Live online classes: a Meet link saved per lecture, opened from the timetable                                                                                   | `src/services/timetableApi.ts`                                                                | Free Meet allows group calls of up to 60 minutes                                                                                                                                                                                                                                                                                                                                             | none                                                                                                                                                                                      |
| **SMS provider** (not chosen)                                           | Would send sign-up codes and login details by text; sign up uses an email code until then                                                                       | none yet                                                                                      | Not set up (costs money per message)                                                                                                                                                                                                                                                                                                                                                         | to be decided                                                                                                                                                                             |
| **Sentry** (planned, not wired)                                         | Crash reports                                                                                                                                                   | none: the package isn't installed and `EXPO_PUBLIC_SENTRY_DSN` in `.env.example` is unused    | Planned in the architecture doc                                                                                                                                                                                                                                                                                                                                                              | `EXPO_PUBLIC_SENTRY_DSN` once added                                                                                                                                                       |

Scheduled jobs run inside Supabase with pg_cron, so no outside scheduler
is needed:

| Job                        | When (UTC)      | What it does                                                                               |
| -------------------------- | --------------- | ------------------------------------------------------------------------------------------ |
| `dispatch-notifications`   | every minute    | Wakes the Edge Function that sends queued push and email notices                           |
| `dispatch-chat-push`       | every minute    | Retries chat pushes (a new message also wakes it at once)                                  |
| `publish-announcements`    | every minute    | Publishes announcements whose time has come                                                |
| `turn-in-due-drafts`       | every 5 minutes | Turns in answer drafts at their due time                                                   |
| `billing-tick`             | hourly at :07   | Writes each centre's plan state and logs `delete_due` for closed centres past 30 days      |
| `apply-scheduled-moves`    | daily 18:35     | Applies student moves set for a later date                                                 |
| `snapshot-monthly-stats`   | daily 18:40     | Dashboard figures                                                                          |
| `apply-late-fines`         | daily 19:30     | Adds late fines to overdue installments                                                    |
| `anonymise-deleted-people` | daily 21:00     | Removes contact details of people deleted more than 30 days ago (fee and marks rows stay)  |
| `purge-closed-centres`     | daily 21:30     | Deletes the rows and sign-ins of every centre closed more than 30 days ago                 |
| `purge-files`              | hourly at :45   | Wakes the Edge Function that deletes those centres' files in R2, while any wait            |
| `billing-quantity-sync`    | daily 20:15     | Wakes the Edge Function that sets each paid subscription's next charge to today's students |

The notification jobs call the Edge Function through `pg_net`, with the
URL and a shared secret kept in Supabase Vault as `dispatch_url` and
`dispatch_secret`; the function checks it against `DISPATCH_SECRET`.
`purge-files` and `billing-quantity-sync` use the same secret, at
`dispatch_url` with `dispatch-notifications` swapped for their own name.

## Architecture

```
 Expo app (web, Android, iOS), one binary for every role and the console
 app/ routes  ->  src/features/*  ->  src/services/*   (the only place that imports supabase-js)
                                          |
                  +-----------------------+------------------------+
                  |                       |                        |
         PostgREST tables/RPCs    Edge Functions (Deno):     Realtime Broadcast
                  |               accounts, money, files,    (topic chat:<user id>)
                  |               PDFs, sign up, billing
                  +-----------------------+
         Postgres: RLS on every table + restrictive centre_isolation,
         SECURITY DEFINER functions owned by app_definer, pg_cron jobs
                                          |
              R2 (files)  -  Resend (email)  -  Expo push  -  Razorpay (plans)
```

- **One app, every role.** After sign in the app routes by role:
  `/student`, `/teacher`, `/staff` (office staff and Centre head; Centre
  head pages under `/staff/super`), `/parent` and `/platform` (company
  team). The marketing site is the `(site)` route group, shown on the web
  only.
- **The server decides.** Menus are hidden in the app for comfort, but
  every rule is enforced in Postgres (row-level security and definer
  functions that call `can_act(permission, branch)`) or in an Edge
  Function. The app never holds broad write rights.
- **Gates.** `my_gate()` answers the next step for the signed-in person:
  `paused` (the centre's plan lapsed), `change_password` (first sign in or
  after a reset), `consent` (students) or `ok`. Until it is `ok`, every
  gated policy refuses data, so an app bug can't skip a gate.
- **Phone and wide layouts.** Under 768 px the app uses bottom tabs and a
  More page; from 768 px a side navigation. Same components.
- **Deletes answer 204 No Content** with no body; only `delete-my-account`
  and `close-centre` answer 200 with a JSON confirmation. A missing or
  out-of-reach item answers 403, so existence never leaks (rule in
  [`code-standards.md`](context/code-standards.md)).
- **Privileged work goes through Edge Functions:** creating accounts,
  recording and reversing payments, receipts and invoices, signed file
  links, exports, sign up, imports, closing a centre, billing.

Full detail: [`context/architecture.md`](context/architecture.md). Its
older parts describe the single-client app, so read
[`context/saas-plan.md`](context/saas-plan.md) first; it wins.

## Repository layout

```
app/                    Expo Router routes only (no data fetching or rules)
  (auth)/               sign in, find centre, forgot and change password, consent, add parent, PIN switch
  (site)/               website: home, features, pricing, demo, contact, terms, privacy, refund
  student/ teacher/ parent/ staff/ platform/   one folder per experience
  staff/super/          Centre head only: branches, people, admins, policies, support, years,
                        boards, transfers, consent requests, close centre
  onboarding.tsx  choose-centre.tsx  settings.tsx  notifications.tsx  report-problem.tsx  chat/
src/
  features/<feature>/   screens, components, queries, mutations, schemas (43 features)
  services/             wrappers for Supabase, auth, files, functions, realtime, push
  components/           shared UI kit (ui/) and shell pieces
  lib/                  pure helpers (money in paise, IST dates, staff levels, errors)
  stores/               Zustand stores
  types/                database.types.ts (generated, never hand-edited)
  theme/                colour and type helpers
clients/                identity of the store app (name, bundle ids, icons, default accent, app domain)
supabase/
  migrations/           every schema change, in order
  functions/            Edge Functions; shared code in _shared/
  tests/database/       pgTAP tests (71 files)
  seed.sql, seed-demo.sql   local seed and demo centre
design/canvas/          copies of the design canvas boards the screens are matched to
context/                product, architecture, UI, standards, workflow, plan, specs, code map, review log
locales/en.json         every UI string
scripts/                code map and pgTAP runner
THREAT-MODEL.md         threats and the controls for them
```

[`context/code-map/`](context/code-map/) has one page per feature listing
its files, screens and functions (`npm run code-map` rebuilds it).

## Modules

What was built, in build order. Each line links to the spec with the full
decisions.

### Core tuition operations (ported from the single-client app, units 01-40)

| Area                              | What it does                                                                                                                                                                                                                | Spec                                                                                                                                |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Setup                             | Branches, rooms with seats, academic years, boards, mediums, classes, subjects, batches, holidays, fee plans, branding                                                                                                      | [07](context/specs/07-org-setup-schema.md), [08](context/specs/08-setup-screens.md)                                                 |
| Accounts                          | Staff, teachers and students made by the office with typed usernames; forced password change; consent; reset; deactivate; soft delete with a 30-day undo, then contact details removed                                      | [10](context/specs/10-accounts-backend.md), [11](context/specs/11-accounts-screens.md)                                              |
| Siblings on one phone             | Several saved logins on a device, switched in one tap                                                                                                                                                                       | [06b](context/specs/06b-sibling-switch.md)                                                                                          |
| Files                             | Uploads to R2 with signed links                                                                                                                                                                                             | [09](context/specs/09-files.md)                                                                                                     |
| Notifications                     | In-app inbox, push and email from one outbox                                                                                                                                                                                | [12](context/specs/12-notifications.md)                                                                                             |
| Timetable                         | Weekly lectures with room, teacher and batch clash checks, cancel and reschedule with alerts, Meet links, holidays                                                                                                          | [13](context/specs/13-timetable-backend.md), [14](context/specs/14-timetable-screens.md), [15](context/specs/15-lecture-changes.md) |
| Attendance                        | Per lecture (present, absent, late), self absence as a leave request, approvals with call notes                                                                                                                             | [16](context/specs/16-attendance.md), [17](context/specs/17-self-absence.md)                                                        |
| Fees                              | Fee plans with installments, discounts, manual payments (cash, UPI, bank, cheque), numbered PDF receipts, dues, reversal instead of edit, reminders sent only by staff, late fines, refunds, carry forward                  | [18](context/specs/18-fees-backend.md), [19](context/specs/19-fees-screens.md), [29](context/specs/29-late-fines-refunds.md)        |
| Content                           | Notes and files, YouTube recordings in an embedded player, chapters and topics per class subject; teachers read other batches' notes and recordings in their branch when the library policy is "all"                        | [20](context/specs/20-content.md)                                                                                                   |
| Assignments                       | File answers, grading with marks and a reply                                                                                                                                                                                | [21](context/specs/21-assignments.md)                                                                                               |
| Announcements                     | To all, a branch, a class or a batch; teacher posts approved by the office (centre policy)                                                                                                                                  | [22](context/specs/22-announcements.md)                                                                                             |
| Dashboards                        | Centre head across branches, office staff per branch                                                                                                                                                                        | [23](context/specs/23-dashboards.md)                                                                                                |
| Teacher leave and pay             | Leave with substitutes; pay worked out from lectures and hours actually taken                                                                                                                                               | [27](context/specs/27-teacher-leave.md), [28](context/specs/28-teacher-pay.md)                                                      |
| Quizzes                           | Multiple choice marked automatically, written answers graded                                                                                                                                                                | [30](context/specs/30-quizzes.md)                                                                                                   |
| Exams and report cards            | Marks entry, published results, report card PDFs                                                                                                                                                                            | [31](context/specs/31-exams-marks.md), [32](context/specs/32-report-cards.md)                                                       |
| Doubts                            | Subject doubt forum; names hidden from classmates by policy                                                                                                                                                                 | [33](context/specs/33-doubt-forum.md)                                                                                               |
| Enquiries                         | Leads with source, status and follow-up, one-tap admit                                                                                                                                                                      | [34](context/specs/34-enquiries.md)                                                                                                 |
| Year rollover                     | New year copied from the old one, promotion wizard, unpaid balances carried                                                                                                                                                 | [35](context/specs/35-year-rollover.md)                                                                                             |
| Reports                           | Excel and PDF exports                                                                                                                                                                                                       | [36](context/specs/36-reports.md)                                                                                                   |
| Teacher performance               | Per-teacher view for the office                                                                                                                                                                                             | [37](context/specs/37-teacher-performance.md)                                                                                       |
| Profile, transfers, data requests | Own profile and photo; moving people between branches; consent and data requests                                                                                                                                            | [38](context/specs/38-profile.md), [39](context/specs/39-transfers.md), [40](context/specs/40-data-requests.md)                     |
| Audit log and problem reports     | Changes to permissions, fees, marks and attendance always logged; report a problem from any screen                                                                                                                          | [24](context/specs/24-hardening.md)                                                                                                 |
| Recently deleted                  | People deleted in the last 30 days, deleted enquiries and notes, and inactive rooms, each with Restore in place (people need Accounts, rooms Academics, enquiries and notes the Enquiries or Content right for that branch) | migration `20261225170200_chapters_and_restore.sql`, `src/features/deleted/`                                                        |

### SaaS modules (S01-S04, M1-M6)

**Tenancy (S02)** turned the single-client database into one shared
database with a `centres` table and `centre_id` on every tenant table.
See [Tenancy and data separation](#tenancy-and-data-separation) and
[`S02-tenancy.md`](context/specs/S02-tenancy.md).

**Centre sign in (S03).** People sign in with the centre code, username
and password; the login is `{username}@{centre code}.login.{app domain}`,
an address that never receives mail. On the web the address
`{code}.{app domain}` fills in the centre. A Centre head who signed up and
the company team sign in with their own email. Spec:
[`S03-centre-signup.md`](context/specs/S03-centre-signup.md).

**Website (M1a).** Eight public pages on the web: home, features, pricing
(monthly and yearly toggle, plans read from `public_plans()`), book a
demo, contact, and the terms, privacy and refund policies. Demo and
contact forms save a lead (`submit_site_lead`, at most 5 a day per phone
or email). On phones the site pages go to sign in.

**Sign up with a free trial (M1b).** Email, a 6-digit email code, then
your name, centre name, Solo tutor or Coaching institute, size and city.
The centre code is suggested from the name. `create-centre` makes the
centre on a **14-day trial with every feature on** and Institute limits
(300 students, 3 branches, 15 staff logins). No card needed.

**Onboarding wizard (M1c).** Eight steps, each saved as it is finished,
any step can be skipped: institute details and logo; brand colour and web
address (the address can change only while the owner is the only login);
branches; board and classes (usual subjects added); first batch; invite
staff; import students; all set.

**Excel import (M1d).** A template with Name, Class, Batch, Roll number,
Parent name, Parent phone and Fees due. Upload `.xlsx` or `.csv` (up to
5,000 rows), see every row's problems before anything is saved, then
import in turns of 25 with progress. Fees due become the opening balance
when the batch has a fee. In the wizard and on Students > Import from
Excel. Spec: [`M1-website-onboarding.md`](context/specs/M1-website-onboarding.md).

**Plans and billing (M2).** The Centre head sees the plan, usage against
limits and invoices, changes plan and pays on the **web** on a Razorpay
subscription page (iOS and Android say to continue on the website).
Upgrades apply now, downgrades at renewal, cancel at period end with
"Keep my plan". GST of 18% is added (CGST and SGST in the same state,
else IGST); invoices are numbered `INV-YYYY-NNNN` with PDFs. Everyone in
the centre meets the plan states: trial ending (Centre head only, from
7 days before), locked feature, limit reached and paused. Spec:
[`M2-plans-billing-console.md`](context/specs/M2-plans-billing-console.md).

**Platform owner console (M2d), `/platform`.** Overview; institutes (each
centre's counts, plan and status, extend trial by 7 days, change plan,
pause or resume, close, private notes); plans and features (prices,
limits, the ten feature switches, Razorpay plan ids); revenue; coupons
(percent, fixed amount or free months); tickets; support sign-in; team.
Across centres the console shows counts and the owner's contact only,
never student or staff names.

**Parent role (M3).** An optional login the office makes from the
student's profile (Parent logins card: create, link an existing parent to
a sibling, unlink). Parents see Home (today's classes and updates),
Progress (attendance and published results), Fees (dues and receipts; no
paying in the app), Chat and Me (children, leave requests, data requests,
PIN). On a shared phone the parent and children are saved logins;
switching from a child to the parent needs a **4-digit PIN**, stored on
the device as a salted, stretched hash; five wrong tries remove the
parent's saved login. Spec: [`M3-parent.md`](context/specs/M3-parent.md).

**Chat (M4).** One-to-one chats and groups inside a centre: text, photos,
documents and links, read ticks, unread counts, push, pin, mute, block,
clear, export and report. No calls. Who may message whom is under
[Permissions](#chat-who-may-message-whom). A report copies the last 5
messages to Chat reports for the Centre head and the office staff of the
reporter's branches. Spec: [`M4-chat.md`](context/specs/M4-chat.md).

**Centre policies, staff permissions, support access, closing (M5).** The
Centre head's 12 policies, office staff levels with four presets,
support access for the company team, Contact support, Close centre with a
data export, Delete my account, Choose centre (for a teacher at several
centres) and "I teach too" for a Centre head who teaches. Spec:
[`M5-policies-permissions.md`](context/specs/M5-policies-permissions.md).

**Design pass (M6).** Every role's screens matched to the SaaS design
canvas: UI kit, shell, sign-in pages and each role's boards. Specs:
[student](context/specs/M6-design-student.md),
[teacher](context/specs/M6-design-teacher.md),
[office](context/specs/M6-design-office.md),
[Centre head](context/specs/M6-design-head.md); tokens in
[`S04-design-tokens.md`](context/specs/S04-design-tokens.md) and
[`context/ui-context.md`](context/ui-context.md).

**Dark theme: Graphite (2026-12-30).** Dark mode uses cool neutral greys
(page `#0E0F11`, cards `#17181B`, fills `#212226`, borders `#27282D` and
`#3C3E44`, text `#F3F4F6`, `#CDD0D5`, `#9A9DA4`) in place of the earlier
warm, yellowish greys. The yellow accent and state colours stay the same;
the yellow tint is a golden `#3A3214`. Values live in `src/theme/tokens.ts`
and each client's dark accent in `clients/*/config.ts`.

## Roles

Nine roles in two sets. In code the Centre head is `super_admin` and
office staff are `admin`.

### Your company (`platform_staff.role`)

| Role    | Console pages                                                     | Can do                                                                 | Sees student data                       |
| ------- | ----------------------------------------------------------------- | ---------------------------------------------------------------------- | --------------------------------------- |
| Owner   | All                                                               | Everything, including plans, prices, feature switches and the team     | Counts only                             |
| Support | Overview, institutes, plans (read only), tickets, support sign-in | Answer tickets; open a centre's summary inside the Centre head's grant | Only inside a grant; every visit logged |
| Sales   | Overview, institutes, plans (read only), coupons                  | Extend trials, centre notes, coupons                                   | No                                      |
| Billing | Overview, institutes, plans (read only), revenue, coupons         | Revenue, invoices, coupons, plan changes, failed payments              | No                                      |

Only the owner role is used at launch; the others are ready for when you
hire (Console > Team).

### Inside each centre

| Role                        | Who                                                 | Login                                | Sees                                                                                                             |
| --------------------------- | --------------------------------------------------- | ------------------------------------ | ---------------------------------------------------------------------------------------------------------------- |
| Centre head (`super_admin`) | The centre's owner                                  | Always (own email if they signed up) | Everything in every branch of the centre; plan and billing; policies; office staff; support access; close centre |
| Office staff (`admin`)      | Front desk, accountant, coordinator, branch manager | Made by the Centre head              | Only their branch, and only the areas their permission levels open                                               |
| Teacher                     | Teaches batches                                     | Always                               | Their own batches, lectures, students and content; the shared library per policy; own leave and pay              |
| Student                     | Every enrolled student; the main account            | Always                               | Only themselves: classes, classroom, doubts, results, fees                                                       |
| Parent                      | Mother, father or guardian                          | Optional, made by the office         | Only their linked children (not notes, quizzes or doubts, which stay the student's)                              |

- **Solo tutor:** the Centre head ticks the subjects they teach ("I teach
  too"), gets a teacher record and switches between Centre head view and
  Teacher view from the account menu.
- **Teacher at several centres:** one login per centre, saved on the
  device; Choose centre switches between them.

### What each role's navigation shows

| Role         | Pages                                                                                                                                                                                                                                                                                                                      |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Student      | Home, Timetable, Classroom, Updates, Exams, Doubts, Chat, Me                                                                                                                                                                                                                                                               |
| Teacher      | Today, Timetable, Classes, Assignments, Quizzes, Doubts, Chat, Exams, Announcements, Leave, My pay (plan feature), Me                                                                                                                                                                                                      |
| Parent       | Home, Progress, Fees, Chat, Me                                                                                                                                                                                                                                                                                             |
| Office staff | Dashboard, Students, Teachers, Timetable, Attendance, Chat, Leave requests, Fees, Content, Announcements, Exams, Enquiries, Teacher pay, Promotion, Reports, Setup, Audit log, Consent requests, Recently deleted, Chat reports, Problem reports, Contact support (each only with the matching permission or plan feature) |
| Centre head  | Every office page plus Branches, People, Office staff, Transfers, Years, Boards, Centre policies, Support access, Close centre, Plan and billing                                                                                                                                                                           |
| Company team | The console pages for their role (above)                                                                                                                                                                                                                                                                                   |

Source: `src/features/shell/navConfig.ts`.

## Permissions

The model has five layers (from the roles doc): fixed guardrails, plan
limits, the Centre head's policies, fixed roles with office staff levels,
and scope taken from the data. Full reasoning and research:
[`context/roles-and-permissions.md`](context/roles-and-permissions.md), a
copy of the Claude Doc "Roles and permissions for the tuition SaaS".

### Fixed for every centre (guardrails)

| Rule                                                                                         | How it is enforced                                                                                              |
| -------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| No one sees another centre's data, including the company team without a time-limited grant   | Restrictive `centre_isolation` policy on every tenant table                                                     |
| A parent sees only their own children; a student sees only themselves                        | `parent_links`, `is_parent_of()` and `my_student_id()` in policies                                              |
| No parent or outside adult can message a student who isn't their own child                   | `chat_can_message()`                                                                                            |
| A minor's account stays locked until consent is recorded                                     | The `consent` gate in `my_gate()`                                                                               |
| Fee payments are reversed or refunded with a reason, never deleted                           | No delete rights; `reverse-payment` takes a reason                                                              |
| Changes to permissions, fees, marks and attendance always go in the audit log                | Audit triggers, with no switch to turn them off                                                                 |
| Nobody changes their own permissions; the Centre head can't be weakened                      | `set_staff_levels` refuses own levels (hint `own_permissions`); the last Centre head can't delete their account |
| Any message can be reported                                                                  | Chat Report reaches the Centre head and the branch's office staff                                               |
| Deleted people are hidden for 30 days, then contact details removed; fee and marks rows stay | The `anonymise-deleted-people` job                                                                              |

### Always part of the role

- **Teacher:** notes, links, assignments and quizzes for their batches;
  grading; answering doubts; marks for their own subjects; applying for
  leave; seeing own pay.
- **Student:** own classes, content and results; submitting work;
  quizzes; doubts; a leave request if the policy allows.
- **Parent:** each child's progress, attendance, results and fees; apply
  for and withdraw a child's leave; data requests.
- **Centre head:** branches, office staff and their levels, centre
  policies, years and boards, transfers, consent and data requests, plan
  and billing, support access, closing the centre.

### Centre policies (the Centre head's switches)

One `centre_policies` row per centre (no row means the defaults), edited
on Centre policies (`/staff/super/policies`) and read by the server
through `centre_policy(key)`.

| Policy                                                     | Key                                                          | Choices                                                                                     | Default                                     |
| ---------------------------------------------------------- | ------------------------------------------------------------ | ------------------------------------------------------------------------------------------- | ------------------------------------------- |
| Who marks and edits attendance                             | `attendance_marking`, with `attendance_window_hours` (1-168) | Office staff only; teachers within a window of hours after their lecture; teachers any time | Office staff only (window 24 h when chosen) |
| Students mark themselves absent in advance                 | `student_self_absence`                                       | Off; on, as a leave request the office approves                                             | Off                                         |
| Teachers cancel or move their own lecture                  | `teacher_lecture_changes`                                    | Off; needs approval; allowed                                                                | Needs approval                              |
| Teachers send announcements to their batches               | `teacher_announcements`                                      | Off; needs approval; allowed                                                                | Needs approval                              |
| Teachers create chat groups                                | `teacher_chat_groups`                                        | Off; needs approval; allowed                                                                | Needs approval                              |
| Students create chat groups                                | `student_chat_groups`                                        | Off (fixed for now)                                                                         | Off                                         |
| Students message other students                            | `students_message_students`                                  | Off; on                                                                                     | Off                                         |
| Parents message other parents                              | `parents_message_parents`                                    | Off; on                                                                                     | Off                                         |
| Parents message their child's teachers directly            | `parents_message_teachers`                                   | Off; on                                                                                     | On                                          |
| Classmates see each other's doubts without names           | `doubts_without_names`                                       | Off; on                                                                                     | On                                          |
| Teachers see other teachers' content in the shared library | `teacher_content_library`                                    | Own subjects only; all                                                                      | All                                         |
| Fee alerts shown to students                               | `student_fee_alerts`                                         | Off; on                                                                                     | Off                                         |

When lecture changes need approval, the teacher asks, and office staff
with Timetable at Edit or more approve or decline at the top of the
Timetable page; approval makes the change and tells the teacher.

### Office staff permission levels and presets

Office staff are the only role with adjustable permissions. Each of 13
permissions has a level: **0 None, 1 View, 2 Edit, 3 Full** (Full adds
delete and deactivate). The Centre head picks a preset and can change any
row; a changed set shows as Custom. A new office staff member starts as
Front desk (the setup wizard's staff step uses Branch manager). The
server checks levels with `has_perm()` and `can_act()`; staff made before
levels existed fall back to their old on/off switches, counted as Full.

Levels as built (`src/lib/staffLevels.ts`, mirrored in SQL):

| Permission (key)                                              | Front desk | Accountant | Academic coordinator | Branch manager |
| ------------------------------------------------------------- | ---------- | ---------- | -------------------- | -------------- |
| Enquiries and admissions (`enquiries`)                        | Full       | View       | View                 | Full           |
| Students and parents (`students`)                             | Edit       | View       | View                 | Full           |
| Teachers: add, edit, assign batches (`teachers`)              | View       | View       | Edit                 | Full           |
| Attendance and teacher login times (`attendance`)             | Edit       | None       | Edit                 | Full           |
| Timetable and substitutes (`timetable`)                       | View       | None       | Full                 | Full           |
| Syllabus, content, exams, results, report cards (`content`)   | View       | None       | Full                 | Full           |
| Student and teacher leave approval (`leave`)                  | Full       | None       | Full                 | Full           |
| Announcements and approving teacher posts (`announcements`)   | Full       | None       | Full                 | Full           |
| Fees: record payments, send reminders (`fees_record`)         | Edit       | Full       | None                 | Full           |
| Fees: refund, reverse, waive fines, discounts (`fees_adjust`) | View       | Full       | View                 | Full           |
| Teacher pay (`teacher_pay`)                                   | View       | Full       | None                 | Full           |
| Reports and exports for their branch (`reports`)              | None       | View       | View                 | Full           |
| Branch setup: batches, rooms, holidays, fee plans (`setup`)   | None       | None       | Full                 | Full           |

Recording money (`fees_record`) and reversing or refunding it
(`fees_adjust`) are separate, so the front desk that takes payments can't
quietly reverse them. Rows for plan features the centre's plan lacks
(teacher pay and leave, enquiries, chat) show "Not in your plan".

### Chat: who may message whom

Same centre, both active (`chat_can_message(a, b)`):

| From         | May start a chat with                                                                                                                                                                         |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Centre head  | Anyone in the centre                                                                                                                                                                          |
| Office staff | Centre head, office staff and teachers; students and parents of their branch                                                                                                                  |
| Teacher      | Centre head, office staff and teachers; students in their current batches; those students' parents if "Parents message their child's teachers" is on                                          |
| Student      | Office staff of their branch; teachers of their batches; other students of their branch only if the policy is on. Never the Centre head first (they can answer a Centre head who wrote first) |
| Parent       | Centre head; office staff of the child's branch; the child's teachers (policy, default on); their own child; other parents only if the policy is on. Never another student                    |

Groups: the Centre head and office staff make groups that open at once;
teachers per policy (default needs approval, decided by office staff of
the group's branch with Announcements); students can't; parents never.

### Support access (company team inside a centre)

1. The Centre head grants access on Support access for 1, 4, 8 or 24
   hours with a note, and can end it at any time.
2. Support staff pick a reason and a 15, 30 or 60 minute session inside
   the grant (`support_sessions`).
3. Every visit is listed for the Centre head and written to the centre's
   audit log.
4. In this version "inside" is a read-only summary of the centre (counts
   and setup). Signing in as the owner is not built. Payments, passwords
   and the plan can't be changed in support mode.

### Closing a centre and deleting an account

- **Close centre** (Centre head): download the export (every table with
  `centre_id`, as JSON in R2, link valid 10 minutes), type the centre code
  and confirm. Support access ends, the centre becomes `closed` with
  `delete_after` 30 days ahead, every other login is switched off and the
  Centre head is signed out.
- **Deletion after 30 days:** the daily `purge-closed-centres` job deletes
  every row of a centre past `delete_after` and its sign-ins
  (`purge_centre`), and queues its files for the `purge-files` Edge
  Function, which deletes them in R2. The company keeps the centre row
  (marked `purged_at`), invoices, centre events, notes on the centre and
  coupon use. A centre reopened before `delete_after` is not touched.
- **Delete my account:** staff and teachers are deleted at once; a
  student's request goes to the centre as a data request; the last Centre
  head is pointed to Close centre.

## Plans, limits and centre states

Every plan is priced **per student** (2026-12-30). Console > Plans holds a
price per student a month and a price per student a year; they are empty
until you set them (the app shows "[YOUR PRICE]"). A centre pays that price
times its active students, at least 1. Plans differ by features, branches,
staff logins and storage; paid plans have no student cap. Limits are
suggestions you can edit there.

| Plan (code)                   | For                 | Students | Branches  | Staff logins | Storage | Features                                                  |
| ----------------------------- | ------------------- | -------- | --------- | ------------ | ------- | --------------------------------------------------------- |
| Free trial (`trial`, 14 days) | Every new centre    | 300      | 3         | 15           | 50 GB   | All                                                       |
| Solo (`starter`)              | Solo tutors         | Any      | 1         | 2            | 5 GB    | attendance, fees, content, chat                           |
| Institute (`growth`)          | Coaching institutes | Any      | 3         | 15           | 50 GB   | Solo + exams, teacher pay and leave, enquiries            |
| Pro (`pro`)                   | Large institutes    | Any      | Unlimited | Unlimited    | 200 GB  | Institute + custom domain, audit export, priority support |
| Enterprise (`enterprise`)     | Coaching chains     | Custom   | Custom    | Custom       | Custom  | All; "Talk to us"                                         |

- Students counted are active students who haven't left; staff logins are
  active Centre heads, office staff and teachers. Parent logins are free.
- Going over a limit is refused by the database (`check_plan_limit`, hint
  `plan_limit`) and the app shows the limit reached page.
- A missing feature shows the locked feature page (`usePlanFeature(key)`
  in the app, `plan_feature_enabled(key)` on the server).
- Billing is monthly or yearly; prices are before GST.
- The bill: `internal.billed_students()` counts active students (at least
  1). `my_billing` returns `billed_students` and `next_amount_paise`;
  `billing_quote` returns `price_per_student_paise`, `billed_students` and
  the total in `price_paise`. Revenue in the console uses the same count.
- Razorpay: each Razorpay plan's amount is the price **per student**, and
  the subscription's `quantity` is the student count. Checkout starts the
  subscription at today's count. Every night (01:45 India time) the
  `billing-quantity-sync` Edge Function sets the next charge of each paid
  subscription whose count changed to today's students
  (`billing_quantity_drift`, recorded in `centres.billed_quantity`), so a
  bill counts the active students of the night before it, monthly or
  yearly. The webhook does the same after each paid renewal as a fallback.
  A waiting downgrade keeps its plan when the count changes.

Centre states (`centres.status`, worked out by `centre_state()`):
`trial`, `active`, `past_due` (a renewal failed; Razorpay retries),
`cancelled` (usable until `cancel_at`), `paused` (trial ended, cancel date
passed, past due over 7 days, or paused by the company) and `closed`.
When paused, `my_gate()` answers `paused` for everyone: the Centre head
sees the paused page and can pick a plan, and everyone else sees that the
centre is not available. Data is kept for 60 days after a pause.

## Tenancy and data separation

- `centres` is the tenant table; `platform_staff` is the company team.
  Every other public table has `centre_id not null`, an index and a
  `zz_fill_centre_id` trigger that takes the centre from the parent row
  (and refuses a row that names another centre than its parent).
- A **restrictive** policy `centre_isolation` on every tenant table:
  `centre_id = my_centre() or is_backend()`. Restrictive means it is
  joined to every other policy with AND, so no permissive policy can open
  another centre's rows. `is_backend()` is true only with no JWT (pg_cron,
  migrations) or the service role.
- SECURITY DEFINER functions are owned by `app_definer`, which does not
  bypass row-level security, so the restrictive policy scopes them too.
  Helpers that must read across centres are listed in
  `internal.cross_centre_functions` with a reason.
- Unique keys are per centre (branch code, username, admission number,
  year label, receipt number and others).
- Inside a centre, scope comes from the data: office staff see their
  branch (`my_branches()`), teachers their batches (`my_batches()`),
  students themselves, parents their linked children.
- Plan limit triggers run after row-level security, so a centre never
  sees another centre's counts.
- pgTAP `57_tenancy` checks that every `centre_id` table has row-level
  security and `centre_isolation`.
- API reach: helpers that only other definer functions call are not
  callable through the API, and signed out only five sign-up lookups are
  (`centre_code_available`, `centre_public`, `public_plans`,
  `suggest_centre_code`, `submit_site_lead`). pgTAP `86_advisor_hardening`
  checks that every definer function a signed-in user can call checks the
  caller's role, branch or centre. The Supabase security advisor still
  lists those signed-in and signed-out functions as warnings by design;
  see "Hosted database" in [`saas-plan.md`](context/saas-plan.md).

Spec: [`S02-tenancy.md`](context/specs/S02-tenancy.md); threats and
controls: [`THREAT-MODEL.md`](THREAT-MODEL.md).

## Local setup

Needs Node and npm, and Docker for the local database.

```bash
npm install
cp .env.example .env            # placeholders; fill in for your Supabase
npm start                       # Expo dev server (CLIENT=demo by default)
npm run web                     # open on the web
npm run android                 # open on Android
```

Local database:

```bash
npx supabase start              # local Postgres, Auth, Realtime and functions
npx supabase db reset           # apply every migration and seed.sql
npm run db:types:local          # regenerate src/types/database.types.ts
```

If `public.ecr.aws` is blocked on your network, put
`SUPABASE_INTERNAL_IMAGE_REGISTRY=docker.io` before the `supabase`
commands (see "Local testing" in [`saas-plan.md`](context/saas-plan.md)).
`supabase/seed.sql` makes a demo centre with users for every role;
`npm run db:seed-demo` loads more demo data into the linked project.

Point the app at the local stack with
`EXPO_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321` and the local anon key
that `supabase start` prints.

## Environment variables

Names only. Never commit values; `.env` is for your machine.

**App (Expo, public values that are safe to ship in the app):**

| Name                            | Purpose                                                 |
| ------------------------------- | ------------------------------------------------------- |
| `CLIENT`                        | Which `clients/<id>` identity to build (default `demo`) |
| `EXPO_PUBLIC_ENV`               | `local`, `staging` or `production`                      |
| `EXPO_PUBLIC_SUPABASE_URL`      | Supabase project URL                                    |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Supabase publishable (anon) key                         |
| `EXPO_PUBLIC_SENTRY_DSN`        | Kept for Sentry (not used yet)                          |

**Edge Function secrets** (`supabase secrets set`, never in the app):

| Name                                                                                      | Purpose                                                                      |
| ----------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` / `SUPABASE_SECRET_KEYS` | Set by Supabase for every function                                           |
| `APP_DOMAIN`                                                                              | The app's domain; login addresses are `{username}@{code}.login.{APP_DOMAIN}` |
| `APP_URL`                                                                                 | Base URL for password reset links                                            |
| `RESEND_API_KEY`, `EMAIL_FROM`                                                            | Sending email                                                                |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`                  | File storage                                                                 |
| `R2_UPLOAD_NO_OVERWRITE`                                                                  | Optional: refuse overwriting an existing file                                |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`                       | Plan payments                                                                |
| `RAZORPAY_ALLOW_LIVE`                                                                     | `true` only when going live (live keys are refused otherwise)                |
| `DISPATCH_SECRET`                                                                         | Shared secret the notification jobs send to `dispatch-notifications`         |

**Supabase Vault:** `dispatch_url` (the `dispatch-notifications` URL) and
`dispatch_secret` (the same value as `DISPATCH_SECRET`).

**Client config** (`clients/<id>/config.ts`, not secret): app name, slug,
scheme, bundle ids, `appDomain`, default accent colours, support contact,
store text and `easProjectId` for push.

## Tests and checks

```bash
npm run check          # typecheck (app and functions), lint, Prettier, Jest, web export
npm test               # Jest only
npm run format         # Prettier on everything
npx supabase test db   # pgTAP against the local stack
npm run db:test        # pgTAP files against the linked project, each rolled back
npm run code-map       # rebuild context/code-map/
```

At hand-over (2026-12-25): 106 Jest suites with 575 tests, the web export,
and 69 pgTAP files with 1,575 tests all passed. After the advisor
hardening and the Recently deleted change: 107 Jest suites with 578 tests
and 70 pgTAP files with 1,585 tests. With the closed-centre purge and the
teacher library (2026-12-26): 108 Jest suites with 581 tests and 72 pgTAP
files with 1,608 tests. With the delete status rule (2026-12-29): 109 Jest
suites with 584 tests and 73 pgTAP files with 1,614 tests. With price per
student (2026-12-30): 109 Jest suites with 589 tests and 74 pgTAP files with 1,630 tests. pgTAP
covers every role's row-level security, tenancy, billing, policies, staff
levels, closing and purging a centre, onboarding, import, chat, parents,
chapters and restore
(`supabase/tests/database/`).

Browser visual check (2026-12-25): every screen of every role was opened
in headless Chromium at phone and desktop sizes, light and dark, against
the local stack; see `scripts/visual-check/README.md` to run it again and
`context/specs/M7-visual-check.md` for what it found. Native builds still
need a device check.

## Database migrations

- `supabase/migrations/` is the only way the schema changes. Migrations
  are additive; a function changed in place is rewritten from its live
  body and fails if the expected text is missing.
- Ranges: `20261209…` to `20261215…` the ported single-client app;
  `20261224000100` to `000400` tenancy and sign up; `2026122412…` billing
  and console; `2026122413…` policies and staff levels; `2026122414…`
  onboarding and import; `2026122415…` chat; `2026122416…` parent role;
  `2026122517…` tenancy guard, chapters and restore, advisor fixes and
  hardening (`pg_net` in `extensions`); `20261225190100` platform staff
  requests; `20261226000100` closed-centre purge and teacher library;
  `20261229000100` deletes answer 403 for a missing item;
  `20261229000200` two nothing-to-do answers keep their own wording;
  `20261230000100` price per student.
- A new tenant table: create it, then
  `select internal.tenant_table('public.x');`. New definer functions: end
  the migration with `select public.adopt_definer_functions();`.
- Apply locally with `npx supabase db reset`, then
  `npm run db:types:local`.
- **Hosted project:** every migration was applied through the Supabase
  connector, several files grouped into one entry, so the hosted history
  has different version numbers from the files. Before using
  `npm run db:push`, repair the history with `supabase migration repair`
  from a machine that can reach the database, or keep applying through
  the connector. Details: "Hosted database" in
  [`saas-plan.md`](context/saas-plan.md).

## Deployment

| Part                 | How                                                                                                                                                                 |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Database             | One shared Supabase project (Mumbai); apply migrations as above                                                                                                     |
| Edge Functions       | `npm run functions:deploy` deploys all 25 with `--no-verify-jwt` (each function checks the caller itself); then set the secrets above                               |
| Razorpay webhook     | Add the `razorpay-webhook` URL in the Razorpay dashboard for `subscription.*` and `payment.failed`                                                                  |
| Web app and website  | `npm run export:web` makes `dist/`; host it on Cloudflare Pages (planned) with the main domain and a wildcard for `{code}.{domain}`                                 |
| Store apps           | One shared store app for every centre (logo and colours applied at runtime); build and submit with EAS once `eas.json`, the EAS project id and store accounts exist |
| Over-the-air updates | EAS Update for JavaScript-only changes; native changes need a store build                                                                                           |

There is no CI workflow in this repo yet, so run `npm run check` and the
pgTAP tests before every merge.

## Demo centre

A demo coaching institute on the hosted project for trying every role:
**Demo Tuition (demo data)**, centre code `demo`, on the Enterprise plan.
It has 3 branches (Pune Central, Kothrud, Aundh), 6 batches for classes 8
to 10, 1 Centre head, 3 office staff, 5 teachers, 37 students and a parent,
a weekly timetable from 15 June 2026 with no clashes, attendance for every
past lecture, fee plans with payments and receipts (some overdue, a few
discounts and late fees), 3 exams with marks, quizzes, assignments, notes,
doubts, enquiries, leave, teacher pay, announcements and chat.

| Role        | Sign in as (centre `demo`) | Who                                   |
| ----------- | -------------------------- | ------------------------------------- |
| Centre head | `demo.owner26`             | Vikram Joshi                          |
| Office      | `priya.kulkarni26`         | Priya Kulkarni, Pune Central          |
| Teacher     | `rahul.deshmukh26`         | Rahul Deshmukh, Maths                 |
| Student     | `PUNE26001`                | Aarav Shah, 9 State Evening           |
| Parent      | `meera.shah26`             | Meera Shah, mother of Diya and Ishaan |

Pick the centre `demo` on the sign-in page, then the username. The five
logins share one password that you choose; nobody else knows it, and no
other demo person can sign in:

1. Supabase dashboard > Authentication > Users > Add user > Create new
   user: email `demo.password@demo.login.tuition.test`, your password,
   Auto Confirm on.
2. Run `supabase/demo-centre-logins.sql` (SQL editor, or ask Claude). It
   copies that password to the five logins and deletes the helper user.

- **Load:** `node scripts/demo-centre/build.mjs` builds
  `supabase/demo-centre.sql` from the local seeds (`seed.sql`,
  `seed-demo.sql`, the parent in `scripts/visual-check/seed-visual.sql`)
  plus `scripts/demo-centre/chat.sql` and `tidy.sql`; run it once on a
  project with no `demo` centre. Loading also runs the late-fee and
  monthly-dashboard jobs (`apply_late_fines`, `snapshot_month`) once for
  every centre, as their nightly runs would.
- **Remove:** run `supabase/demo-centre-remove.sql`. It closes and purges
  the centre (every row, its sign-ins and the centre itself) and touches no
  other centre, the platform staff or your owner login.

## Before going live

1. Look at every screen at 360, 768 and 1280 px, in light and dark, and
   on a real phone. No build session could open a browser, so nothing has
   been checked by eye yet.
2. Razorpay: test keys and webhook secret, each plan's monthly and yearly
   plan id in Console > Plans (make each Razorpay plan's amount the price
   per student, since the subscription quantity is the student count), the webhook deployed; then live keys and
   `RAZORPAY_ALLOW_LIVE=true`.
3. Real prices per student, monthly and yearly, in Console > Plans, and
   the yearly saving shown on the website.
4. Company details for invoices in `platform_settings` (name, address,
   GSTIN, SAC code, state).
5. Brand name, website copy and contact details (`site.*` in
   `locales/en.json`), the domain, `APP_DOMAIN`, `APP_URL` and the client
   config (`appDomain`, name, bundle ids, icons).
6. Cloudflare R2 bucket and keys (files, receipts, invoices, exports,
   import template).
7. Resend key and sending domain (`RESEND_API_KEY`, `EMAIL_FROM`), and a
   custom SMTP sender for Supabase Auth emails.
8. An SMS provider, if sign up and login details should go by text (sign
   up uses an email code until then).
9. EAS project and `easProjectId`, Apple and Google developer accounts,
   FCM and APNs push keys; web hosting and DNS.
10. Supabase on a paid plan with backups; Vault `dispatch_url` and
    `dispatch_secret`, and `DISPATCH_SECRET` on the function.
11. Your own platform owner login: the live project has no logins yet.
    Add a user in Supabase Auth with your email, then one row in
    `public.platform_staff` (`user_id`, `role = 'owner'`, your name,
    `is_active = true`). After that you add the rest of the team in
    Console > Team.
12. Supabase Auth password setting (Authentication > Providers > Email:
    minimum length and password requirements) must match the rules the
    change and reset password screens show (`PASSWORD_RULES` in
    `src/features/auth/changePasswordSchema.ts`) and
    `supabase/config.jsonc`: today 8 characters with a small letter, a
    capital letter, a digit and a symbol. If you loosen or tighten one,
    change the others, or people will be refused a password the screen
    accepts. Temporary passwords from `create-account`, `reset-password`
    and student import already meet the strictest setting.

## Known gaps

- **PDFs** print names in Indian scripts in Latin letters (pdf-lib's standard fonts can't draw or shape them).
- **Unsent chat messages** are kept only while that chat stays open.
- **Paused centres:** the 60-day rule is not acted on by itself; the
  company closes a long-paused centre from the console, and the 30-day
  deletion then runs.
- **Support sign-in** is a read-only summary; signing in as the centre
  owner is not built.
- **Sign ups that stop after the email code** leave a login with no
  centre (the same email can carry on later); no clean-up yet.
- **Office staff are limited to one branch** by an existing trigger.
- **Web uploads need a CORS rule on the R2 bucket** (PUT and GET from the
  app's web addresses); without it the web app says the file couldn't be
  saved. The apps are not affected.
- **Support sign-in** lists every open centre in its picker (the list has
  no grant); a centre without a live grant says so when picked.
- **Talk to us** in the apps opens `https://{app domain}/contact`, so it
  needs the real domain in the client config.
- **Design details not built** (the canvas shows them, the app has no
  data or feature yet), from the M6 specs:
  - Office: Excel export, "Send by" channel and last reminder on fees;
    the short Record payment sheet; centre name and phone on receipts;
    timetable by teacher and by room; a per-teacher assignment list; a pay
    "From" date.
  - Centre head: mediums inside a board and "Results as" marks or grades
    per board; the all-branches dashboard variant.
  - Teacher: a Grading page; assignment reminders, closing, drafts and
    several batches; quiz time limits, opening time, per-question stats
    and score export; "Seen by" and hide on content; leave allowance and
    types.
  - Student: lecture counts on leave and leave for single lectures; a
    "Fix something wrong" data request; subjects on the profile; per-exam
    dates.
- **Plan gating of permission features** from the roles doc (custom
  presets on the top plan, audit log history by plan, temporary access
  for substitutes) is not built; plans gate the ten feature keys and the
  limits.
- **Web push** for browsers and **Sentry** are in the older docs but not
  built.
- **No CI workflow** and **no `eas.json`** in the repo yet.

## Where code and docs differ

The code is what runs. Differences found while writing this README:

| Topic                       | Docs say                                                                                        | Code does                                                                                           |
| --------------------------- | ----------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Accountant preset           | Reports: fees only; Setup: fee plans                                                            | Reports: View (all reports of the branch); Setup: None                                              |
| Academic coordinator preset | Reports: academics only; Setup: batches, rooms, holidays                                        | Reports: View; Setup: Full (fee plans included)                                                     |
| Parent login                | Roles doc: every family always gets one                                                         | Optional, made by the office from the student's profile                                             |
| Office staff branches       | One or more branches                                                                            | One branch (existing trigger)                                                                       |
| Teacher at several centres  | One phone number works across centres                                                           | One login per centre, switched with Choose centre                                                   |
| Backend per client          | Older parts of `architecture.md` and `CLAUDE.md`: one Supabase project and one build per client | One shared Supabase project and one store app; branding per centre at runtime (`saas-plan.md` wins) |
| Sign up                     | Canvas shows a mobile number                                                                    | Email one-time code until an SMS provider exists                                                    |
| CI and crash reports        | `architecture.md` describes GitHub Actions and Sentry                                           | Neither is in the repo                                                                              |

## Docs index

| File                                                                   | What it holds                                                                     |
| ---------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| [`context/saas-plan.md`](context/saas-plan.md)                         | SaaS plan, decisions, tenancy, units, local testing, hosted database (read first) |
| [`context/roles-and-permissions.md`](context/roles-and-permissions.md) | Roles, guardrails, policies, presets, plan split, research                        |
| [`context/project-overview.md`](context/project-overview.md)           | Product definition, goals, features and scope                                     |
| [`context/architecture.md`](context/architecture.md)                   | Stack, boundaries, data, auth, chat, parents, billing, policies, invariants       |
| [`context/ui-context.md`](context/ui-context.md)                       | Look and feel, tokens, components, navigation per role                            |
| [`context/code-standards.md`](context/code-standards.md)               | Coding rules                                                                      |
| [`context/ai-workflow-rules.md`](context/ai-workflow-rules.md)         | How work is scoped and delivered                                                  |
| [`context/agent-guide.md`](context/agent-guide.md)                     | Rules for parallel agents                                                         |
| [`context/progress-tracker.md`](context/progress-tracker.md)           | Hand-over status, decisions, history                                              |
| [`context/review-log.md`](context/review-log.md)                       | The reviewer's log up to the final sign-off                                       |
| [`context/specs/`](context/specs/)                                     | One spec per build unit (01-40, S02-S04, M1-M6)                                   |
| [`context/code-map/`](context/code-map/)                               | Files, screens and functions per feature                                          |
| [`design/`](design/)                                                   | Design canvas copies the screens are matched to                                   |
| [`THREAT-MODEL.md`](THREAT-MODEL.md)                                   | Threats and controls                                                              |
| [`CLAUDE.md`](CLAUDE.md), [`AGENTS.md`](AGENTS.md)                     | Instructions for coding agents                                                    |

Design sources: the SaaS design canvas
(https://claude.ai/artifact/4bPGfKZBPHcmhpJgX7f7fK), the parent screens
(https://claude.ai/artifact/GHdybhscx16oZ8RE5wixz9) and the roles doc
(https://claude.ai/artifact/RZkkLesL5LtooQVzXuwFHa).

## License

MIT. See [`LICENSE`](LICENSE).
