# Unit M2: Plans, billing and the platform owner console

SaaS module M2 (`context/saas-plan.md`), branch `feat/saas-billing-console`
off `feat/saas-build`. Owner request (2026-12-24): centre billing, plan
checkout with Razorpay on the web, plan states and the platform owner
console, pixel matched to the SaaS canvas pages "Plan and billing" and
"Platform owner console" (`design/canvas/Billing*.dc.html`,
`W-Billing*.dc.html`, `W-PlanStates`, `X-PlanStates`, `W-P-Dashboard`,
`W-P-Institutes`, `W-P-Institute`, `W-P-Plans`, `W-P-Revenue`,
`W-P-Coupons`, `W-P-Tickets`, `W-P-Support`). Roles doc:
`context/roles-and-permissions.md` (company roles, plan gating).

## Goal

A Centre head sees their plan, usage against limits and invoices, picks
or changes a plan and pays on the web with a Razorpay subscription, and
cancels or keeps the plan. Everyone in a centre meets the plan's states:
trial ending (Centre head only), a locked feature, a limit reached and a
paused account. The company team runs every centre from a console:
centres, plans and prices, revenue, coupons, tickets, support sign-in
with the centre's grant, and their own team.

Split:

- **M2a (backend):** migration `20261224120100_billing.sql`, pgTAP
  `60_billing`, `61_platform_console`.
- **M2b (payments):** Edge Functions `billing-checkout`,
  `razorpay-webhook`, `invoice-pdf`; shared `_shared/razorpay.ts`,
  `_shared/invoice.ts`.
- **M2c (centre screens):** `src/features/billing/` (Plan and billing,
  Change plan, Invoice, checkout result, plan state screens and the
  upgrade prompt components), routes `app/staff/billing/*`, `app/paused*`.
- **M2d (console):** `src/features/platform/`, route section
  `app/platform/*` with its own side nav.

## Decisions (taken 2026-12-24 as the recommended options; the owner gave full autonomy)

- **Plans** live in `plans` (one row each). Codes stay the ones
  `centres.plan` already allows: `starter` (shown as **Solo**), `growth`
  (**Institute**), `pro` (**Pro**), `enterprise` (**Enterprise**, custom
  price, "Talk to us"). The canvas's fourth plan "School" becomes
  Enterprise because buyers are tuition centres only (owner, Dec 2026).
  Prices are `null` until the owner sets them in the console; the app
  shows "[YOUR PRICE]" for a missing price, as the canvas does.
- **Price per student (2026-12-30, spec S06):** the prices below are now
  per student, and paid plans have no student cap. Where this spec says
  "Solo 50 students" or "Add 50 more students", S06 replaces it.
- **Limits** (suggested, owner can edit): Solo 50 students, 1 branch,
  2 staff logins, 5 GB; Institute 300, 3, 15, 50 GB; Pro 1,000,
  unlimited, unlimited, 200 GB; Enterprise unlimited (null). Students
  counted = active students who have not left. Staff logins = active
  Centre head + office staff + teachers. Storage = sum of file sizes.
- **Features per plan** (the ten rows of W-P-Plans, keys in
  `plans.features`): `attendance`, `fees`, `content` (notes, quizzes and
  doubts), `chat`, `exams` (exams and report cards), `teacherPayLeave`,
  `enquiries`, `customDomain`, `auditExport`, `prioritySupport`. Solo:
  the first four; Institute: the first seven; Pro and Enterprise: all.
  During the trial every feature is on and the Institute limits apply
  (students up to 300). `plan_feature_enabled(key)` answers for the
  caller's centre; the app hook is `usePlanFeature(key)`.
- **Billing period** monthly or yearly. Yearly saves "[X]%" (placeholder
  until prices exist).
- **GST:** prices are before GST; 18% is added. Supplier state comes from
  `platform_settings.company` (placeholder "Maharashtra"): same state →
  CGST 9% + SGST 9%, else IGST 18%. Invoice numbers `INV-YYYY-NNNN`, one
  sequence per calendar year across all centres. SAC code, company name,
  address and GSTIN are placeholders in `platform_settings` the owner
  fills in.
- **States** (`centres.status`): `trial`, `active`, `past_due` (a renewal
  failed; Razorpay retries), `cancelled` (stays usable until `cancel_at`),
  `paused` (new value), `closed`. `centre_state()` works the effective
  state out from the dates as well, so nothing waits on a job:
  paused when the trial ended, when `cancel_at` passed, when past due for
  more than 7 days, or when the company paused it. An hourly job
  (`billing_tick`) writes the status so the console lists are right.
