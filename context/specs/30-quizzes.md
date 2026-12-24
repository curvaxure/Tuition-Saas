# Unit 30: Quizzes

## Goal

Teachers build a quiz for a batch and subject (multiple-choice questions
marked automatically, written questions marked by the teacher), publish
it with a closing time, and students attempt it once in the app. Behind
the client flag `quizzes`.

Split:

- **30a (backend):** `quizzes`, `quiz_questions`, `quiz_attempts`,
  `quiz_answers`; `require_quizzes`; `save_quiz`, `publish_quiz`,
  `delete_quiz`, `submit_quiz`, `grade_quiz_attempt`; reads `quiz_list`,
  `quiz_detail`, `quiz_attempt_list`, `quiz_attempt_view`. pgTAP
  `29_quizzes.test.sql`.
- **30b (staff):** Quizzes tab on the subject page (shown when the flag
  is on): list with status and counts, quiz builder (title,
  instructions, closing date and time, questions: multiple choice with
  2-6 options and the right one ticked, or written; marks each), Publish,
  Delete. Quiz page (`/teacher/classes/quiz/[id]`,
  `/staff/content/quiz/[id]`): questions with answers, students with
  scores, mark written answers, "Save and next".
- **30c (student):** Quizzes tab on the Classroom subject page and the
  quiz page (`/student/classroom/quiz/[id]`): instructions, closing time,
  the questions, Submit (asked to confirm; once only); after submitting:
  the score (or "waiting for marks"), and after the closing time the
  right answers.

## Decisions (recommended options, owner away; change any of them)

- **Who:** as assignments. Assigned teachers, Academics Admins and the
  SuperAdmin build and mark (`can_post_content`); the author while they
  teach it and Academics Admins change or delete (`can_edit_content`);
  readers as for content. Students see published quizzes of their batch
  only.
- **Quiz** = title (120), optional instructions (2000), closing date and
  time (in the future, at most a year ahead), 1-50 questions to publish.
  Draft until published; publishing tells the batch's students (inbox +
  push, no email).
- **Question** = prompt (1000), kind `mcq` (2-6 options of up to 200
  characters, exactly one right) or `written`; marks 1-100 (whole).
- **Changes:** a quiz can be changed freely until the first student
  submits. After that only the title, instructions and closing time
  change (questions are locked, so marks stay fair).
- **Attempt:** one per student, submitted in one go before the closing
  time (hard close; unlike assignments, the answers are shown after the
  close). Unanswered questions get 0. No time limit in this unit.
- **Marks:** multiple choice marked on submit. Written answers marked by
  staff from 0 to the question's marks in halves; a blank written answer
  gets 0 at once. When every written answer has marks, the attempt is
  graded (total) and the student is told (inbox + push). Marks can be
  changed; the student is told again. A quiz with only multiple choice is
  graded on submit (no notification: the student sees it at once).
- **What a student sees:** their answers and total after submitting
  (multiple-choice marks at once; written marks when given); the right
  options only after the closing time. Questions and answers are read
  only through functions (no direct table access), so the right option
  never leaks before the close.
- **Flag off:** every quiz function answers "switched off" (hint
  `feature_off`) and the tab is hidden.
- Error hints: `text`, `due`, `quiz_question`, `quiz_empty`,
  `quiz_locked` (questions after an attempt), `quiz_published` (publish
  twice), `quiz_closed`, `quiz_attempted`, `marks`.
- Not in this unit: time limits, shuffling, question banks, images in
  questions, negative marking, "To grade" on Today for quizzes, quiz
  counts on the subject list.

## Verify when done

- pgTAP: flag off, rights (assigned teacher, other teacher, Admin B,
  student), draft hidden from students, publish rules and notifications,
  submit once and before close, auto-marks, right option hidden until
  close, written marking (range, halves, completion and notification),
  questions locked after an attempt, past year read-only.
- Jest: builder (validation, save), student attempt (submit confirm,
  result), marking.
- `npm run check`, `npm run db:test`; live check on web.

## Findings (2026-12-13)

- 30a: migration `20261213000300_quizzes.sql`, pgTAP 29 (41 tests) pass;
  `db:test` all files pass. The read function is `quiz_attempt_list`
  (not `quiz_attempts`, the table's name). Table-returning plpgsql reads
  use `#variable_conflict use_column`. The SuperAdmin may write in a past
  year (as everywhere), so the past-year test uses an Academics Admin.
- Test 28 now switches off the demo branches' late-fee rules inside the
  test, so the nightly-fine count only sees its own plan.
- 30b/c: Quizzes tab on the subject page (only with the flag), quiz page
  for staff (questions with right answers, Publish with a confirm step,
  Change, Delete, students list, mark written answers, "Save marks and
  next") and for students (answer, confirm, submit once; result with
  marks per question; right answers after the close).
- Accessibility: each answer field is labelled with its question
  ("Your answer to Q2"), so a screen reader can tell them apart.
- Errors: new `quiz_empty`, `quiz_locked`, `quiz_closed`,
  `quiz_attempted`; `quiz_question` → validation, `quiz_published` →
  conflict. `errors.featureOff` and `errors.assignmentMarks` were made
  general (they named teacher pay and assignments).
- Demo: `seed-demo.sql` part 4 (runs once): Rahul's 10 CBSE Morning
  Mathematics has a closed, marked quiz (7 attempts), an open chapter test
  (5 attempts waiting for marks) and a draft; Sneha's Science has an open
  multiple-choice quiz (7 attempts, marked at once). Flag on in staging
  `app_settings` and `clients/demo/config.ts`.
- Found and fixed in the live check: the quiz header said "Missed" to a
  student who had submitted (it now hides once they have).
- Open, also true for assignments: a student who opens a subject page of
  a batch they are not in sees a loading skeleton instead of a message.
- Checks: Jest 64 suites / 337 tests; `npm run check` passes. Live web
  (read only): teacher list, quiz page, marking card; student list and
  result.
