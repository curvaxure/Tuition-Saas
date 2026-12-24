# Threat model: Tuition App

<!-- threat-model-format: 1 -->

DRAFT (2026-12-13): written by an agent from the code and the context
files for the owners to correct. Statements marked (assumed) are not in
the repository.

## System

One Expo (React Native) app for web, Android and iOS, used by one tuition
business with 4 to 10 branches. Backend: Supabase (Postgres with RLS and
SECURITY DEFINER functions, Auth, Edge Functions on Deno); files on a
private Cloudflare R2 bucket reached only through signed links made by
Edge Functions. One Supabase project per client (single tenant per
business; branches are the isolation unit inside it). White-label builds
from `clients/<id>/config.ts`. Tests, `scripts/`, `supabase/seed*.sql`
and `context/` do not ship.

## Principals

- P1 Anonymous internet user: can reach the web app, the sign-in and
  "Forgot password" screens, the public Supabase anon key and the Edge
  Function URLs. Controls: any request body, usernames. Trusted for:
  nothing.
- P2 Student (and the parent who uses the student's account): signed in,
  one branch, enrolled in batches. Controls: their own submissions,
  doubts, quiz answers, profile fields, consent, uploads. Trusted for:
  their own data and their batches' published content.
- P3 Teacher: signed in, assigned to batches and subjects in one or more
  branches. Controls: attendance, content, assignments, quizzes, marks,
  leave, doubt answers for assigned batches. Trusted for: their
  assignments only; never fees, pay of others, accounts, reports.
- P4 Admin: signed in, one branch, with permission switches (fees,
  teacher_pay, accounts, academics, enquiries, reports, announcements).
  Trusted for: their branch, within the switches that are on.
- P5 SuperAdmin (owner): every branch and every switch.
- P6 Operator: deploys the project, holds the service-role key, R2 keys,
  Resend key and cron secret. Trusted for everything.

## Assets

- A1 Student personal data (minors): names, parent phone and email,
  addresses, attendance, marks, consent records (India DPDP Act).
- A2 Money records: fee plans, payments, receipts, refunds, teacher pay.
- A3 Accounts: passwords, password-reset links, sessions, usernames.
- A4 Files on R2: notes, submissions, receipts, report cards, exports.
- A5 Integrity of academic records: attendance, marks, published results.
- A6 Service secrets (service-role key, R2 keys, Resend key, cron secret).

## Wanted

- W1 A principal reads or changes data of another branch, or an Admin acts
  outside their switches. Where: S2, S3, S4. Why: branches are the
  isolation boundary.
- W2 A student reads another student's data, files, marks before
  publication, or another batch's content. Where: S2, S4.
- W3 A teacher reads or writes outside their assigned batches and
  subjects, or reads money data. Where: S2, S4.
- W4 Account takeover: reset, rename, create or deactivate an account
  without the right, or reuse a reset link or temporary password. Where:
  S1, S3.
- W5 Payments or receipts changed, deleted or forged; a reversal or
  refund beyond what was paid. Where: S2, S3.
- W6 A signed R2 link to a file the caller may not see, or a key that
  escapes its branch/area prefix. Where: S3, S4.
- W7 A service secret, or the service-role client, reachable by a caller's
  input. Where: S3.
- W8 Writes to a past academic year by anyone but the SuperAdmin. Where:
  S2. (assumed priority)

## Not wanted

(none stated by the owners yet)

## Validation

- V1 A finding names the principal (P1-P5), the request (RPC, table query
  through PostgREST, or Edge Function call) with its arguments, and the
  policy or function path that lets it through.
- V2 Database rules are tested with pgTAP files under
  `supabase/tests/database/` (`npm run db:test`); a finding about RLS or a
  function names the role and claims of the request.
- V3 A rule that only the app UI enforces is not a control: the database
  or Edge Function must enforce it, since P1-P4 can call the API directly
  with the anon key and their own JWT.

## Surfaces

### S1 Sign-in, password reset and account gates

- paths: `src/features/auth/**`, `supabase/functions/request-reset/**`, `supabase/functions/_shared/reset.ts`, `supabase/functions/_shared/email.ts`
- reached by: P1, P2, P3, P4
- input: usernames, passwords, reset tokens in links, request bodies
- invariants:
  - I1 "Forgot password" answers the same for every username and sends at
    most 3 emails per username an hour. Enforced:
    `supabase/functions/request-reset/index.ts`.
  - I2 A user with must_change_password or without consent cannot use the
    app's data functions. Enforced: `public.my_gate_ok` (migrations).
- sinks: Supabase Auth admin API (service role), email sending

### S2 Database API (RLS policies and SQL functions)

- paths: `supabase/migrations/**`
- reached by: P1 (anon key), P2, P3, P4, P5
- input: every PostgREST table query and RPC argument
- invariants:
  - I3 Every table has RLS on, and every policy scopes rows by branch and
    role. Enforced: policies with `public.my_branches`, `public.my_role`,
    `public.can_act`.
  - I4 An Admin action checks the switch for the row's branch. Enforced:
    `public.can_act(permission, branch)`.
  - I5 Teachers act only on assigned batch and subject. Enforced:
    `public.can_mark_attendance`, `public.can_edit_content`,
    `public.can_see_exam`.
  - I6 Writes to a past year are refused except for the SuperAdmin.
    Enforced: `public.guard_past_year` triggers.
  - I7 Money rows are written only by functions; payments are never
    updated or deleted, only reversed. Enforced: `record_payment`,
    `reverse_payment` in `20261211000800_fees.sql`.
  - I8 Every SECURITY DEFINER function sets `search_path = ''` and checks
    the caller before acting; internal helpers are revoked from
    `authenticated`.
- sinks: rows of every table; `public.notify` (emails to users)

### S3 Edge Functions

- paths: `supabase/functions/**`
- reached by: P1, P2, P3, P4, P5; P6 via pg_cron
- input: JSON bodies, the Authorization header
- invariants:
  - I9 Every function except request-reset and dispatch-notifications
    verifies the caller with Supabase Auth and decides rights through SQL
    called as the caller. Enforced: `supabase/functions/_shared/clients.ts`
    `clientsFor`.
  - I10 The service-role client is used only after the caller's right is
    checked, and only with ids that check returned. Enforced: each
    function's `index.ts`.
  - I11 dispatch-notifications runs only with the cron secret header.
    Enforced: `supabase/functions/dispatch-notifications/index.ts`.
  - I12 Inputs are parsed with zod schemas before use. Enforced:
    `supabase/functions/_shared/*.ts`.
- sinks: Supabase Auth admin (create user, set password, rename), R2
  signed PUT/GET/DELETE, Resend email, Expo push

### S4 Files (R2)

- paths: `supabase/functions/sign-file-url/**`, `supabase/functions/_shared/files.ts`, `supabase/functions/_shared/r2.ts`, `src/services/fileService.ts`
- reached by: P2, P3, P4, P5
- input: file ids, upload declarations (mime, size, name, area)
- invariants:
  - I13 A download link is signed only for a file row the caller can
    select. Enforced: `files_select` policy and `public.can_view_file`.
  - I14 An upload is begun only where the caller may upload; the object
    key is made by the server, never from the file name. Enforced:
    `public.can_upload_file`, `begin_upload`.
  - I15 A confirmed upload matches the declared type and size. Enforced:
    `sign-file-url` `confirm` (`uploadMatches`, `startsLike`).
- sinks: R2 objects

### S5 App client

- paths: `src/**`, `app/**`, `clients/**`, `app.config.ts`
- reached by: P2, P3, P4, P5
- input: data shown from the API, deep links, push payloads
- invariants:
  - I16 No secret key in the app bundle: only `EXPO_PUBLIC_` Supabase URL
    and anon key. Enforced: `src/services/supabaseClient.ts`.
- sinks: rendered text, opened links

## Global invariants

- G1 Branch isolation: no principal below P5 reads or writes another
  branch's rows or files.
- G2 Secrets (service role, R2, Resend, cron) live only in Edge Function
  secrets, never in app code or `EXPO_PUBLIC_` variables.
- G3 The web app is served over HTTPS and Supabase Auth issues the JWTs
  (assumed).