- **Paused** centres: `my_gate()` answers `paused` for everyone in the
  centre, so every gated policy refuses data (staff, students, parents
  cannot use the app). The Centre head sees the paused page and can pick
  a plan; everyone else sees "{centre} is not available right now".
  Data is kept for 60 days after the pause (guess; canvas says [X]),
  then the company may close the centre.
- **Trial reminder:** only the Centre head, from 7 days before the end
  (canvas shows 3 days left).
- **Limit reached:** adding a student, branch or staff login over the
  plan's limit is refused by the database (`check_plan_limit` trigger
  on insert, hint `plan_limit`), and the app shows the canvas "limit
  reached" screen with "Move up to {next plan}" and "Mark old students
  as left". "Add 50 more students" (a paid add-on) is shown only when
  the owner sets an add-on price (null now), so it is hidden for now.
- **Locked feature:** a screen whose feature the plan lacks shows the
  "upgrade to unlock" page (canvas X-PlanStates "Locked feature"): the
  Centre head gets "Upgrade to {plan}", others "Ask the owner to
  upgrade". Wired on Exams (exams), Teacher pay and Teacher leave
  (teacherPayLeave), Enquiries (enquiries), Quizzes and Doubts
  (content); Chat is M4's and uses the same component.
- **Payments: Razorpay subscriptions, bought on the web only.** No
  in-app purchase: on iOS and Android the Change plan screen says to
  continue on the website and opens it. `billing-checkout` creates or
  changes the Razorpay subscription and answers its hosted payment page
  (`short_url`); the app opens it (no Razorpay script on our pages,
  code-standards "no third-party scripts"). The webhook records
  payments, invoices and state changes; the return screen waits for the
  webhook ("Payment received" / "Payment did not go through" / still
  waiting).
  - New plan or coming back from paused/trial: new subscription.
  - Upgrade: subscription updated now (Razorpay prorates).
  - Downgrade: updated at cycle end ("Switch at renewal", nothing today).
    Refused when the centre is over the smaller plan's limits.
  - Cancel: cancelled at cycle end (`cancel_at` = period end).
    "Keep my plan" before then: a new subscription starting at the
    period end (Razorpay cannot undo a scheduled cancel).
  - Coupons: checked by `coupon_quote()`; percent and fixed amount map to
    a Razorpay offer id set on the coupon (`razorpay_offer_id`); free
    months push the subscription start (`start_at`).
- **Keys:** `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`,
  `RAZORPAY_WEBHOOK_SECRET` (Edge Function secrets) and each plan's
  `razorpay_plan_monthly` / `razorpay_plan_yearly` (console). None exist
  yet: without keys `billing-checkout` answers `payments_not_set_up` and
  the screen says so. Test mode only: `rzp_live_` keys are refused (treated as not set up) unless `RAZORPAY_ALLOW_LIVE=true` is also set, which is the owner's call when going live.
- **Company roles** (`platform_staff.role`): owner (everything, team),
  support (centres read, tickets, support sign-in), sales (centres,
  extend trials, notes), billing (revenue, invoices, coupons, plan
  changes, failed payments). Only the owner edits plans, prices, feature
  switches and the team. Across centres the console shows counts and the
  owner's contact details only, never student or staff names
  (roles doc).
