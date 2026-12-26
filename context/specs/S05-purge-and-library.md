# S05: closed-centre purge and teacher library (2026-12-26)

Two follow-ups from the hand-over list.

## Closed-centre purge

- **Rule:** a centre that is `closed` with `delete_after` in the past and
  no `purged_at` is purged by the daily job `purge-closed-centres`
  (21:30 UTC, `purge_due_centres()`), each centre in its own
  subtransaction so one failure leaves only that centre for the next day.
- **What goes:** every row with that `centre_id` in every public table,
  except the company's records: `centres` (marked `purged_at`),
  `invoices`, `centre_events`, `centre_notes`, `coupon_redemptions`, and
  `internal.billing_events`. Every sign-in of the centre's profiles is
  deleted from `auth.users`.
- **Order:** foreign keys are `on delete restrict` and triggers add rows
  (audit, notifications) while others go, so `purge_centre` empties the
  tables in passes and stops (rolling back) if a pass deletes nothing
  while rows remain, or after 50 passes.
- **Ledgers:** `ledger_append_only` and `receipt_file_only` allow a delete
  only when the backend runs a purge of that row's centre
  (`app.purge_centre` set by `purge_centre`); everyone else is refused as
  before.
- **Files:** before the rows go, every `files.object_key` and
  `branding.logo_key` is queued in `internal.purge_files`. The
  `purge-files` Edge Function (shared `x-dispatch-secret`) claims keys in
  batches (`claim_purge_files`), deletes them in R2 (204 or 404 count as
  done) and clears them (`finish_purge_files`); a key is tried 10 times.
  `kick_purge_files()` wakes it after the daily job and every hour while
  keys wait, at `dispatch_url` with the function name swapped.
- **Reach:** `purge_centre`, `purge_due_centres` and `kick_purge_files`
  run only as the backend (no JWT); `claim_purge_files` and
  `finish_purge_files` only as the service role. The first three are owned
  by postgres and listed in `internal.cross_centre_functions`.

## Teacher library

- **Rule:** when the centre policy `teacher_content_library` is `all`
  (the default), a teacher may read the notes and recordings of every
  batch in their branches (M5 rule; `content_list` already returned them).
- **Server:** `library_subjects()` lists the current year's batch
  subjects in the teacher's branches that they don't teach, with note and
  recording counts. Empty for other roles and when the policy is
  `own_subjects`.
- **Screen:** Classes (T-Classes, W-T-Classes) lists them under "Other
  batches in your branch" with a note, cards saying "read only". Opening
  one shows the class page with notes and recordings only, a read-only
  banner and no add or edit tools (no canvas board exists for this; it
  reuses T-Classes and T-Subject).

## Tests

- pgTAP 91 (19): library list, read without edit, own batches excluded,
  students and `own_subjects` empty; payments still undeletable outside a
  purge; open or not-yet-due centres refused; signed-in users refused;
  the daily job purges, no row left in any table, sign-ins gone, centre
  row kept and marked, files queued, another centre untouched, no second
  purge, purge-files claim and finish.
- Jest: teacher Classes library section and read-only class page;
  `purge.ts` secret and R2 status helpers.

## Decisions

- Invoices, events, company notes and coupon use are kept after the
  purge, as the company's billing and tax records.
- Paused centres are not closed by a timer; the company closes them from
  the console (the M2 60-day note stays a guideline).
