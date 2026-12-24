# Unit 07: Organisation setup schema

## Goal

The tables every later unit builds on: boards, mediums, rooms, classes,
subjects, batches (with their subjects, holiday calendar and fee) and
per-branch branding, with RLS, audit triggers and tests. Screens come in
Unit 08.

## Design

- **Shared by every branch, SuperAdmin writes, everyone reads:**
  `boards` (CBSE, State Board…) and `mediums` (English, Semi-English…).
  Names are unique ignoring case and surrounding spaces.
- **Per branch, Admin with the Academics switch writes, staff of the
  branch read** (Admins and Teachers):
  - `rooms`: name, capacity (1-1000 seats; the timetable warns when a
    batch is bigger, Unit 11).
  - `classes`: name ("Class 10"), `sort_order` for lists.
  - `subjects`: name.
  - Classes and subjects are rows per branch, but can be shared
    (owner, 2026-12-10): the setup screens (Unit 08) apply an add or
    change to the branches or batches the person picks.
- **Per branch and academic year** (Admins of the branch read):
  - `batches`: class + board + medium + shift (`morning` / `evening`) +
    name, unique per branch and year. Two batches may share class,
    board, medium and shift ("10 CBSE Morning A" and "… B"). The class
    must belong to the same branch; a batch never changes year
    (promotion makes a new batch).
  - `batch_subjects` (added; not in the doc's table list): which
    subjects a batch studies. Teacher assignments, timetable and the
    student's subject list (Units 10-11, 15) need it. Subject must be
    of the same branch.
  - `batch_holidays`: date + reason, one per batch per date, inside the
    batch's academic year. Academics switch adds, edits, removes.
    Changed at the start of Unit 08 (migration `…0200_holiday_ranges`):
    a holiday is now a range (from, to, reason), and ranges of one
    batch may not overlap.
  - `batch_fees`: two installments, each an amount in paise and a due
    date; second due after the first; `total_paise` is computed. Fees
    switch writes (any Admin of the branch reads, because admission
    shows the fee). A student's fee plan copies these at admission
    (Unit 13), so later changes do not touch existing plans.
  - Rows hanging off a batch copy its `branch_id` and
    `academic_year_id` in a trigger (`set_batch_scope`), so RLS and
    indexes use them and the app cannot send a mismatched pair.
- **`branding`**, one row per branch: logo R2 key (upload in Unit 09)
  and receipt footer. SuperAdmin writes; staff of the branch read. The
  name, address and phone stay on `branches`.
- **Students and teachers** see batches, holidays and fees only once
  enrolments and teacher assignments exist (Units 10-11); until then
  those tables are Admin and SuperAdmin only. Students see boards and
  mediums only.
- **Past years are read-only** (ui-context: "Past year: read only"):
  `guard_past_year()` refuses inserts, updates and deletes on
  year-scoped setup rows whose year has ended, except for the SuperAdmin
  and server-side work (no signed-in user). Error hint `past_year`.
- **Nothing is deleted** except holidays and a batch's subject links;
  everything else has `is_active`, so old records keep their names. A
  row's branch never changes (`keep_branch()`).
- **New helpers** for later units: `can_act(permission, branch)`
  (SuperAdmin, or an Admin of that branch with the switch on) and
  `is_staff_of(branch)`.

## Implementation

- Migration `20261210000100_org_setup.sql`: helpers, 10 tables,
  triggers (BEFORE triggers named `_10_` scope / keep branch, `_20_`
  checks, `_30_` past year, so they run in that order), audit triggers,
  RLS policies, grants.
- Tests: `06_org_setup.test.sql` (52 tests).
- Seed: 2 boards, 2 mediums, 3 rooms, 3 classes, 4 subjects, 3 batches
  with subjects, holidays and fees, branding for both branches.
- Types regenerated (`src/types/database.types.ts`). No app code yet.

## Dependencies

Unit 03 (and the gated `my_role()` from Unit 05).

## Verify when done

- [x] Dry run: migration + tests in one rolled-back transaction before
      applying (52/52).
- [x] Migration applied to staging (owner approved, 2026-12-10); sample
      setup rows loaded (counts checked).
- [x] `npm run db:test`: 6 files, 162 tests pass (52 new: signed-out
      denied; SuperAdmin writes everywhere, also past years; Admin limited
      to own branch and to the Academics / Fees switches; cross-branch
      class or subject refused; holiday inside the year, one per date;
      fee total and due order; past year refused for Admins; branch and
      batch year cannot change; Admin B without switches, Teacher,
      Student and inactive Admin limited; audit row written).
- [x] `npm run check` passes (types compile).
- [x] Context files updated.

## Findings (2026-12-10)

- **`supabase db push --include-seed` does not re-run a seed** that has
  been applied before; it only updates the stored hash. New seed
  sections are loaded with `supabase db query --remote --yes --file`
  (owner approval) until the CLI does it.
- **The CLI labels the staging project "production"** and asks for
  confirmation on every change in agent mode; it is the staging project.
- **Dry-running a migration with its tests** (one transaction, rolled
  back by `db-test.mjs`) catches mistakes before the migration becomes
  permanent, since applied migrations are never edited.
- **RLS `with check` runs after BEFORE triggers**, so a trigger can
  fill `branch_id` from the batch and the policy still checks it.
