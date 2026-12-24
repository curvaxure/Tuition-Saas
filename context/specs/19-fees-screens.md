# Unit 19: Fees screens

## Goal

The fee screens on top of Unit 18: the fee step in admission, the Admin
Fees screen (Dues, Payments, Batch fees) with the payment form and fee
reminders, a fee card on the student's profile, and the student's
private "My fees" page under Me.

Split:

- **19a (backend):** `fee_reminders` table, `fee_reminder_preview`,
  `send_fee_reminders`, the `send-fee-reminder` function (a thin wrapper
  that runs the SQL as the caller); `student_fees` gains `reminders`.
  pgTAP `19_fee_reminders.test.sql`.
- **19b:** Admin Fees screen: Dues (filter overdue, pick students, send
  reminder with preview), Payments (date range, receipt PDF, cancel a
  payment), Batch fees (link to Setup); the payment form (`PaymentForm`).
- **19c:** student profile fee card (set up the plan, record a payment,
  add a discount or fine) and the fee step in admission.
- **19d:** student "My fees" under Me (installments, receipts, no due
  alert anywhere else).

## Decisions (taken 2026-12-11 as the recommended options while the owner was away; change any of them)

- **Reminder text:** "Installment 2 of ₹12,500 is pending. Please pay at
  the front desk." for one installment, "Fees of ₹30,000 are pending
  (installments 1 and 2). …" for more. The amount is the fee due now.
- **At most one reminder per student per day**, so a double tap or two
  Admins cannot send it twice. Students with nothing due are skipped
  (the preview leaves them out). At most 500 students at a time.
- Each reminder: inbox item and push for the student, email to the
  parent when there is an address (`channel` app or app_email), a row in
  `fee_reminders` (shown in the student's fee history) and the audit log.
- The student sees their reminders as notifications and on My fees;
  nothing on Home.

## 19b decisions (recommended options, 2026-12-11)

- **Batch fees are edited on the Fees screen** (Batch fees tab), not in
  Setup: no screen set them before, and they belong to the Fees switch.
  Editing is off for a past year. Plans made earlier keep their copy.
- **Record payment** asks for the student (search by name or admission
  number), or starts from a Dues row. A student without a plan gets
  "set it up on their profile first" (19c adds that).
- The form previews what the payment pays with the same order as SQL
  (`coverage.ts` mirrors `fee_installment_status`): last year's balance,
  installment 1, installment 2, then fines or paid ahead.
- "Cancel payment" (the spec's "Reverse") needs a reason and a second
  confirm. Without the Fees switch the screen is read-only.
- Dues lists only students with something due now; "Overdue" filters to
  those past a due date. Reminders: tick students → preview → send;
  already reminded today are shown and skipped.

## 19c decisions (recommended options, 2026-12-11)

- The profile shows a **Fees card** (Fees switch or SuperAdmin; hidden
  otherwise): no plan → set it up (discount, scholarship, reason, last
  year's balance); with a plan → totals, installments with status,
  Record payment (same `PaymentForm`), "Add discount or fine", and the
  history (payments with PDF, discounts and fines, reminders sent).
- Admission gains a **Fee step** (step 4 of 5) showing the batch's fee
  and an optional discount or scholarship with a reason. The plan is
  made right after the account; if that fails, the account stays and
  the message says to set the plan up from the profile. Without the
  Fees switch, or without a batch fee, the step only explains this.
- Staff see "Overdue" in amber; `InstallmentStatusLabel forStudent`
  shows "Due" instead (no warning colour for students).

## 19d decisions (recommended options, 2026-12-11)

- "My fees" is a row on the student's Me page (`/student/me/fees`), not a
  tab and not a Home banner: no due alert anywhere else.
- It shows the year's fee, paid so far, balance and the next amount with
  its date ("all paid" when nothing is left); installments with "Due" or
  "Paid" (never "Overdue"); receipts (payments only, View PDF; a
  cancelled one is marked and has no PDF); and reminders as "Messages
  from the office". Discounts and fines show only through the totals.
- No plan yet → a calm line saying the office will set it up.

## Findings

- 19a: 14 pgTAP tests passed in the first dry run.
- 19b: Android bug found and fixed: a `Checkbox` (its label is `flex-1`)
  inside a `flex-row flex-wrap` row gets zero width on Android, so the
  label wrapped letter by letter into a tall invisible column. Give it a
  `min-w-0 flex-1` parent and do not wrap that row. Web did not show it.
- 19b: a Fast Refresh after editing a module once crashed the payment
  form on Android ("undefined is not a function"); after a full reload
  it worked. Emulator bundle downloads were cut off repeatedly until the
  Expo server was restarted (dev environment only).
- 19b: Mail Test (PUNE26006) was soft-deleted earlier, so its plan is
  left out of Dues (correct). For the live check Diya Shah (PUNE26002)
  got a fee plan on staging (₹45,000, both installments overdue); no
  payment or reminder was sent for her (parent email is example.com).
- 19b checked on web (phone, tablet, desktop; light and dark; no
  sideways scroll) and Android: dues, reminder preview, payments with
  PDF and cancel, batch fees, payment form and preview.
- 19c: fixed an older layout bug on the student profile: on phones the
  Student and Parent columns kept `flex-1` (zero basis) while stacked,
  so on web they overlapped. `flex-1` now applies only side by side.
- 19c checked on web (phone, tablet, desktop; light and dark) and
  Android: Diya Shah's fee card. The admission Fee step is covered by
  the Jest flow test; it was not run live, so no staging student was
  created.
- 19d checked on web (phone, tablet, desktop; light and dark; no
  sideways scroll) as Diya Shah: installments read "Due", no "Overdue"
  anywhere. Not run on Android (the emulator is signed in as Admin); it
  uses the same components as the 19c card, which were checked there.
