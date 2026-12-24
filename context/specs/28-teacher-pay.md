# Unit 28: Teacher pay

Phase 2. Client flag `teacherPay` (off by default; on for the demo
client). Requirements: "Teacher pay calculation from lectures and hours
actually taken (after cancellations and substitutions), with payout
records and a pay summary the teacher can see." Owner: per-hour pay
counts hours actually taken. Permission table: SuperAdmin all; Admin of
the branch with the Teacher pay switch; teacher sees their own summary.

## Scope

- **28a, backend** (`…_teacher_pay.sql`, pgTAP 27):
  - `pay_periods` (branch, month, open or closed), `pay_lines` (one per
    teacher per period: model and rate copied, lectures, minutes, not
    marked, base, adjustment with a note), `payouts` (amount, mode,
    reference, date, note, by; cancelled with a reason, never deleted).
  - Counting: lectures of the branch in the month (IST) whose teacher is
    the teacher now (a substitute gets the lecture), scheduled (not
    cancelled), already ended, not on a batch holiday.
    - per lecture: lectures × rate; per hour: minutes ÷ 60 × rate
      (rounded to the paisa); fixed monthly: the rate, in the teacher's
      first branch only (the branch they were added to first), so a
      teacher in two branches is not paid twice. Other branches show
      the lectures with ₹0.
    - Lectures with no attendance still count; the line shows how many
      are not marked so the Admin can check.
  - Functions (all need `can_act('teacher_pay', branch)` and the flag
    on): `open_pay_period(branch, month)` (this month or earlier;
    works the lines out), `refresh_pay_period`, `adjust_pay_line`
    (bonus or deduction with a note, open period only),
    `close_pay_period` (works out once more, then locks),
    `reopen_pay_period`, `record_payout` (closed period only, up to the
    balance, cheque needs a number, date today or in the last year;
    tells the teacher, in app and by email), `cancel_payout` (reason).
  - Reads: `pay_period_list(branch)`, `pay_period_lines(period)`,
    `pay_line_lectures(line)`, `pay_line_payouts(line)`, `my_pay()`.
  - `feature_on(name)` reads `app_settings.features`.
- **28b, screens**:
  - Admin: "Teacher pay" (menu item with the Teacher pay switch, flag
    on). Month list with totals, "Work out pay for a month"; a month
    opens its lines (teacher, lectures or hours, amount, paid,
    balance); a line opens its lectures, adjustment, payouts with
    "Record payout" and "Cancel payout"; "Recalculate", "Close month",
    "Reopen".
  - Teacher: "My pay" (menu, flag on): each month and branch with
    amount, paid and balance; "Not final yet" while the month is open;
    opens the lectures counted and the payouts.

## Decisions (recommended options, owner away)

- Fixed monthly pay is not pro-rated for a part month; the Admin uses an
  adjustment.
- Payouts only on closed months, so the amount paid always matches a
  locked calculation. Reopening a month keeps its payouts; if the new
  total is lower the balance shows as overpaid.

## Verify when done

- pgTAP: counting rules (cancelled, holiday, substitute, future,
  per hour, fixed monthly home branch), permission, flag, adjust,
  close/reopen, payouts and their limits, cancel, teacher reads own only.
- Jest: Admin pay screen, teacher My pay.
- `npm run check`, `npm run db:test`; live check on web.

## Findings (2026-12-13)

- pgTAP `27_teacher_pay.test.sql`: 32 tests, using the past year 2000-01
  for lectures that have ended. Test 23 (announcements) now hides posts
  already on the database, as demo data added an all-branches post.
- `navItemsFor` filters items by client feature flags (`feature` on a
  nav item); the screens also redirect when the flag is off. A change
  to `clients/<id>/config.ts` needs the dev server restarted.
- Demo: `seed-demo.sql` has a second part (runs once) that works out
  June to December in every branch, closes June to November and records
  payouts (November half paid for per-lecture and per-hour teachers).
  Notifications from it are removed in the same transaction.
- Live check (web): Admin months, November lines and a line's payouts
  and lectures; December recalculated; teacher My pay list and detail.
