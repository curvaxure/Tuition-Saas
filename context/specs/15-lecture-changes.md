# Unit 15: Lecture changes

## Goal

A teacher or an Admin cancels, restores or moves one upcoming lecture,
and the people it affects are told at once (inbox now, push once 12d is
done).

Split:

- **15a (backend):** `cancel_lecture`, `restore_lecture`,
  `reschedule_lecture`, `can_change_lecture`; the change log trigger
  notifies; `notify()` gets an email switch. pgTAP
  `15_lecture_changes.test.sql`.
- **15b (screens):** Cancel, Move and Restore on the teacher's lecture
  detail; Cancel and Restore in the Admin editor's "Only this lecture";
  the cancel reason shown on the student's lecture detail (already
  there since 14c).

## Decisions (taken 2026-12-11 as the recommended options while the owner was away; change any of them)

- **Who:** the lecture's own teacher, and Admins with the Academics
  switch for the branch (and the SuperAdmin). A client-wide setting
  `teachers_change_lectures` in `app_settings` turns the teacher part
  off; missing means on. Only lectures that have not started can change.
- **Cancel needs a reason** (1-300 characters); it is shown to students.
  A move may have a reason (optional).
- **Move** changes date, start, end and room (or online) of one lecture.
  The teacher and subject stay (an Admin changes those in the editor).
  It may not move into the past; clashes are refused as in Unit 13. A
  moved or cancelled lecture of a weekly rule becomes `is_custom`, so
  editing the weekly rule later leaves it alone.
- **Restore** puts a cancelled lecture back if its time and room are
  still free.
- **Who is told:** the batch's active students; the lecture's teacher
  (old and new, if an Admin changed the teacher) unless they made the
  change; and, when a teacher made it, the branch's Admins with the
  Academics switch. The person who made the change is never told.
- **Which changes notify:** cancel, restore, time, room and teacher
  changes to a lecture that had not started, from these functions or
  the Admin editor's "Only this lecture". A link-only change does not
  notify (the Join button always shows the current link). Rewriting a
  weekly rule does not notify (it deletes and writes lectures; a
  term-wide change is an announcement's job, Unit 22).
- **Channels:** inbox and push only, **no email**. A busy day could
  cancel lectures for several batches, and Resend's free plan allows 100
  emails a day; the inbox and push are where students look for this.
  `notify()` gained `p_email boolean default true`; existing callers are
  unchanged.
- **Wording** (IST, short): "Maths cancelled" / "Mon 14 Dec, 4:00 pm ·
  9 State Evening. Reason: Teacher unwell"; "Maths changed" / "Now Mon
  14 Dec, 5:00 pm · Room 2 · Rahul Deshmukh (was Mon 14 Dec, 4:00 pm) ·
  9 State Evening. Reason: …"; "Maths is on again". Tapping opens the
  lecture (students and teachers) or the batch's timetable (Admins).
- Every change is logged in `lecture_changes` (Unit 13) with the reason
  and who made it.

## Findings

- 3 Jul 2088 (the test fixtures' date) is a Saturday; tests pin the
  wording with it.
- The email-count test is limited to the test users, because staging
  holds real test notifications.
- 15b screens: a "Change this lecture" card under the teacher's lecture
  detail (Move, Cancel; Restore when cancelled), shown only for their
  own lecture before it starts and while the setting is on. The Admin
  editor's "Only this lecture" shows the same card without Move (its
  fields already move a lecture). Cancel asks for the reason in place;
  Move has date, start, end, room (or online) and an optional reason.
  Clashes come back from the database and show the Unit 14 messages.
- Checked live on staging (web phone/desktop, light/dark; Android):
  Rahul cancelled, restored and moved the Monday Maths lecture and moved
  it back; PUNE26003's inbox got the four notifications with the wording
  above. Those four staging notifications are left in place as test
  data.
- React Query passes a context object as a mutation function's second
  argument; `restoreLecture` is wrapped so only the id reaches the API.
- 35 pgTAP tests; dry run (migration and tests in one rolled-back run)
  passed before `db push`.
