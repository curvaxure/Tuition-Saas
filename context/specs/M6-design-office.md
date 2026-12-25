# Unit M6 (office): office staff screens to the canvas

Design pass part 2, office area. Branch `feat/saas-design-office`, off
`feat/saas-build` (after design pass part 1: UI kit, app shell, sign-in
pages). Canvas: `design/canvas/A-*.dc.html`, `W-A-*.dc.html` and
`W-SA-Dashboard.dc.html`. No database or Edge Function change. Built in
three rounds: the first office helper (people, attendance, timetable,
leave, fees), the second (`feat/saas-design-office2`, merged in
2026-12-25: exams, announcements, content, reports, teacher pay,
promotion, enquiries, problems, audit, setup), and the office agent
(fee plans, Recently deleted, enquiry details). The Centre head pages
that came with office2 (people, office staff, years, branches, boards,
transfers, consent requests) belong to `M6-design-head.md`.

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

- **A-Exams, W-A-Exams, A-ExamNew, W-A-ExamNew, A-Results, W-A-Results**
  (`StaffExams`, `ExamEditor`): the manage pattern (list or table, an
  exam's details with its papers), New exam as a page of its own with a
  switch per paper, results with stats, the marks table and Publish.
- **A-Announcements, W-A-Announce, A-Compose** (`AnnouncementsScreens`,
  `Composer`): Posts / Waiting segments, details with Approve and Reject
  for teacher posts, the composer page.
- **A-Content, W-A-Content, A-Subject** (`StaffContentScreen`,
  `SubjectContentScreen`): the shared note, class chips, subject tiles on
  phones; the subject list beside the picked subject on wide.
- **A-Reports, W-A-Reports, A-TeacherPerf, W-A-TeacherPerf**: From / To
  side by side, the total card, plain table heads, Excel and PDF under the
  table; teacher performance with the privacy note and coloured bars.
- **A-TeacherPay, W-A-TeacherPay, A-PayoutDetail, W-A-PayoutDetail**: the
  yellow month card with the paid bar, a row per teacher with Paid or Pay,
  Work out as an outline button; the payout detail's To pay card.
- **A-Promotion, W-A-Promotion**: hint card, count with Tick all, batch
  tiles, the full-width Promote button.
- **A-Enquiries, W-A-Enquiries**: stat cards, the list on phones and a
  board with a column per status on wide.
- **A-Problems, W-A-Problems, A-AuditLog, W-A-Audit**: canvas lists and
  tables with their filters.
- **A-Setup, A-Setup-Subjects, -Batches, -Rooms, -Holidays and their W-
  boards** (`manage.tsx`, the sections): the chip row, then list, details
  and form in one screen (phones), or a table beside a 380 panel (wide).
- **A-Setup-Fees, W-A-Setup-Fees** (`FeePlansSection`): each batch's fee
  for the year as a "fee plan" in the manage pattern: Add picks a batch
  with no fee yet; details show the amount for the year and both
  installments; Edit changes the amounts and dates. Fees' Batches tab
  still lists the fees, and a row opens this chip (one flow per item).
- **A-Deleted, W-A-Deleted** (`features/deleted`, `services/deletedApi`,
  route `/staff/deleted`): the 30-day note, then students, teachers and
  office staff deleted in the last 30 days (with the days left) and rooms
  made inactive, each with Restore that turns into a green "Restored".
  Cards on phones, one table on wide. People need the Accounts switch,
  rooms the Academics switch.
- **A-EnquiryDetail, W-A-EnquiryDetail** (`EnquiryDetail`): an opened
  enquiry shows Call and Admit, status chips, follow-up date and source
  (each saves at once), Parent and Wants rows, the notes as rows with
  "Add a note" (a dated line with who wrote it, newest first), Edit
  details (the full form) and Delete. Wide: the enquiry list (340) beside
  the person card, a Status card and a Notes card with a red Delete link.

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
- No new tokens beyond `w-compare` (200, dashboard Compare segments) and
  office2's `bg-accent3` (A-TeacherPerf bar); the lead owns
  tailwind.config.js and was told of both.
- Fee plans: the app's fee is one per batch with two installments, so the
  canvas's plan name, installment count (1-12) and due day become the
  batch, two amounts and two due dates. A batch's fee is changed, not
  removed (new students copy it), so details show a lock note instead of
  Delete.
- Recently deleted shows people and rooms only: deleted enquiries and
  notes have no list or restore the app can call. "Deleted by" is left
  out (the audit log needs its own switch); the date is shown instead.
- Enquiry notes stay one text field in the database; each line is a
  note ("12 Dec 2026, Priya K: text"), older free text shows as one row.
  The delete dialog says the enquiry is taken off the list (the canvas's
  "goes to Recently deleted" is not true until enquiries can be restored).
- Branding stays the Centre head's (roles doc), so office staff don't get
  the Branding chip that A-SetupMore shows.


## Gaps (canvas shows, the app has no data or feature)

- Chapters (A-Setup-Chapters, W-A-Setup-Chapters, A-Chapter): no chapters
  or topics in the database. Asked the lead for a table; the Chapters chip
  is left out until then.
- Recently deleted: enquiries and notes need a list of deleted rows and a
  restore function (asked the lead). The page needs its nav item
  (navConfig.ts, lead): Centre group after Problem reports, and More.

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

## Verify when done

- `npm run check` green (typecheck, lint, format, Jest, web export).
- Phone and wide layouts of each board above at 360, 768 and 1280 px,
  light and dark.

## Not checked

- No browser or device ran here: the screens were compared by reading the
  board HTML and CSS only, not looked at at 360, 768 or 1280 px, light or
  dark.
