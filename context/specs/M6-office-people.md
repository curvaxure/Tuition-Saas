# Unit M6 (office): office staff and Centre head screens to the canvas

Design pass part 2, office area. Branch `feat/saas-design-office`, off
`feat/saas-build` (after design pass part 1: UI kit, app shell, sign-in
pages). Canvas: `design/canvas/A-*.dc.html`, `W-A-*.dc.html` and
`W-SA-Dashboard.dc.html`. No database, Edge Function or kit change.

## Goal

Every office screen for people, attendance, timetable, leave and fees
matches its phone board and its web board at wide widths, built from the
shared UI kit and tokens, with behaviour (hooks, rights, validation,
navigation) unchanged. Add, view, edit and delete stay inside the screen
where the item lives.

## Shared pieces (`src/features/office/`)

Local components, used by these screens and by the other office helper:

- `OfficePage`: canvas phone `.scroll` and web `.main` paddings and gaps;
  `narrow` for forms (720), `fabSpace` for a floating button.
- `Eyebrow`, `SectionRow`, `LinkButton`, `Fab` (canvas `.eyebrow`, `.sec`,
  `.link`, `.fab`).
- `StatTile`, `TileGrid` (dashboard tiles), `PanelCard`, `DataTable`
  (`.ph` panel head, `.tbl` table), `PersonPhoto`, `SubjectSquare`.

## What changed, per screen

- **A-Dashboard, W-A-Dashboard, W-SA-Dashboard** (`DashboardScreen`):
  tiles, Compare with Month / Year, today's lectures, Needs action, and
  the branch table for the Centre head.
- **A-Students, W-A-Students, A-StudentProfile, A-EditStudent,
  W-A-EditStudent**: list with search and filters (table on wide, side
  panel), profile with figure cards, edit in place (`StudentEditor`,
  titled cards on wide, eyebrows on phones).
- **A-Admit, W-A-Admit**: admission steps (`AdmitParts`).
- **A-StudentFees, W-A-StudentFees**: balance tile, installments, payments,
  plan lines; two columns on wide (`StudentFeesParts`).
- **A-Teachers, W-A-Teachers, A-TeacherProfile, W-A-TeacherProfile**:
  list (table on wide), the profile opened in place with Call and Edit.
- **A-AddTeacher, W-A-AddTeacher, A-EditTeacher, W-A-EditTeacher**
  (`TeacherForm.tsx`): Add teacher opens in place of the list. Phones:
  title, fields, subject and branch chips, Teaches, Pay (radio rows with a
  line each on Add, segments on Edit), Cancel and Create account / Save
  changes. Wide (`.md`): Details, Subjects and branches, Teaches on the
  left; Pay (segments, Rate and From) and the buttons in the 380 column.
  The pay month is a "From" picker (1st of this or next month).
- **A-Attendance, W-A-Attendance**: one day's lectures with marked counts.
- **A-ClassAttendance, A-LectureAttendance, W- boards**
  (`StaffSheetScreen`): tinted counts and P / A / Late chips.
- **A-Timetable, W-A-Timetable** (`StaffWeek`): batch chip and Week /
  Teachers segments on one line; week arrows; phones: day chips, the
  day's lectures as rows, a dashed Add lecture; wide: the hour grid
  (64 px time column, 76 px rows, subject colours, "+" in empty slots)
  and the clash note.
- **A-LectureEdit, W-A-LectureEdit** (`LectureEditor`): an in-place card
  above the week with title and close, the lecture summary, Change (Every
  week / Only this lecture) segments, subject, teacher and room chips,
  Starts / Ends side by side, meeting link, the clash card, "Remove from
  timetable" (with Keep / Remove) and "Cancel one lecture" rows
  (`LectureChanges asRow`), Cancel and Save lecture.
- **A-LeaveRequests, W-A-Leave** (`StaffLeaveScreen`): Waiting · N /
  Decided segments; phones show each request as a card (avatar, batch and
  when asked, days, lectures, reason, parent with Call, call note,
  Reject / Approve) and a yellow card to teacher leave; wide shows
  Students · N / Teachers · N, the list (340) and the request.
- **A-TeacherLeave, W-A-TeacherLeave** (`StaffTeacherLeave`): the leave,
  "Pick a substitute for each lecture" with a card per lecture, the note,
  Reject and "Approve, X of N covered".
- **A-Fees, W-A-Fees** (`FeesScreen`, `DuesTab`): tiles (phones: collected
  this month, overdue; wide adds due now and refunds this year), tab
  segments with the filter button, dues as rows (tap to record) or a
  table with Record payment; Record payment as a floating button on
  phones and a button on wide.
- **A-FeeReminder, W-A-FeeReminder**: in place of the dues list: the note,
  parents to remind with tick rows, the message each gets, Send to N
  parents; two columns on wide.
- **A-Receipt**: the payment form's saved state is the canvas receipt
  card (dashed, receipt number, date, student, mode, received by, amount),
  the emailed status, PDF and Done.

## Decisions

- "Admin" / "SuperAdmin" in copy touched here became "office staff" /
  "Centre head" (leave read-only lines, teacher delete note).
- Leave: the canvas phone board approves from the card with no note, but
  the database needs a call note to decide (`decide_leave`), so each card
  keeps the call note field. Students and teachers each keep Waiting and
  Decided, so wide screens show two segment groups instead of the
  canvas's one three-part group.
- Search fields removed from the leave lists and dues (the canvas has
  none; the web top bar has search). The Students and Teachers lists keep
  theirs.
- The lecture editor stays in place above the week (owner rule), not a
  dialog. Change sits above the fields because switching it loads a
  different form (the weekly lecture or the one lecture).
- Fee reminders start with nobody ticked ("Only parents you tick get it").
- No new tokens beyond `w-compare` (200, dashboard Compare segments).

## Gaps (canvas shows, the app has no data or feature)

- Teacher forms: "Teaches" lists the teacher's batches with remove; there
  is no per-teacher assignment list, so the section is one row that opens
  the timetable's Teachers tab, where assignments live. No "Delete
  teacher" on the edit form (account actions stay on the profile). New
  teachers have no pay "From" date (pay starts now).
- Fees: no "Due in Jan / next installment" figure (due now is shown), no
  change against last month on the collected tile, no Excel export, no
  "Send by" channel choice (the app sends in the app and by email), no
  "Last reminder" line. Record payment keeps the full payment form (with
  the preview of what it pays) instead of the canvas's short sheet.
- Receipt: no centre name and phone on the card (not in the ledger); a
  receipt opened later from a payment list still opens the PDF; the
  canvas's reverse row on the receipt lives in Payments.
- Timetable web board's Batch / Teacher / Room view switch: only the batch
  view exists (the Teachers segment is who teaches the batch).

## Not checked

- No browser or device ran here: the screens were compared by reading the
  board HTML and CSS only, not looked at at 360, 768 or 1280 px, light or
  dark.
