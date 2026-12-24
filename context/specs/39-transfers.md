# 39 Branch transfers

Owner request (2026-12-15): build transfers (requirements doc: SuperAdmin
"Branch transfer (student or teacher)", table `branch_transfers`).

## Rules

- **Who:** only the SuperAdmin transfers. Admins with the Accounts switch
  in either branch can read the transfer rows; teachers and students
  cannot.
- **Teachers** move by changing their branches on the Teachers page (no
  separate transfer).
- **What a student transfer does** (`transfer_student(student, batch,
  on, reason)`, one transaction):
  - The new batch must be in another branch and the same academic year.
    The date is from the day the student joined their batch up to today.
  - The active enrolment closes as `transferred` (ends the day before,
    or the same day if they joined that day); the student's branch
    changes; an enrolment opens in the new batch from that date. The
    admission number stays.
  - **Fees** (same idea as promotion's carried debt, audit F05): the
    year's unpaid amount moves to a new plan at the new branch. The old
    plan gets a `carried_forward` entry and keeps its payments and
    receipts. On the new plan, what is due now becomes the opening due
    (no late fee on it); installments not yet due keep their amounts and
    dates. A fully paid year moves nothing; credit stays on the old plan
    (refund there). No plan this year: none is made.
  - Leave requests still waiting for dates from the transfer on are
    withdrawn. The student gets a notification.
- A year may now have one fee plan per branch (`fee_plans` unique on
  student, year, branch). Promotion reads the plan of the student's
  current branch.

## Screen

- `/staff/super/transfers` (SuperAdmin menu, no branch or year picker):
  list of transfers (student, from → to, date, fee moved, reason) and
  "Transfer a student": from branch → search student → to branch → new
  batch (active batches of the same year) → date → reason. Before
  saving it says how much fee will move and how much is due now
  (`transfer_preview`).

## Tests

- pgTAP `55_branch_transfers` (17): permissions, same-branch and date
  checks, enrolments, fee split, leave withdrawal, notification, who
  reads the rows.
- Jest `transfers.test.tsx`: list, full transfer flow.
