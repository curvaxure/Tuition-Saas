# Unit 35: Year rollover and promotion

Phase 2. Depends on Unit 18 (fees) and Unit 29 (academic years). No flag:
every client needs a new year.

## Goal

Start the next academic year without retyping the set-up, and move every
student into the right batch of the new year in a few taps per batch.

## Decisions

- **Make the year:** the SuperAdmin adds the next year on Setup → Years
  (as before) and marks it current when ready. The old year then turns
  read-only for everyone but the SuperAdmin (existing `guard_past_year`).
- **Copy the set-up** (SuperAdmin, Years screen, "Copy set-up from a
  year"): from an earlier year into a later one, all branches or one.
  Copies batches (skipping a batch whose name already exists in the new
  year, so it can be run again), their active subjects and their batch
  fees with the due dates moved on by the years between. Teacher
  assignments and timetables are not copied (they change every year).
  Shows per branch: batches copied, skipped, subjects, fees. Hint
  `rollover_years`.
- **Promotion** (Admins with the Academics switch, and the SuperAdmin):
  Staff → Promotion lists the batches of the current year with active and
  already-moved counts. Choosing a batch picks the next year
  automatically.
- **Suggested batches:** the next class is the first class above this one
  (sort order, then the number in its name) with an active batch in the
  new year. Its batches are ranked by how closely they match the old batch
  (same board, then medium, then shift), then by name. To repeat, the
  batch of the same class with the same name is suggested first.
- **Wizard:** everyone ticked (promote to the suggested batch, which can
  be changed). An unticked student either leaves or repeats in a chosen
  batch. Unpaid balances are shown to Fees staff. A confirm step shows the
  counts, then a result card.
- **What a move does:** the old enrolment becomes completed (or left),
  ending today or at the old batch's end; the new enrolment starts today
  or at the new batch's start. When the caller has the Fees switch and
  the new batch has a fee, a fee plan for the new year is made with last
  year's unpaid balance as the opening due. Otherwise it is counted as
  "fee plans to make" for the Fees staff to do later.
- Error hints: `promotion` (bad moves list), `promotion_batch` (target
  batch not in the new year, another branch, or inactive),
  `rollover_years`.

## Verify when done

- pgTAP: copy is SuperAdmin-only, earlier-to-later only, idempotent,
  copies subjects and fees with moved dates; promotion rights per branch
  and role; suggestions (exact match first, fallback to another batch of
  the next class); promote, repeat and leave; fee plan with the opening
  due; bad target batch.
- Jest: moves from the wizard state, batch list, confirm and result.
- Real-data dry run on staging, rolled back.

## Findings (2026-12-13)

- Migrations `20261213000800_rollover.sql` and
  `20261213000900_promotion_next_class.sql`; pgTAP `34_rollover.test.sql`
  (23 checks); `db:test` passes for all 33 files.
- First version suggested a next batch only with the same board, medium
  and shift. On the demo data (Pune: 9 State Evening, 10 CBSE Morning) it
  found none, so promotion failed with `promotion_batch`. Fixed by the
  ranked lookup above (second migration).
- Staging dry run (one transaction, rolled back): made 2027-28, copied 2
  batches, 5 subjects and 2 fees per branch, then promoted 9 State Evening
  as Priya: 6 promoted to 10 CBSE Morning with 6 fee plans, 1 left, no
  email queued. Afterwards no 2027-28 row existed.
- 2027-28 was not made on staging and nobody was promoted for real.
- Open for the owner: when the new batch has no fee, last year's balance
  is not carried until Fees staff make the plan (the opening due defaults
  to 0 then).
- Live (read only): as Priya, Promotion says there is no year after
  2026-27 yet; as the SuperAdmin, Years shows only 2026-27, and the copy
  card stays hidden until a second year exists (as designed).
- Earlier live-check runs had left 18 headless Edge windows open (port
  9333), which made a run hang; they were closed.
