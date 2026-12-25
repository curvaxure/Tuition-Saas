# Unit M3: Parent role and the parent/child switch

SaaS module M3 (`context/saas-plan.md`), branch `feat/saas-parent` off
`feat/saas-build`. Owner request (2026-12-24): a Parent role with its own
screens on phone and web (children's attendance, results, fees,
homework, announcements), the office linking parents to students, and the
switch between a parent's and a child's login on one shared phone,
guarded by a 4-digit PIN (saas-plan default 10). Screens pixel matched to
the Parent boards of https://claude.ai/artifact/GHdybhscx16oZ8RE5wixz9,
copied in `design/canvas/` (`P-*`, `W-P-Home`, `W-P-Progress`,
`W-P-Fees`, `W-P-Receipt`, `W-P-Me`). Roles doc:
`context/roles-and-permissions.md` (Parent row). The owner gave full
autonomy, so every choice below was taken as the recommended option.

## Goal

A parent signs in with their own login (made by the office from the
student's profile), sees only their own children, and for the child they
pick: today's classes and updates on Home, attendance and published
results on Progress, fees, installments and receipts on Fees, and on Me
the children, leave requests, data requests, PIN and sign out. Chat is a
tab that M4 fills. On a shared phone the parent and the child are both
saved logins; switching from a child to the parent asks the parent's PIN.

Split:

- **M3a (backend):** migration `20261224160100_parent_role.sql`, pgTAP
  `80_parent_role` (46 tests).
- **M3b (Edge Function):** `create-parent-login` (shared input in
  `supabase/functions/_shared/parents.ts`).
- **M3c (parent screens):** `src/features/parent/` and routes
  `app/parent/*` (Home, Progress, Fees, Receipt, Chats, Me, Leave, New
  leave, Data request, PIN).
- **M3d (switch):** `src/services/parentPin.ts`, `src/lib/sha256.ts`,
  PIN screens, `authService` switch and add rules, account switcher rows,
  `app/(auth)/add-parent.tsx`, `app/(auth)/pin-switch.tsx`.
- **M3e (office):** "Parent logins" card on the student profile
  (`ParentLoginsCard.tsx`): list, create login, link an existing parent,
  unlink.

## Rules

- `saas-plan.md` wins over older docs. A parent sees only children linked
  to them in `parent_links`, inside their own centre (restrictive
  `centre_isolation` still applies to every read).
- Parents are not students: they pass the gates with no consent of their
  own, and never see `students`, other profiles, call notes or any staff
  screen.
- Add/view/edit/delete for parent logins lives on the student profile
  (owner rule, Dec 19); there is no parent list page.
- Chat belongs to M4: M3 only owns the `/parent/chats` tab and route.

## Database (`20261224160100_parent_role.sql`)

- `profiles_role_check` allows `parent` (five roles).
- `parent_links` (parent, student, relation mother/father/guardian,
  created_by): tenant table via `internal.tenant_table`, audit trigger,
  one row per pair. Select: the parent's own links, the Centre head, an
  admin of the student's branch. Written only through functions.
- `leave_requests.requested_by` (who asked; parent or student) with a
  column grant, so the existing column-level grants stay as they were.
- `is_parent_of(student)`; existing readers widened with
  `internal.patch_function` (replaces one exact fragment or fails):
  `student_attendance`, `student_fees`, `student_consents`,
  `student_exam_results`, `can_see_exam` (published only).
- Permissive parent policies: own children's leave requests, data
  requests, receipts, published report cards and their files.
- Parent functions: `my_children`, `child_lectures` (up to 31 days),
  `child_updates` (published announcements that reach the child),
  `child_receipt`, `child_leave_preview`, `request_child_leave`,
  `withdraw_child_leave`, `ask_child_data_request`. A leave decision
  notifies the parents who asked (`leave_requests_notify_parents`).
- Office functions (Centre head, or admin with Accounts for the
  student's branch): `student_parents`, `find_parents` (exact username or
  last 10 phone digits), `create_parent_rows`, `link_parent` (reactivates
  the login), `unlink_parent` (deactivates a login left with no
  children). `login_of` is internal (cross-centre list).
- `chat_parent_children(parent)` replaces M4's stub with the parent's
  active linked children; internal to chat (revoked from
  `authenticated`), definer, `search_path = ''`.

## Decisions (taken 2026-12-24 as the recommended options)

- **Parent login is optional; the student login stays main.** The
  office creates it from the student's profile (username + temporary
  password shown once, emailed if an email is given), or links an
  existing parent login to a sibling.
