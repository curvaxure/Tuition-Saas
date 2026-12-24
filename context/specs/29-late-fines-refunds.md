# Unit 29: Late fines and refunds

Phase 2. Requirements: "Late fines are added as adjustments after a grace
period set per branch; Admin can waive with a reason. … Refunds are
their own entries with a reason." Due = … + fines − waivers − payments +
refunds (Unit 18 already counts refunds). Permission: Admin of the
branch with the Fees switch; SuperAdmin all; student sees their own.

## Scope

- **29a, backend** (`…_late_fines_refunds.sql`, pgTAP 28):
  - `fee_fine_settings` per branch: on or off (off by default), grace
    days (0–90, default 7), amount (default ₹100). `fine_settings`,
    `save_fine_settings`.
  - `apply_late_fines()` every night at 01:00 IST (pg_cron): one fine per
    installment that is overdue by more than the grace days, current
    years, active students. The fine is an adjustment tied to the
    installment (`installment_id`, unique), so it is never added twice,
    even after a waiver. The student is told in the app (no email).
  - `waive_fine(fine, reason)`: a waiver tied to the fine
    (`waives_id`, unique) for its amount.
  - `record_refund(plan, amount, mode, reason, reference, date)`: up to
    what was paid less earlier refunds; cheque needs a number; date
    today or within a year; the student is told in the app.
    `refunds_between(branch, from, to)`.
  - `student_fees` gains `refunds`, and for adjustments `late_fee`,
    `waived`, `waives_id`, `created_by`.
- **29b, screens**:
  - Fees → new "Late fees" tab: the branch rule (switch, grace days,
    amount) with Save.
  - Student fee card: fines show "Late fee" and a "Waive" action (reason);
    waived fines are marked; "Refund" opens the refund form; refunds in
    the history.
  - Payments tab: refunds of the range below the payments.
  - Student My fees: refunds listed.

## Decisions (recommended options, owner away)

- One fine per installment (not a daily or weekly charge).
- Fines and refunds notify in the app only; the fee reminder emails
  already carry the amount due.
- A refund has no receipt number; it shows on the fee card and in the
  Payments tab.

## Verify when done

- pgTAP: settings rights and limits, nightly fine once, notification,
  waive (reason, once, not re-added), refund limits and rights, totals,
  student sees refunds.
- Jest: Late fees tab, waive and refund on the fee card.
- `npm run check`, `npm run db:test`; live check on web.

## Findings (2026-12-13)

- 29a: migration `20261213000200_late_fines_refunds.sql`, pgTAP 28
  (27 tests) pass; `db:test` all files pass. The refunds table already
  existed from Unit 18; this unit adds `record_refund`, `refunds_between`
  and the refunds list in `student_fees`.
- 29b: Fees → Late fees tab (`LateFeesTab.tsx`, switch, grace days 0-90,
  amount ₹1 to ₹1,00,000, plain-language summary; Save only when changed).
  Fee card: late fees labelled "Late fee", Waive with a reason (button off
  until 3 characters), waived fines marked; Refund (shown only when
  something is paid) with "up to" amount, mode, reference, date, reason;
  refunds in the history. Payments tab lists the range's refunds below
  the payments (same search and mode filter). My fees lists refunds.
- Errors: `refund_too_much` (own message), `fine_grace` → validation,
  `fine_waived` → conflict.
- A waiver counts under "Discounts and scholarships" in the card summary
  while the fine stays under Fines, so the two cancel out in the totals.
- Demo: `seed-demo.sql` part 3 (runs once): Pune ₹100 after 7 days,
  Kothrud ₹200 after 5, Aundh off; nightly job run once (20 late fees),
  one waived (Rohan Mehta), one refund (Varad Ranade, ₹2,500). The real
  nightly job now adds late fees on staging too (in-app notices only).
- Checks: Jest 63 suites / 332 tests; `npm run check` passes. Live web
  (read only): rule form, waived fine and Waive button on the card,
  Payments refunds list, refund on the card. No changes made on staging
  from the screens.
