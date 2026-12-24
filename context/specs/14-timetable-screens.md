# Unit 14: Timetable screens

## Goal

The screens on top of the Unit 13 timetable backend: Admins assign
teachers and build each batch's week; students and teachers see their
timetable; a lecture detail with the Join link. Cancel and reschedule
with push come in Unit 15.

Split:

- **14a:** `timetableApi.ts`, error messages for clashes and the
  timetable hints, staff Timetable screen (batch picker; parts Week and
  Teachers), Teachers part (assign a teacher per subject, dates, remove).
- **14b:** Week part: week grid on wide screens, day list on phones,
  add and edit sheet (weekly or one-off), clash check before saving,
  room capacity warning, end a weekly lecture.
- **14c:** student and teacher timetable (week list), lecture detail
  with Join link.

## Decisions (taken 2026-12-11 as the recommended options while the owner was away; change any of them)

- **One batch at a time** on the staff Timetable screen, picked from the
  working branch's active batches in the year shown; the part (Week or
  Teachers) and the batch are kept in the address (`?section=`,
  `?batch=`).
- **Teachers part:** one card per subject of the batch, listing its
  assigned teachers with dates ("From 11 Dec 2026, until the end of the
  year", "Ended", "Upcoming"). Only active teachers of the branch who
  teach that subject can be picked. Editing changes only the dates (to
  change the teacher, add a new assignment and end the old one);
  removing is refused while lectures still need it.
- **Who edits:** the SuperAdmin, or an Admin with the Academics switch in
  a current year; others see the timetable read-only (the database
  refuses too).
- **Week (14b):** days as columns (160 px each, scrolling sideways when
  needed) on tablet and desktop; on phones a row of day chips and that
  day's lectures. Sunday shows only when something is on it. The week
  opens on this week (or the year's first week) with previous, next and
  "This week". Times are shown and typed in IST (24-hour "16:00" in the
  form) whatever the device's time zone.
- **Editing:** the form opens in place above the week (720 px wide at
  most). A new lecture repeats every week by default (day, from date,
  until the end of the year or a date); untick for a one-off on a date.
  Tapping a lecture of a weekly rule asks "Every week" or "Only this
  lecture" (custom lectures start on "Only this lecture"). Only teachers
  assigned to the subject (not ended) can be picked.
- **Clash check on Save:** the clashes are fetched first and, if there
  are any, saving is blocked with up to three sentences ("The room is
  used by 10 CBSE Science on Mon, 14 Dec, 4:00 pm.") and "and N more";
  the database refuses anyway. Room capacity is a warning only.
- **Stopping a weekly lecture:** a danger button that needs a second tap
  ("Tap again to stop it from today"); later lectures are removed,
  lectures already taken stay.
- **Student and teacher timetable (14c):** the same week view (shared
  `TimetableWeek`), read-only. Students see their batch; teachers see
  their own lectures with the batch on each card. Tapping a lecture
  opens its detail inside the Timetable tab
  (`/student/timetable/lecture/<id>`, `/teacher/timetable/lecture/<id>`;
  ui-context.md listed `student/lecture/[id]`, moved under the tab so the
  tab bar stays on it, like the Students tab's profile pages).
- **Lecture detail:** subject, batch, day and time, teacher, room or
  Online, a cancelled or holiday status, and "Join online class" (opens
  the link with the system, showing which site it opens) only while the
  lecture is scheduled and not on a holiday. Change history and
  cancel/reschedule come with Unit 15; attendance with Unit 16.
- **Errors:** clashes are told apart by the exclusion constraint's name
  (room, teacher, batch, assignment overlap); the Unit 13 hints map to
  their own messages, e.g. "The teacher isn't assigned to this batch and
  subject on that date. Assign them under Timetable → Teachers first."

## Findings

### 14a

- The generated insert type for `teacher_assignments` lists
  `branch_id` and `academic_year_id` as required, but the app may not
  send them (column grants; a trigger copies them from the batch), so
  the insert row is cast with a comment.
- Checked on staging web as the seed Admin: assigned Rahul Deshmukh to
  Mathematics of 9 State Evening (kept on staging as test data for the
  week editor).

### 14b

- Checked on staging web (desktop, tablet, phone; light and dark) and
  Android as the seed Admin: added a weekly Mathematics lecture for 9
  State Evening (Mondays 16:00-17:00, Room 1; 25 lectures from 14 Dec,
  kept as test data); a second one at 16:30 is blocked with the batch
  clash listed; the edit form opens with "Every week" and "Only this
  lecture".
- `lecture_clashes()` returns clashes in no particular order (distinct
  on lecture id), so the app sorts them by time before showing them.
- The web test script hung after about five window resizes in one Edge
  session (the app itself was fine when each width was opened in a new
  session); screenshots are now taken in shorter sessions.

### 14c

- Checked on staging web (phone, desktop dark) as PUNE26003 (student)
  and rahul.deshmukh26 (teacher), and Android as the teacher: the
  Monday Mathematics lecture shows in the week and opens its detail.
- PUNE26001 on staging must change its password at sign-in (the flag was
  already set, not by this unit), so student checks used PUNE26003.
- A lecture is read by id through `timetable()` for its day (two calls),
  so students get the teacher's and room's names without reading
  `profiles` or `rooms` directly; no new SQL was needed.
- `router.push` with a union of two typed paths does not type-check; the
  object form with a `pathname` per role does.
