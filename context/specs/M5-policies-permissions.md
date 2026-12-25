# Unit M5: Centre policies, staff permissions, support access and closing a centre

SaaS module M5 (`context/saas-plan.md`), branch `feat/saas-policies` off
`feat/saas-build`. Owner request (2026-12-24): the 12 centre policies and
the office staff permission presets from the roles doc, support access
for the platform team, choose centre and the solo tutor switch, contact
support, Delete on the phone Edit student and Edit teacher screens, and
closing a centre with a data export and self-deletion of accounts.
Screens follow the SaaS canvas (`design/canvas/`, Super admin and web
pages); the roles doc is `context/roles-and-permissions.md` ("Centre
policies", "Office staff presets", "Support access", "Teachers at
several centres", "Solo tutor").

## Goal

The Centre head sets how the centre runs (who marks attendance, whether
teachers need approval for lecture changes, announcements and chat
groups, who may message whom, anonymous doubts, the shared library and
fee alerts) on one Centre policies page that replaces the old Features
and settings switches. Office staff get a level per permission (None,
View, Edit, Full) from four presets in place of seven on/off switches,
and the server checks those levels. The Centre head can let the
platform support team in for a set time and sees every visit, writes to
support, and can close the centre after downloading its data. Anyone
can delete their own account. A teacher who works at several centres
switches between them, and a Centre head who teaches has a Teacher view.

Split:

- **M5a (levels):** `20261224130100_staff_levels.sql`,
  `20261224130200_staff_levels_checks.sql`, pgTAP `65_staff_levels`;
  `src/lib/staffLevels.ts`, `StaffLevelsGrid`, `LevelPicker`, Office
  staff editor (`AdminsScreen`).
- **M5b (policies):** `20261224130300_centre_policies.sql`, pgTAP
  `66_centre_policies`; Centre policies page
  (`app/staff/super/policies.tsx`), lecture change requests
  (`LectureRequestCard`, `LectureRequestsQueue`), `useTeacherPolicies`.
- **M5c (support):** Support access and Contact support screens on M2's
  data layer (`app/staff/super/support.tsx`, `app/staff/support.tsx`).
- **M5d (closing):** `20261224130400_close_centre.sql`, pgTAP
  `67_close_centre`; Edge Functions `export-centre-data`,
  `close-centre`, `delete-my-account`; Close centre page and the Delete
  my account card in Settings.
- **M5e (several centres, solo tutor):**
  `20261224130500_centre_head_teaching.sql`, pgTAP
  `68_centre_head_teaching`; Choose centre (`app/choose-centre.tsx`),
  "I teach too" card on the Centre head's profile, account menu items.

## Decisions (taken 2026-12-24 as the recommended options; the owner gave full autonomy)

- **Thirteen permissions**, levels 0-3 (None, View, Edit, Full):
  `enquiries`, `students`, `teachers`, `attendance`, `timetable`,
  `content`, `leave`, `announcements`, `fees_record`, `fees_adjust`,
  `teacher_pay`, `reports`, `setup`. Full adds delete and deactivate.
- **Presets** follow the roles doc table: Front desk, Accountant,
  Academic coordinator, Branch manager; any change shows Custom. A new
  office staff member starts as Front desk.
- **Old switches keep working.** Staff with no level rows fall back to
  their `admin_permissions` switches, counted as Full. `has_perm()` takes
  old names, new names (Edit or more) and `:view` / `:full` suffixes, so
  every existing check reads levels without a rewrite of its call.
  `set_staff_levels` also rewrites `admin_permissions`;
  `set_admin_permissions` is a wrapper. A Centre head cannot change their
  own levels (hint `own_permissions`).
- **Fee changes split:** recording a payment needs `fees_record`;
  reversing, refunding, waiving fines, batch fees and fine settings need
  `fees_adjust` (`require_fees_adjust`, hint `fees_adjust`).
- **Policy defaults** (roles doc): attendance by office staff (other
  choices: teachers within a window, default 24 h, or any time); student
  self absence off; teacher lecture changes, announcements and chat
  groups need approval; student chat groups off (fixed); students
  messaging students off; parents messaging parents off; parents
  messaging teachers on; doubts without names on; teachers see the whole
  content library; student fee alerts off. One `centre_policies` row per
  centre; a missing row means the defaults.
- **Lecture change requests:** when the policy is Approval, a teacher
  asks to cancel or move a lecture; office staff with timetable at Edit
  approve or decline at the top of the Timetable page; approval runs the
  existing cancel or reschedule as the office user and tells the teacher.
- **Chat, fee alert and library policies** are stored and read through
  `centre_policy(key)`; M4 (chat) and M3 (parents, fee alerts) read them.
- **Plan gating** uses M2's `usePlanFeature`: teacher pay and leave rows
  need `teacherPayLeave`, enquiries need `enquiries`, chat rules need
  `chat`; locked rows say "Not in your plan".
- **Support access** uses M2's `grant_support_access` (1, 4, 8 or 24 hours
  and a note), `revoke_support_access`, `support_access_status` (grant and
  visits); tickets use `raise_ticket` and `reply_my_ticket`.
