# Unit 33: Doubt forum

Phase 2. Depends on Unit 20 (subject pages). Flag `doubtForum`.

## Goal

Students ask doubts per batch and subject, with an optional photo; the
subject's teachers answer; the class can read the answers; Admins can hide
what should not be there.

## Decisions

- **Where:** a "Doubts" tab on the subject page (same page as Notes,
  Assignments and Quizzes) when the flag is on, and a page per doubt at
  `/{staff/content, teacher/classes, student/classroom}/doubt/[id]`.
- **Who asks:** students of the batch, for a subject of the batch. At most
  10 doubts a day per student. Text up to 2,000 characters, plus one
  optional photo or PDF (file area `doubt`).
- **Who reads:** students of the batch (their class's doubts, with the
  asker's name), the subject's assigned teachers, Admins of the branch and
  the SuperAdmin.
- **Who answers:** the subject's assigned teachers and Academics Admins.
  The student who asked can add to their own doubt (follow-up); other
  students cannot reply (answers stay from teachers).
- **Answered** = the first reply by a teacher or Admin. The list shows
  Waiting, Answered or Hidden, newest activity first; filters: All,
  Waiting for an answer, Mine (students).
- **Moderation:** Academics Admins hide a doubt or a reply with a reason
  (3 to 300 characters) and can show it again. A hidden doubt is seen only
  by staff and the student who asked (with the reason; they cannot add to
  it). A hidden reply is seen only by staff. Teachers do not hide.
- **Deleting:** the student who asked can delete their doubt until a
  teacher or Admin has replied (then it stays, for the class).
- **Telling people** (inbox and push, no email): the assigned teachers on
  a new doubt; the student on each answer; staff who answered on the
  student's follow-up.
- Past years are read-only. No editing of doubts or replies in this unit.
- Error hints: `text`, `file`, `reason`, `doubt_answered`, `feature_off`;
  P0429 for the daily limit.

## Verify when done

- pgTAP: flag off; ask (own batch and subject only, text, file once,
  teachers cannot ask, teacher told); who sees (classmate, other batch,
  unassigned teacher, other branch Admin); answer, follow-up and the
  notifications; teacher cannot hide; hide reply and doubt with reason;
  what students see then; delete rules.
- Jest: ask with a photo, filters, no Ask for staff; teacher answers;
  Admin hides with a reason; the asker sees why it is hidden.
- Live check on web as a student, teacher and Admin.

## Findings (2026-12-13)

- Migration `20261213000600_doubt_forum.sql`: `doubts`, `doubt_replies`,
  file area `doubt` (upload rule and `files_select` clause), the
  `can_see_doubt` policy helper, `ask_doubt`, `reply_doubt`,
  `delete_doubt`, `hide_doubt`, `hide_doubt_reply`, `doubt_list`,
  `doubt_detail`. pgTAP `32_doubt_forum.test.sql` (31 checks) passed on the
  first dry run; `db:test` passes for all 31 files.
- App: Doubts tab (ask with an optional photo, search, filters), doubt page
  for each role (answer, follow-up, hide or show with a reason, delete
  while unanswered). Teachers' answers have an accent edge.
- Flag `doubtForum` is now on for the demo client (`clients/demo/config.ts`,
  `seed.sql`, staging `app_settings`).
- Demo: `seed-demo.sql` part 6 (runs once): 7 doubts in 10 CBSE Morning
  Mathematics and Science, 5 answered by Rahul or Sneha (one with a
  follow-up), 2 waiting. No notifications left behind.
- Live (read only): student list and own doubt with the reply box;
  teacher can answer a waiting doubt but has no Hide; Admin sees Hide on
  the doubt and on each reply.
- Checks: Jest 67 suites / 355 tests; `npm run check` passes.