- **Support sign-in** needs the Centre head's grant
  (`support_access_grants`, 15 minutes to 24 hours; centre screen is
  M5's). Staff pick a reason and 15/30/60 minutes within the grant; the
  session is logged in `support_sessions` and the centre's audit log.
  In v1 "inside" is a read-only summary of the centre (counts, setup)
  shown in the console; impersonating the owner's login is not built
  (it needs an Auth token exchange; later unit). Payments, passwords and
  the plan cannot be changed from support mode.
- **Centre detail actions** (console): extend trial (+7 days), change
  plan (from today, no charge; the owner pays the difference at renewal
  or a coupon covers it), pause / resume, delete (closes now, data
  deleted after 30 days; can be undone until then), private notes.
- **Deletion due:** the hourly `billing_tick` logs a `delete_due` event
  once for every closed centre past `delete_after`, whoever closed it
  (the console, or M5's `close_centre`). The purge (rows, R2 files,
  sign-ins) is built in S05 (2026-12-26).
- **Support data layer** (grants, sessions, tickets) is owned here; M5
  builds the centre screens on `grant_support_access`,
  `revoke_support_access`, `support_access_status`, `raise_ticket` and
  `reply_my_ticket`, whose names stay stable.
- **Tickets:** centres raise them from Help (M5 adds the centre form; the
  `raise_ticket` function is here); statuses Open, Waiting on them,
  Solved; priority Normal or High; replies by email and in the app.
- Errors hints: `plan_limit`, `plan_feature`, `payments_not_set_up`,
  `coupon_invalid`, `over_limit_for_plan`, `support_no_grant`.

## Verify when done

- [x] pgTAP 60_billing, 61_platform_console and 62_billing_backend pass with every other test (60 files, 1,323 tests, 2026-12-24).
- [ ] Centre head: Plan and billing at 360, 768 and 1280 px, light and
      dark: plan, usage, payment, GST edit, invoices, cancel and keep.
- [ ] Change plan: monthly/yearly, plan cards, too small warning,
      upgrade, downgrade at renewal, Enterprise "Talk to us", stub
      message without keys.
- [ ] Invoice page with CGST/SGST or IGST; PDF downloads.
- [ ] Trial banner (owner only), locked feature page, limit reached page,
      paused page (owner) and "not available" page (others).
- [ ] Console: sign in as platform staff opens /platform; every page at
      1280 px and usable at 360 px; role limits respected.
- [x] `npm run check` passes (81 suites, 447 tests, web export); new
      strings in `locales/en.json`; code map regenerated; progress
      tracker updated.

## Findings

- Migrations (in this branch only, never applied to the hosted project):
  `20261224120100_billing`, `20261224120200_platform_console`,
  `20261224120300_billing_backend`. Tests `60`-`62` (range 60-64).
- `public.my_gate()` is replaced so `paused` comes first; a merge with
  another module that also replaces it must keep that line.
- Demo centre in `seed.sql` moves from `growth` to `enterprise` so its
  four branches stay inside the plan limit (03_rls_core relies on them).
- Plan limit triggers are AFTER triggers (`zzz_plan_limit*`) so RLS
  refuses first and a centre never sees another centre's count; backend
  calls (no JWT, service role) skip them.
- FKs from tenant tables to `plans` / `coupons` are added after
  `internal.tenant_table()`, which reads single-column FKs at call time.
- Support sessions write the audit row from a postgres-owned trigger
  (`internal.audit_support_session`), because `app_definer` cannot insert
  into `audit_log` for another centre.
- The support data layer (grants, sessions, tickets) is owned here; M5's
  duplicate tables were dropped in favour of these functions.
- Razorpay: `rzp_live_` keys are refused unless `RAZORPAY_ALLOW_LIVE=true`.
- Deletion: `billing_tick` logs `delete_due`; the purge job (rows, R2
  files, auth users) is built in S05 (2026-12-26).
- Shared UI added: `Dialog`, `Tile`, `Row` (with `iconTone`),
  `Switch labelHidden`, Button variant `destructive` (with the shared
  `ink`, `inkOutline`, size `sm`, tones `onInk` / `onInkMuted`, colours
  `bg-ink`, `text-on-ink`, `text-on-ink-muted`, type `label` and
  `body-tight`, copied from the website branch), and M2 tokens with
  canvas comments in `tailwind.config.js`: `bg-warning`,
  `border-accent-soft` / `error-soft` / `subtle`, type `page-title`
  24/30 and `card-title` 18/24, tracking `page`, widths `console-*`,
  `plan-list`, `search`, `switch-row`, max widths `dialog`, `notice`,
  `state-page`, `invoice`, height `chart`, `min-h-11`, `basis-pair`,
  `flex-2`. Off-scale canvas gaps 18 became 20 and radius 10 became 12.
- Team page has no canvas board; it reuses the Coupons layout.
- Not checked by hand yet: the screens at 360 / 768 / 1280 px in light
  and dark mode (the boxes above stay open for the design pass).

### What the owner must add before real checkout

- Edge Function secrets `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`,
  `RAZORPAY_WEBHOOK_SECRET` (test keys first).
- Each plan's Razorpay plan ids (monthly, yearly) in Console > Plans.
- Real prices in Console > Plans (placeholders until then).
- R2 bucket secrets for invoice PDFs (same as the files unit).
- Deploy `razorpay-webhook` with `--no-verify-jwt` and add its URL in the
  Razorpay dashboard (events: subscription.*, payment.failed).
- `RAZORPAY_ALLOW_LIVE=true` only when going live.