- **Relation** is mother, father or guardian (as consents already use).
- **What a parent may do:** read everything about their own children
  that the student sees, apart from content (notes, recordings, quizzes,
  doubts) which stays the student's; ask for leave for a child (same
  rules as the student's own request); withdraw it while pending; ask
  for a data request. Parents never pay in the app (saas-plan default 5:
  fees recorded by hand); the Fees tab shows dues and receipts only.
- **Results:** published exams only, like the student.
- **Child switch inside the parent app:** a chip at the top (phone) or in
  the header (web) opens a sheet; the choice is kept per session in
  `stores/parentChild.ts` and reset on sign out.
- **Shared phone:** one parent and up to the existing child limit saved
  per phone (`MAX_PARENTS = 1`). A parent may add only their own linked
  children; a child may add only their own parent (`not_your_child`).
  Child to parent needs the PIN; parent to child does not.
- **PIN:** 4 digits, set by the parent the first time a child login is
  added on the phone (or after adding the parent from a child's
  switcher). Kept per parent in the device vault as a salted SHA-256
  stretched 2,000 rounds (`hashPin`), never in plain text. Five wrong
  tries remove the parent's saved login from the phone (they sign in
  again with their password); "Forgot PIN" does the same. Signing the
  parent out clears their PIN.
- **Web:** wide layouts per `W-P-*` boards with the side nav; the
  receipt prints on web and shares on phone.
- **Chat tab:** `/parent/chats` shows a "coming soon" empty state on this
  branch. At merge with M4, `ParentChatsScreen` renders `ChatHome` from
  `@/features/chat` in its place (one line).
- **Shared fixes made here:** `Text` lets a `className` weight, size or
  colour beat the variant's (NativeWind orders classes alphabetically, so
  bold titles and white-on-dark chip labels were lost). New tokens:
  `text-stat` (34/38), `text-stat-sm` (24/30), `text-label` (14/18, shared set), `text-badge` (11/18), `bg-ink`, `text-on-ink`, size `18` (72 px), width
  `aside` (380 px).

## Verify when done

- [x] pgTAP `80_parent_role` (46) passes with every other test.
- [x] Parent reads refused for another family's and another centre's
      children; admin of another branch and a teacher cannot manage
      parent logins.
- [x] Jest: parent logic, PIN (hash, try limit), parent and child
      switch rules, create-parent-login input, `sha256` vectors.
- [x] Phone screens at 390 px checked against the P-* boards in a
      browser (Home, Progress both tabs, Fees, Receipt, Me, New leave).
- [ ] Wide (1280 px) screens against the W-P-* boards (lead's design
      pass, M6).
- [ ] On a device: parent and child saved on one phone, PIN switch and
      five wrong tries.
- [x] `npm run check` passes; strings under `parent.*` in
      `locales/en.json`; code map regenerated; progress tracker updated.

## Findings

- `leave_requests` is exposed by column grants (call note stays staff
  only); a table-level grant would expose `call_note`, and revoking it
  drops the column grants too. Use column grants for new columns.
- Disabling user triggers in a test also disables `zz_fill_centre_id`,
  so rows inserted then need a single centre or an explicit `centre_id`.
- `supabase/seed-demo.sql` stops at "Batch not found" under tenancy (old
  login domain `@login.tuition.test`); not fixed here.
- For merge: deploy `create-parent-login` (added to `functions:deploy`);
  apply `20261224160100_parent_role.sql` after M4's `1501` migration.
  Shared files touched: `locales/en.json`, `tailwind.config.js`,
  `src/components/ui/Text.tsx`, `navConfig.ts`, `package.json`,
  `database.types.ts`, `SignInScreen.tsx`, `AccountSwitcher.tsx`,
  `StudentProfileScreen.tsx`, `01_schema.test.sql` (role check text).
