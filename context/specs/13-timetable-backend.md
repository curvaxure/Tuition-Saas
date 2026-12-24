# Unit 13: Timetable backend

## Goal

The database side of the timetable: who teaches what to which batch
(teacher assignments), the weekly timetable of each batch, the dated
lectures it produces, a log of changes to single lectures, clash
checks, holidays, and who can read what. Screens come in Unit 14;
cancel and reschedule with push in Unit 15.

Built from the requirements doc's data model ("teacher_assignments
(teacher, batch, subject, from date, to date), lectures (batch,
subject, teacher, room, start, end, meet link, status),
lecture_changes") and project-overview.md (weekly lectures per batch,
room, teacher and batch clash check, room capacity warning, holidays
skipped).

## Decisions (taken 2026-12-11 as the recommended options while the owner was away; change any of them)

- **Weekly rule, dated lectures.** The Admin builds the week once: a
  `lecture_series` row is "Batch 10 CBSE Morning, Maths, Priya, Room 2,
  every Monday 9:00-10:00, from 15 June to 31 May". Saving it writes one
  `lectures` row per date, because attendance (Unit 16), cancelling one
  date (Unit 15) and teacher pay (Phase 2) all need a row per lecture.
  One-off lectures (an extra class) have no series.
- **Changing the weekly rule** changes only lectures that have not
  started yet and were not changed on their own; past lectures and
  single changed ones stay as they are. Each lecture remembers the date
  of the slot it came from (`series_date`), so a moved lecture is not
  made again.
- **Clashes are blocked by the database:** two scheduled lectures may not
  overlap in the same room, with the same teacher, or for the same
  batch (exclusion constraints; back-to-back is fine). A teacher clash
  counts across branches (one person cannot be in two places).
  `lecture_clashes()` lists clashes before saving so the editor can show
  them; the constraints make sure nothing slips through.
- **Room capacity** is a warning only, worked out in the editor from the
  batch's active enrolments and the room's seats (Unit 14).
- **Holidays:** lectures inside a batch holiday are kept but marked as
  on holiday when read (`timetable()` returns `on_holiday` and the
  reason). Adding a holiday later hides those lectures straight away;
  removing it brings them back. A holiday lecture still holds its room
  in the clash check (rare: another batch wanting that room on that
  day must pick another).
- **Teacher must be assigned:** a lecture's teacher needs an assignment
  for that batch and subject covering the lecture's date. The subject
  must be one of the batch's subjects, and the teacher must teach it.
  Substitutes come with teacher leave (Phase 2).
- **Online classes:** room is optional; a Meet (or other) link is an
  `https://` address up to 300 characters.
- **Times** are IST (business time zone). A lecture is 15 minutes to 4
  hours and lies inside the batch's academic year.
- **Who reads lectures:** SuperAdmin all; Admins their branches;
  teachers their own lectures and those of batches and subjects they
  are assigned to (not ended); students their batch's (active
  enrolment). One read function, `timetable(from, to, batch?, teacher?,
  room?)`, returns names (batch, subject, teacher, room) for every
  role, at most 62 days at a time. Teachers and students may now also
  read their own batches' rows (`my_batches()`).
- **Who writes:** an Admin with the Academics switch (or the
  SuperAdmin) for their branch, only through functions
  (`save_series`, `end_series`, `save_lecture`), never by direct
  insert. Teacher assignments are written directly (RLS, Academics
  switch). Past academic years are read-only (same rule as setup).
- **Audit:** assignments and weekly rules log every change; lectures
  log updates, deletes and one-off lectures, not the rows a weekly rule
  writes (that would be about 40 audit rows per save; the rule's own
  audit row covers them). `lecture_changes` records what changed in a
  single lecture (time, room, teacher, link, cancelled), for the
  lecture detail and notifications in Unit 15.

## Tables

- `teacher_assignments`: teacher, batch, subject (branch and year copied
  from the batch), starts_on, ends_on (empty: to the end of the year).
  The same teacher, batch and subject may not overlap in time.
- `lecture_series`: batch, subject, teacher, room (optional), weekday
  (1 = Monday ... 7 = Sunday), start and end time, link, starts_on,
  ends_on.
- `lectures`: series (optional), series_date, batch, subject, teacher,
  room, starts_at, ends_at (timestamptz), link, status (`scheduled` |
  `cancelled`), cancel_reason, is_custom (changed on its own).
- `lecture_changes`: lecture, who, kind, before and after (jsonb),
  reason, when.

## Functions

- `today_ist()`: the business date.
- `my_batches()`: student: the batch of the active enrolment; teacher:
  batches of assignments that have not ended.
- `lecture_clashes(batch, teacher, room, ranges[], ignore_series,
  ignore_lecture)`: scheduled lectures that would clash, with the kind
  (room, teacher, batch) and, where the caller may see it, the other
  batch and subject.
- `save_series(...)`, `end_series(id, last_day)`, `save_lecture(...)`.
- `timetable(from, to, batch, teacher, room)`.

## Tests

pgTAP: assignment checks (subject of the batch, teacher teaches it,
dates in the year, no overlap); series writes one lecture per weekday
in range; editing a series keeps past and custom lectures; room,
teacher (across branches) and batch clashes refused, back-to-back
allowed; `lecture_clashes` reports them; holidays marked and unmarked;
who can read (Admin of the other branch, teacher, student of another
batch) and write (no Academics switch, teacher, student); past year
read-only; change log rows.

## Findings

- Applied to staging 2026-12-11 (recommended option while the owner was
  away) after a rolled-back dry run with the tests; 41 pgTAP tests, all
  13 test files pass.
- Postgres regular expressions allow at most 255 repeats (`{4,292}`
  failed with "invalid repetition count"); the link check is now a
  pattern plus `length() <= 300`.
- The first assignment check let a start date after the year's end
  through when the end date was empty (only the end was compared); the
  start date is now checked against both ends of the year. A test caught
  it.
- `generate_series` on dates is cast to `timestamp` first so Postgres
  does not pick the `timestamptz` version (which would follow the
  session time zone).
- Unit 14 needs to map errors: SQLSTATE 23P01 with constraint
  `lectures_room_clash` / `lectures_teacher_clash` /
  `lectures_batch_clash` (and `teacher_assignments_no_overlap`), and the
  hints `subject_not_in_batch`, `teacher_subject`, `not_assigned`,
  `room_not_available`, `outside_year`, `lecture_times`, `lecture_past`,
  `batch_inactive`, `assignment_has_lectures`, `range_too_long`.
- Room capacity: the editor compares the room's seats with the batch's
  active enrolments (Admins can read both), so no SQL was needed.
