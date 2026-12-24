# Unit 16: Attendance

## Goal

Teachers mark attendance per lecture (present, absent, late) in a few
taps, also without network; students see their own attendance; Admins
see today's lectures with their attendance at a glance.

Split:

- **16a (backend):** `attendance` table, RLS, `save_attendance`,
  `attendance_sheet`, `attendance_board`, `student_attendance`. pgTAP
  `16_attendance.test.sql`.
- **16b:** teacher Today screen (today's lectures, "Mark attendance",
  "Marked ✓ 30/32") and the attendance sheet (online).
- **16c:** the sheet saved offline is sent when the phone is back online
  (persisted paused mutation; flag `offlineAttendance`).
- **16d:** student "My attendance" (under Me) and the Admin Attendance
  screen (a day's lectures of the branch with counts).

## Decisions (taken 2026-12-11 as the recommended options while the owner was away; change any of them)

- **Who marks:** the lecture's teacher, from the start of the lecture
  until 48 hours after it ends (the offline rule from the requirements
  applies to every save, online or not). Admins with the Academics
  switch (and the SuperAdmin) may mark or correct any lecture in a
  current year, for example when the teacher could not.
- **No attendance** for cancelled lectures or lectures on a holiday.
- **The sheet** lists the students enrolled in the batch on the
  lecture's day (enrolment dates), not deleted, sorted by name (the app
  has no roll numbers; the admission number tells namesakes apart).
  Deactivated students stay on the sheet while enrolled.
- **Saving** sends the whole sheet: who is absent and who is late;
  everyone else is present. Saving again is safe, so a sheet queued
  offline and a later online save never conflict; the last save wins.
  Unchanged rows keep who marked them and when.
- **Late counts as attended** in percentages (present + late) / marked
  lectures.
- **No notification** for attendance (the requirements list
  cancellations, leave, receipts, assignments and announcements only).
  The student sees it in the app; the Admin board refreshes every
  minute.
- **Audit:** corrections (status changes) are audited; the first
  marking is not (it would add 40 audit rows per lecture).
- **Who reads:** a student their own rows; Admins their branches;
  teachers the lectures they can see (their own, or batches and
  subjects they teach). `student_attendance` (a student's list) is for
  the student and Admins of their branch.
- A lecture that has attendance cannot be deleted (it has started, so
  timetable edits do not delete it anyway).

## Findings

- 29 pgTAP tests; lectures around `now()` are written with triggers
  off in the test, because the fixtures' academic years are 2088-89 and
  2000-01.
- 16b: the sheet lives at `/teacher/timetable/attendance/[id]` (a flat
  route in the Timetable stack). A folder `lecture/[id]/index.tsx` with
  `attendance.tsx` beside it made typed routes expect
  `/lecture/[id]/index`, so the flat route was used. The top bar says
  "Timetable" on the sheet.
- Today lists today's lectures (time, subject · batch, room · students,
  status: not marked / marked "30 of 32 attended" / opens at / cancelled
  / holiday) with Mark or Change attendance and Lecture details; "Still
  to mark" shows the last two days' unmarked lectures still inside the
  48 hours. The lecture detail has "Mark attendance" for the teacher
  while the sheet is open.
- Sheet rows are `ListItem`s (56 px) with a spoken label that includes
  the mark ("Aarav Shah, PUNE26001, Late"); `ListItem` gained optional
  `accessibilityLabel` and `accessibilityHint`.
- Checked live on staging (web phone light/dark and desktop; Android):
  a one-off test lecture for 9 State Evening today 02:30-03:30 IST
  (left in place as staging test data), marked one student late, saved,
  reopened.
- 16c: the offline queue is our own, per signed-in person, in
  AsyncStorage (`attendance-queue:<userId>`), not TanStack's persisted
  paused mutations: `SessionProvider` clears the query cache on every
  sign-in and account switch, which would drop a persisted mutation
  before it resumed. A save that fails with a network error is kept (a
  newer sheet of the same lecture replaces it) and the toast says "Saved
  on this phone…"; `AttendanceSync` (mounted in the teacher layout)
  sends the queue on start, every minute, when the app comes to the
  front and on the browser's `online` event. Sheets the server refuses
  (for example after 48 hours) show in a warning banner on Today with
  the reason, until dismissed. Today shows "Saved on this phone,
  waiting to send" on queued lectures.
- The save runs with `networkMode: 'always'`; React Query's default
  pauses a mutation while the browser says it is offline, so the queue
  was never reached.
- `offlineAttendance` is now on in the demo and template client configs
  (owner confirmed offline attendance on 2026-12-09). A client config
  change needs a dev server restart (it reaches the app through app
  config `extra`).
- Checked live on web with the network cut (Edge offline emulation):
  saved offline, one sheet queued, sent once back online, staging rows
  match.
- 16d: Me (students) lists "My attendance" (`/student/me/attendance`;
  Me became a stack). It shows the attended percentage (present + late
  out of marked lectures), per subject, and every lecture with its mark,
  for the last 30 days or this academic year (from 1 June). The Admin
  Attendance screen (`/staff/attendance`, a stack with the sheet at
  `/staff/attendance/[id]`) shows a day of the working branch: how many
  started lectures are marked, the attended percentage, and each lecture
  with "30 of 32", Not marked, Upcoming, Cancelled or Holiday; previous
  and next day and a date field; refreshed every minute. Staff without
  the Academics switch see the sheet read-only.
- Checked live on web: PUNE26003's My attendance (phone light, desktop
  dark) and Priya's board and sheet (desktop). Not yet checked on
  Android (the emulator is signed in as the teacher; Today and the
  sheet were checked there).
- `13_timetable.test.sql` counted every lecture audit row on staging;
  Unit 15's live checks added real ones, so it now counts the test
  branches only.
