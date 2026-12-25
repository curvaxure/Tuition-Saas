# Unit M6 (Centre head): design pass part 2 for the Centre head screens

Branch `feat/saas-design-head`, started 2026-12-25 off
`feat/saas-design-office2` (the main build's earlier design-pass work,
which already matched most SuperAdmin boards; agreed with the reviewer so
no screen is built twice).

## Goal

Every Centre head screen (canvas pages "SuperAdmin" and "Web:
SuperAdmin", boards `SA-*` and `W-SA-*`) matches the SaaS canvas on
phones and on tablet/desktop, with add, view, edit and delete inside the
item's own screen (owner rule, 2026-12-19).

| Board | Screen | State |
| --- | --- | --- |
| SA-Branches, W-SA-Branches | `setup/BranchesScreen` (manage pattern) | office2 + branch manager column (this unit) |
| SA-Boards, W-SA-Boards | `setup/CatalogScreen` | office2 (boards and mediums as two lists, see Decisions) |
| SA-Years, W-SA-Years, SA-YearNew, W-SA-YearNew | `setup/YearsScreen` | office2 |
| SA-Admins, W-SA-Admins | `accounts/AdminsScreen` | this unit: person page / side panel |
| SA-AddAdmin, W-SA-AddAdmin | `accounts/AdminsScreen` (NewAdminEditor) | office2 |
| SA-People, W-SA-People | `people/PeopleScreen` | office2 |
| SA-Transfers, W-SA-Transfers | `transfers/TransfersScreen` | office2 |
| SA-Consent, W-SA-Consent | `dataRequests/ConsentRequestsScreen` | office2 |
| SA-Features, W-SA-Features | `policies/CentrePoliciesScreen` | M5, out of scope (signed off) |
| SA-Chats | chat (M4) | out of scope |
| W-SA-Dashboard | `dashboard/DashboardScreen` (office agent owns it) | difference sent to the office agent through the reviewer |

## Decisions (taken 2026-12-25 as the recommended options; the owner gave full autonomy)

- Office staff permissions: the canvas shows six on/off switches with
  Full / Front desk / Academic / Custom chips. The app keeps the roles
  doc model built in M5 (a preset, then None / View / Edit / Full per
  permission, `StaffLevelsGrid`), shown where the canvas has the switches
  ("What {name} can do"). The switch rows would lose levels the database
  already stores.
- Office staff page: on phones a person opens on a page of their own
  (canvas SA-Admins: name, "Office staff · branch", what they can do,
  details, Add another, Reset password and Deactivate) with a sticky
  Save; on tablet and desktop the list sits beside the picked person
  (canvas W-SA-Admins .md2) and the first person is shown until another is
  picked. The list gets the canvas Add button (.fab) on phones.
- The account actions keep M2's `PersonActions` (rename username, reset
  password, deactivate or reactivate, delete with Recently deleted),
  a superset of the canvas's two rows.
- Branches: the canvas "Branch manager" is filled from the branch's
  active office staff (there is no manager field in the database); "None
  yet" when it has none. The phone label reads "Front desk phone" as on
  the canvas. The table keeps a Status column, because branches can be
  inactive (the canvas has no inactive state).
- Boards: the canvas keeps mediums and "Results as" inside a board; the
  database has boards and mediums as two lists that any batch combines,
  so the screen keeps the two lists (chips switch between them) and has
  no "Results as" field. Changing that needs a migration, which this unit
  may not add.

## Rules

- No edits to `src/components/ui/*`, `tailwind.config.js`, `global.css`,
  `src/theme/*`, `navConfig.ts` or the app shell; tokens only.
- Locale keys changed only under `accounts.admins` and `setup.branches`.

## Verify when done

- Phone, Centre head: More > Office staff: Add button bottom right; tap a
  person: their page with what they can do, details, Add another, account
  actions and the sticky Save; Save keeps you on the page and shows Saved.
- Desktop: Office staff shows the list beside the first person; picking
  another highlights their row and swaps the panel.
- Branches table: Address, Branch manager, Front desk phone, Status.

## Tests

- `accounts/__tests__/admins.test.tsx`: phone list opens a person on a
  page of their own (subtitle, what they can do, Add another) and Save
  changes sends their details and levels; wide shows the list beside the
  picked person and switches on press.

## Findings

- For the lead (needs a migration, not built here): canvas SA-Boards keeps
  mediums inside a board (a board lists the mediums it teaches in) and a
  "Results as" choice per board (Marks, Grades, Both). The database has
  boards and mediums as separate lists and no grading choice.

- `npm run check` and the code map were not run on this branch by this
  unit (the app's packages are not installed here; that waits on the
  owner's OK). The reviewer ran check on 8cf3896: all green but prettier
  on two files, fixed after. Prettier was run here without
  prettier-plugin-tailwindcss, so class order is unchecked.
- W-SA-Dashboard (all branches) differs from the office dashboard: four
  cards only (students, attendance this month, collected this month, dues
  now), greeting with "All branches", a Branches table first with "Click a
  branch to open its dashboard" and columns Branch, Students, Attendance,
  Collected (month), Dues, Needs action (a short word: "3 to decide",
  "All clear", "Low attendance"); no needs-action list, today's lectures
  or Month/Year chips. Sent to the office agent through the reviewer as a
  head variant of `DashboardScreen`.
