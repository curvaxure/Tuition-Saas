# Unit 21: Assignments

## Goal

Teachers set homework for a batch and subject; students upload their
answers (photos or files); teachers grade with marks and a reply. Both
steps reach the other side by inbox and push.

Split:

- **21a (backend):** `assignments`, `submissions`, `submission_files`;
  file area `submission`; `save_assignment`, `delete_assignment`,
  `submit_assignment`, `grade_submission`, `assignment_list`,
  `assignment_detail`, `grading_queue`, `my_submission`, `to_grade`;
  `content_subjects` counts assignments. pgTAP `22_assignments.test.sql`.
- **21b (staff):** Assignments tab on the subject page (add, change,
  delete) and the assignment page with the grading queue
  (`/teacher/classes/assignment/[id]`, `/staff/content/assignment/[id]`):
  answers with their files, marks and reply, next student. "To grade"
  on the teacher's Today.
- **21c (student):** Assignments tab on the Classroom subject page and
  the assignment page (`/student/classroom/assignment/[id]`): worksheet,
  due time, upload answer (photos or files, up to 5), status, marks and
  reply.

## Decisions (taken 2026-12-11 as the recommended options while the owner was away; change any of them)

- **Who sets and grades:** the same people who post content
  (`can_post_content`: assigned teachers, Academics Admins, the
  SuperAdmin). Who changes or deletes an assignment: its author while
  they teach it, and Academics Admins. Readers as for content; a
  submission is seen by its student and the staff who can read the
  assignment, never by other students.
- **Assignment** = title, optional instructions (4000 characters), due
  date and time (a new one cannot be due in the past; at most a year
  ahead), marks out of 1-1000 (required), optional worksheet file.
  Marks out of cannot drop below a grade already given.
- **Answer** = 1-5 files (photos, PDF, Word, …; 10 MB each, the usual
  checks) and an optional note (500 characters). One answer per student;
  it can be replaced until it is graded. After the due time it is still
  accepted and shown as late, unless the teacher set a close date.
  Replaced files are soft-deleted.
- **Late turn-ins** (owner decision 2026-12-14, Teams-style): the teacher
  picks Allowed (no close date), Until a close date (at the due time of
  day), or Not allowed (closes at the due time). After the close date a
  student cannot turn in, undo turn in or remove files; grading goes on.
- **Undo turn in** (owner decision 2026-12-14): until graded and before
  the close date, the answer goes back to the student as a draft. A file
  removed before turning in is deleted at once (remove_answer_file). A
  draft still left at the due time is turned in automatically as it
  stands, counted on time, and the student is told. It happens at the
  exact due time for whoever has it open or opens it later (the app calls
  settle_assignment); the pg_cron job every 5 minutes (turn_in_due_drafts)
  is the backup. A draft with no files stays a draft.
- **Grade** = marks from 0 to the maximum in halves, optional reply
  (1000 characters). A grade can be changed (by any grader); the student
  is told each time.
- **Notifications:** new assignment → every active student of the batch
  (inbox + push, no email: student logins have no real email); graded →
  the student. They open `/student/classroom/assignment/<id>`.
- **Deleting** an assignment is soft; its answers stay in the database
  for the record but are hidden with it. A student still sees their own
  uploaded files (they are the uploader).
- Error hints: `marks`, `due`, `files` (one to five), `graded` (answer
  already graded), plus the content ones (`text`, `file`).
- Not in this unit: quizzes (Phase 2), plagiarism checks, rubrics, group
  work, reminders before the due time.

## Findings

- 21a: dry run with the four test files that touch `files` (lesson from
  Unit 20): 37 of 39 passed first time. Both failures were the test: a
  fixture student without consent is refused by the gate before the
  file check runs; and a student keeps seeing their own uploads after
  an assignment is deleted (intended). Fixed in the test.
- 21b/c: due time is a half-hour list from 6 am to 11:30 pm IST (default
  a week ahead, 8 pm; marks out of 10 by default). After saving a grade
  the next waiting answer opens ("Save and next").
- 21b/c: i18next's `t` cannot be passed as a typed parameter (the type
  instantiation is too deep for tsc); helpers return plain strings
  (`dueWhen`) or are small components that call `useTranslation`.
- 21b/c checked on web (phone, tablet, desktop; light and dark; no
  sideways scroll) end to end: Rahul set "Worksheet 1 (test)", Ishaan
  (PUNE26003) got the notification, uploaded a PDF with a note, Rahul saw
  "To grade (1)" on Today, graded 8.5/10 with a reply, and Ishaan saw the
  grade, the reply and a second notification. Android: Ishaan's
  assignment list and graded assignment page. Staging keeps this test
  assignment and answer (Mathematics, 9 State Evening).
