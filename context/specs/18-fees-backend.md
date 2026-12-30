# Unit 18: Fees backend

## Goal

The money side of the app, without screens: each student's fee plan for
the year, discounts and fines, payments recorded at the front desk,
numbered receipts as A4 PDFs emailed to the parent, reversals, and the
dues list. Screens come in Unit 19.

Split:

- **18a (database):** `fee_plans`, `fee_installments`,
  `fee_adjustments`, `payments`, `receipt_counters`, `receipts`,
  `refunds`; RLS; functions `create_fee_plan`, `add_fee_adjustment`,
  `record_payment`, `reverse_payment`, `student_fees`, `fee_dues`,
  `payments_between`, `receipt_for_pdf`, `attach_receipt_file`,
  `format_inr`. Receipt PDFs are files of a new area `receipt`. pgTAP
  `18_fees.test.sql`.
- **18b (functions):** `record-payment` (records the payment as the
  caller, makes the receipt PDF with pdf-lib, stores it on R2, emails it
  to the parent with the PDF attached, adds an inbox item) and
  `reverse-payment`; `src/services/feesApi.ts`.

## Decisions (taken 2026-12-11 as the recommended options while the owner was away; change any of them)

- **Plan:** created for the student's current batch from its batch fee
  (two installments copied with their amounts and due dates), one plan
  per student per year. Discount and scholarship are entered at creation
  (and later as adjustments) with a reason; together they cannot exceed
  the year's fee. Opening due is a number on the plan (carry forward
  from last year is automated in Phase 2).
- **What a payment covers is computed, not stored.** All credits
  (discounts, scholarships, waivers, payments minus refunds) go to the
  opening due first, then installment 1, installment 2. So a discount
  lowers the first unpaid installment, and a reversal re-runs the sum.
  Installment status: paid, part paid, overdue (date passed, not fully
  covered), due (today), upcoming.
- **Due now** follows the requirements: installments due to date +
  opening due + fines − discounts − scholarships − waivers − payments +
  refunds. Negative means paid ahead. "Outstanding" is the balance for
  the whole year.
- **Payments:** amount up to the year's outstanding balance (no
  overpayment); mode cash, UPI, bank transfer or cheque; reference
  optional except the cheque number; date today or within the last 365
  days (back-dated entries for money taken when the app was down).
- **Reversal:** a negative payment row pointing at the original, with a
  reason; once per payment; a reversal cannot be reversed (record the
  payment again instead). The student gets an inbox item and an email
  ("Payment cancelled … Reason: …"), because the parent already had the
  receipt by email.
- **Receipts:** one per payment, number `CODE/2026-27/0001` from a
  counter row per branch and year locked in the same transaction (no
  gaps or duplicates, even when two desks record at once). A reversal
  gets no receipt number; the original receipt shows as reversed.
- **Append-only:** `fee_installments`, `fee_adjustments`, `payments`
  and `refunds` refuse UPDATE and DELETE even for the database owner
  (trigger, hint `ledger_append_only`); `receipts` only lets the PDF
  link be filled in. Everything is audited.
- **Access:** staff read and write with the Fees switch (SuperAdmin
  always), through the functions only. A student reads their own plan,
  installments, adjustments, payments, receipts and receipt PDFs.
  Admins without the Fees switch see no money rows.
- **Fines:** added by hand as adjustments (automatic late fines after a
  grace period are Phase 2); a waiver can cancel at most the fines.
- **Refunds:** the table exists and counts in the sums; refund screens
  and functions are Phase 2.
- **Dues list** (`fee_dues`): plans of academic years that ended less
  than 60 days ago or later, highest due first, with overdue days and
  last payment date. It is a function, not a view, so the Fees check is
  in one place.

## Findings

- 43 pgTAP tests; passed in the first dry run.
- 18b: `pdf-lib` 1.17.1 is imported in Deno as `npm:pdf-lib@1.17.1` and
  installed as a dev dependency only for Jest and TypeScript (mapped in
  `tsconfig.json`, `tsconfig.functions.json` and Jest's
  `moduleNameMapper`). The standard PDF fonts cover Latin-1 only, so the
  PDF prints "Rs." instead of "₹". PNG and JPEG logos are embedded; a
  WebP logo is left off the receipt.
- Indian-script names (2026-12-30): pdf-lib cannot shape Devanagari or
  the other Indian scripts, so names in them print in Latin letters only
  ("आरव शर्मा" → "Aarav Sharma", simplified, `_shared/pdfText.ts`) until a
  shaped Unicode font is added; Latin-1 text is kept as it is, other
  scripts still print "?". Long names and values wrap inside their column
  (shrinking to 7 pt, then "...") instead of running off the page.
- If R2 refuses the PDF, `record-payment` answers `pdf: false` with
  `pdf_error: 'storage_failed'`; the `pdf` retry then answers
  `storage_failed` (502) and the app says the file couldn't be saved.
- The receipt email is sent by the function itself with the PDF
  attached (Resend `attachments`), not through the notification outbox
  (whose emails are text only). The inbox item for the student is still
  added; it also emails only when the receipt email did not go.
- If the PDF fails (R2 down), the payment still stands; the answer says
  `pdf: false` and `record-payment` with `action: 'pdf'` makes it again.
- Function answers now carry the database hint, and the app turns it
  into the exact error (for example `fee_too_much`) through
  `codeForHint` in `src/lib/errors.ts`.
- Live check on staging (2026-12-11) as Priya (Fees): a plan for
  PUNE26006 (parent email `delivered@resend.dev`), ₹5,000 cash →
  `PUNE/2026-27/0001`, PDF made and emailed; ₹2,500 UPI →
  `PUNE/2026-27/0002`; an amount above the balance refused with
  `fee_too_much`; the ₹2,500 reversed; totals: paid ₹5,000, balance
  ₹40,000. The PDF (downloaded through `sign-file-url`) is one A4 page
  as designed. Both installments show overdue because the seed batch
  fee's due dates (15 Jun and 15 Nov 2026) have passed.
- Staging data left: PUNE26006's plan, the two payments and the
  reversal, two receipts and their PDFs, three emails to
  `delivered@resend.dev`.

