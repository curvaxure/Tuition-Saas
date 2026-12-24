# Unit 27: Teacher leave and substitutes

## Goal

A teacher asks for leave; an Admin with the Academics switch (or the
SuperAdmin) approves or rejects it and picks a substitute for each
lecture it covers. Students and the substitute are told, and the lecture
shows the new teacher (requirements doc: "Teacher leave works the same
way, except the Admin also picks a substitute").

## Design

- **27a, backend** (`20261212000100_teacher_leave.sql`):
  - `teacher_leaves`: teacher, from/to date, reason (3-300), status
    pending / approved / rejected / withdrawn, decision note, decided
    by/at. One leave covers the teacher's lectures in every branch
    (teachers can work in several), so it has no branch column. Rules
    as for student leave: starts today or later, within 60 days, at most
    14 days, no overlap with a pending or approved leave.
  - Read: the teacher their own; the SuperAdmin all; an Admin the leaves
    of teachers who work in one of their branches.
  - `request_teacher_leave(from, to, reason)` notifies the Academics
    Admins of the teacher's branches; `withdraw_teacher_leave(id)` while
    pending; `decide_teacher_leave(id, approve, note)` (note required to
    reject) notifies the teacher (inbox, push, email). Any Academics
    Admin of one of the teacher's branches may decide; the first
    decision stands.
  - `teacher_leave_list(branch, open)`: leaves with the teacher's name,
    and how many of their lectures in that branch are covered and still
    need a substitute.
  - `teacher_leave_lectures(leave, branch)`: the leave's lectures in the
    branch (not started), with the current teacher, so the Admin can see
    which have a substitute, which are cancelled and which still need one.
  - `substitutions`: lecture (unique), original teacher, substitute,
    leave (optional), set by/at. A substitute can be set without a leave
    too (a teacher falls ill on the day).
  - `substitute_options(lecture)`: active teachers of the lecture's
    branch with flags teaches the subject / busy at that time / on
    approved leave that day.
  - `set_substitute(lecture, teacher)`: Academics in the lecture's
    branch, lecture scheduled and not started, substitute works in the
    branch, is not on approved leave that day and is free (the teacher
    clash constraint). Records the substitution, then changes the
    lecture's teacher (marked custom so weekly-slot edits leave it
    alone). The Unit 15 change trigger tells the batch's students and
    both teachers, with the reason "Substitute for <name>".
  - `remove_substitute(lecture)`: back to the original teacher.
  - `check_lecture()` accepts a lecture's substitute even though they
    have no assignment for the batch and subject.
  - Who taught is `lectures.teacher_id`, so attendance, the teacher's
    timetable and (Unit 28) pay follow the substitute.
- **27b, screens**:
  - Teacher: Me → "My leave": list with status, "Ask for leave" (dates,
    reason, preview of the lectures it covers), withdraw while waiting.
  - Admin: Leave requests gains "Students / Teachers"; the teacher view
    lists waiting or decided leaves; a leave opens its lectures with a
    "Pick substitute" list (free teachers who teach the subject first)
    and "Remove substitute"; approve or reject with a note.

## Decisions (recommended options, owner away)

- One leave per teacher across branches; each branch's Admin handles
  the substitutes for that branch's lectures.
- Approving does not cancel or move lectures by itself; the Admin picks
  substitutes or cancels lectures (Unit 15 cancel) one by one.
- No dashboard counter in this unit (the leave list shows "N need a
  substitute").

## Verify when done

- pgTAP `26_teacher_leave.test.sql`: request rules, read rules, decide
  rules and notifications, substitute rules (branch, leave, clash,
  started), lecture teacher and change row after a substitution, remove.
- Jest: teacher leave screen and Admin teacher view.
- `npm run check`, `npm run db:test`; live check on web.

## Findings (27b, 2026-12-13)

- Teacher route `/teacher/leave` sits in More on phones (the four phone
  tabs stay Today, Timetable, Classes, Me); side menu on wide screens.
- Leave requests keeps one page: a "Students / Teachers" switch above
  the lists; `?who=teachers&id=` (the link in the teacher-leave
  notification) opens the teacher view on that leave.
- The substitute list shows every teacher of the branch; on-leave and
  busy ones are listed with the reason and cannot be picked (the
  database refuses them too). A note is checked on the screen before
  rejecting, matching `decision_note_required`.
- Jest: `teacherLeave.test.tsx` (4 tests); 322 Jest tests in all.