- **Close centre:** the Centre head downloads the export (every table
  with `centre_id`, as JSON in R2, link valid 10 minutes), types the
  centre code and confirms. `close_centre` ends support access, sets the
  centre `closed`, `delete_after = now() + 30 days`, and switches off
  every other login; the Edge Function finishes as the service role and
  signs the Centre head out.
- **Delete my account:** staff and teachers delete at once (sign-in
  banned, row marked deleted); a student's request goes to the centre as
  a data request (`ask_data_request('delete')`); the last Centre head is
  refused (hint `last_centre_head`) and is pointed to Close centre.
- **Several centres:** one login per centre, saved on the device (the
  Unit 06b vault now keeps the centre with a staff login). Choose centre
  lists them and adds another by centre code, username and password.
- **Solo tutor:** the Centre head ticks the subjects they teach
  (`set_my_teaching`), which gives them a teacher row, branch rows and
  subjects, so batches and lectures can be assigned to them. The account
  menu then shows "Switch to Teacher view" / "Switch to Centre head view".
  Teacher pickers list them; the Teachers page does not.
- **Delete on phone Edit student / Edit teacher** already shows through
  `PersonActions` on every screen size; it now follows the Full level
  (`can_manage_person` with `delete` / `deactivate`).

## Rules

- Migrations are additive and only in this branch; the lead thread
  applies them to the hosted project.
- Functions rewritten in place read the live body
  (`pg_get_functiondef`) and replace exact text; a missing match raises.
- Self-deletion and closing finish as the service role, because the
  audit trigger's centre check fails once the caller is inactive.
- Screens use repo tokens and existing components only (no arbitrary
  values); strings in `locales/en.json`.

## Tests

- pgTAP 65 (18): levels, presets, fallback to switches, `has_perm`
  suffixes, own-permission refusal, fee split.
- pgTAP 66 (20): defaults, set and refuse unknown keys, attendance
  window and office-only marking blocked on the server, self absence,
  lecture changes allowed/approval/off, request and decide, announcement
  approval, doubt names hidden, library reach.
- pgTAP 67 (9): export, close with code, `delete_after`, logins off,
  delete my account by role, last Centre head refused.
- pgTAP 68 (7): teaching subjects, branch rows, Teacher view data,
  stopping teaching.
- Jest: StaffLevelsGrid (accounts), policies (staff level helpers,
  I teach too, Choose centre), attendance and timetable views with the
  policy mocks.

## Verify when done

- [x] pgTAP passes with every other test (64 files, 1,381 tests,
      2026-12-25).
- [x] `npm run check` passes; strings in `locales/en.json`; code map
      regenerated; progress tracker updated.
- [ ] Centre policies, Office staff editor, Support access, Contact
      support, Close centre, Choose centre at 360, 768 and 1280 px, light
      and dark (design pass, M6).
- [ ] Teacher with policy Approval asks to move a lecture; office staff
      approve it; teacher sees the change.
- [ ] Closing a centre on a staging project: export downloads, everyone
      is signed out, sign-in refused.

## Findings

- Migrations: `20261224130100_staff_levels`,
  `20261224130200_staff_levels_checks`, `20261224130300_centre_policies`,
  `20261224130400_close_centre`, `20261224130500_centre_head_teaching`.
  Tests `65`-`68` (range 65-69).
- Older tests 15, 16, 17, 32, 38, 42 and 48 pin the old rules by
  inserting a `centre_policies` row (teachers within 48 h, approval,
  lecture changes allowed, doubt names shown).
- `jsonb_populate_record` ignores column defaults, so
  `centre_policies_get()` merges the row over a defaults object.
- `check_staff_branch` now accepts a Centre head (teaching only; their
  reach is still every branch through `my_branches()`).
- Not built here: a screen for teachers to browse other batches' content
  (the server allows it under the policy); full "see the app as the
  owner" belongs to M2's support sign-in; office staff stay limited to
  one branch by the existing trigger.
