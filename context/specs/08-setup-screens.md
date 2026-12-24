# Unit 08: Setup screens

## Goal

Screens for everything Unit 07 stores. The SuperAdmin manages branches
(with branding), academic years, boards and mediums; Admins (Academics
switch) and the SuperAdmin manage classes, subjects, batches, holidays
and rooms. Changes can be applied to several branches or batches at once.

## Design

- **Where:** `/staff/super/branches`, `/staff/super/years`,
  `/staff/super/boards` (SuperAdmin) and `/staff/setup?section=…` (Admin
  with Academics, and SuperAdmin). Setup's parts (Classes, Subjects,
  Batches, Holidays, Rooms) are chips at the top; the part shown is in
  the address, so a reload or link keeps it.
- **Editing in place:** each list has "Add"; tapping a row opens the
  same form above the list. No separate routes, so the shell, menus and
  tab navigator stay as they are.
- **Branches:** code (4 capital letters; fixed once the branch exists,
  because receipt numbers carry it), name, address, phone, receipt
  footer, active. The logo shows "comes in a later update" (Unit 09).
- **Years:** label (2027-28), start and end dates; "Make current" on
  any other year (one database call, so there is never zero or two
  current years).
- **Boards and mediums:** two separate lists on one page (owner,
  2026-12-10: any board goes with any medium, e.g. State Board + Marathi
  and State Board + English).
- **Classes and subjects** are rows per branch; the same name in several
  branches shows as one entry ("In: Pune Central, Kothrud"). The
  SuperAdmin ticks the branches a change applies to; an Admin works on
  their own branch. A subject's form also sets which batches study it in
  the year shown, when the change is for exactly the one branch shown
  (so another branch's links are never replaced by mistake).
- **Batches:** name, class, shift, board, medium (each its own choice).
- **Holidays:** reason, from, to (limited to the academic year; "To"
  starts at "From"), and the batches, grouped by class with "All of
  Class 9" ticks. One holiday set for several batches shows as one
  entry; editing or deleting it changes all of them. Example: a long
  Diwali break for Classes 1-8 and a short one for 9-12 are two
  holidays.
- **Rooms:** name, seats, active.
- **All or nothing:** class, subject and holiday changes that touch
  several rows go through database functions (`apply_class`,
  `apply_subject`, `save_holiday`, `set_current_year`), security
  invoker, so RLS and the triggers apply as for a direct write.
- **Past years:** Admins see the year's batches and holidays but no
  "Add" or edit (the database refuses too); the SuperAdmin can still
  change them. New error messages: past year, overlapping holiday.
- **SuperAdmin with "All branches":** classes and subjects list every
  branch; rooms, batches and holidays ask to pick one branch in the top
  bar.
- **Batch fees** are not here: they belong to the Fees section ("Batch
  fees" tab, ui-context) because the Fees switch controls them, not
  Academics.

## Implementation

- Migrations: `…0200_holiday_ranges` (holidays as from-to ranges, no
  overlap per batch, owner 2026-12-10) and `…0300_setup_functions`.
- Tests: `07_setup_functions.test.sql` (26), `06_org_setup` updated for
  ranges (53).
- `src/services/setupApi.ts` (all setup reads and writes).
- `src/features/setup/`: `queries.ts`, `schema.ts`, `fields.tsx`
  (react-hook-form wrappers), `parts.tsx` (`useWorkingBranch`,
  `SectionHeader`, `EditorCard`, `ChoiceChips`, `PickList`, `QueryView`,
  `SetupPage`), `grouping.ts`, screens `BranchesScreen`, `YearsScreen`,
  `CatalogScreen`, `SetupScreen` and sections `Classes`, `Subjects`,
  `Batches`, `Holidays`, `Rooms`.
- UI kit: `DateField` (Android dialog / iOS inline calendar via
  @react-native-community/datetimepicker 9.2.1; the browser's date input
  on web, `DateField.web.tsx`), `Select` `variant="field"` (label, 48 px,
  error), `ListItem` `subtitleLines`.
- `src/lib/dates.ts`: dates as "YYYY-MM-DD" strings, formatted in UTC.
- Errors: `past_year` (trigger hint), `overlap` (23P01), `P0002` →
  not found.

## Dependencies

Units 06 and 07.

## Verify when done

- [x] `npm run db:test`: 7 files, 189 tests pass.
- [x] `npm run check` passes (105 Jest tests: form rules, "All of Class 9"
      ticks, holiday grouping, date helpers, error mapping).
- [x] Web (headless Edge, staging, read-only): Admin sees each section
      with the seed data; holiday editor shows its batches ticked by class;
      empty forms show every message; Admin on a SuperAdmin page goes back
      to Dashboard; SuperAdmin sees branches, years (current marked),
      boards and mediums (Marathi), classes across branches with "Apply to
      branches", and "pick one branch" for batches. No sideways scroll at
      375, 820 and 1440 px, light and dark; no console errors.
- [x] Android (Expo Go): Setup holidays, chips wrap, the native date
      dialog opens inside the academic year and fills the field.
- [ ] Saving through the screens on staging: not done yet (each save
      changes staging data; needs the owner's go-ahead). The database
      functions behind every save are covered by the pgTAP tests.
- [ ] iOS: not tested (no device).
- [x] Context files updated.

## Findings (2026-12-10)

- **`Select` opens its Menu at the top of the window on wide screens**,
  not under the field. Fine on phones (bottom sheet); an anchored
  dropdown is a later UI kit improvement.
- **react-hook-form `Control` with zod transforms:** the form's input and
  output types differ, so field wrappers take
  `Control<T, unknown, FieldValues>`.
- **Generated RPC types mark every argument as required and non-null**,
  even when the SQL allows null; `apply_class` therefore gets the new
  name as the "original" name when adding (same result).
- **`cn()` does not merge conflicting classes**; components are never
  restyled from outside (ui-context rule), so the editor card has no
  special border.
- **Horizontal chip rows hide options on phones**; chips wrap instead.
- The headless browser check clicks list rows by their text (they have
  no `aria-label`).
