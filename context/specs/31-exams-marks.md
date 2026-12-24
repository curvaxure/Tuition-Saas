# Unit 31: Exams and marks

## Goal

Admins with the Academics switch set up exams for a batch (subjects,
maximum marks, dates), teachers enter marks for the subjects they teach,
and once results are published students see their marks and a progress
chart. Marks only, no grades (requirements: "marks only, no grades").

Split:

- **31a (backend):** `exams`, `exam_subjects`, `exam_marks`;
  `save_exam`, `delete_exam`, `publish_exam_results`, `save_exam_marks`;
  reads `exam_list`, `exam_detail`, `exam_marks_sheet`,
  `student_exam_results`. pgTAP `30_exams.test.sql`.
- **31b (staff):** Exams screen (`/staff/exams`, Academics switch;
  `/teacher/exams` for teachers): list by batch with progress (marks
  entered), exam editor (name, dates, subjects with maximum and pass
  marks, date), exam page with subjects and their progress, marks sheet
  per subject (every student: marks or Absent, saved together),
  Publish results.
- **31c (student):** Me → Exams and results (`/student/me/exams`):
  published exams with each subject's marks out of the maximum, total and
  percentage, and a progress chart of the percentage per exam.

## Decisions (recommended options, owner away; change any of them)

- **Who:** Academics Admins (and the SuperAdmin) create, change, delete
  and publish exams and may enter any marks. Teachers enter marks for the
  subjects they are assigned in that batch. Admins of the branch without
  the switch, and teachers of the batch, can read. Students see their own
  marks of published exams only.
- **Exam** = batch, name (80, e.g. "Unit test 1", "Mid-term"), start and
  end dates (inside the academic year, at most 60 days long), 1-20
  subjects of the batch, each with maximum marks (1-1000), pass marks
  (0 to maximum; used later for pass rates; default 35% rounded up) and
  an optional date within the exam.
- **Marks** = from 0 to the maximum in halves, or Absent. Leaving a
  student blank means not entered yet. Marks can be changed after
  publishing (audit log keeps the history); students are told only when
  results are first published.
- **Publishing** results tells the batch's students (inbox + push, no
  email) and opens their marks. It can be done with marks missing (the
  screen warns with the count). Not undone in this unit.
- A subject cannot be removed from an exam once it has marks, and its
  maximum cannot drop below a mark already entered. Deleting an exam is
  soft and hides its marks with it.
- No grades or grade scales (the data model lists `grade_scales`, but the
  requirements say marks only; left out, asked at the end).
- Past years are read-only (as everywhere).
- Error hints: `text`, `exam_dates`, `exam_subjects`, `exam_has_marks`,
  `marks`, `exam_published` (publish twice), `not_in_batch`.
- Not in this unit: report card PDFs (Unit 32), class averages and pass
  rates per teacher (Unit 37), timetable slots for exams.

## Verify when done

- pgTAP: rights (Academics Admin, Admin B, assigned teacher, other
  subject, student), dates and subjects checks, marks range and halves,
  absent, clearing a mark, subject removal blocked with marks, maximum
  not below a mark, students see only published results and only their
  own, publish notification, past year read-only.
- Jest: exam editor, marks sheet (validation, absent, save), student
  results and chart.
- `npm run check`, `npm run db:test`; live check on web.

## Findings (2026-12-13)

- 31a: migration `20261213000400_exams.sql` (exams, exam_subjects,
  exam_marks, `can_see_exam`, save/delete/publish/marks functions and the
  list, detail, sheet and results reads). pgTAP `30_exams.test.sql`
  (39 checks) passes; `db:test` passes for every file.
- Found in the dry run: subject positions were first written as negative
  numbers, which broke the 1 to 20 check; they now count from 1.
- 31b/c: Exams in the staff sidebar (after Content) and the teacher
  sidebar (after Leave); student Me → "Exams and results". Staff list with
  a batch filter, exam editor (batch, name, dates, subjects with maximum,
  pass marks following 35% of the maximum until changed, optional date),
  exam page (subjects with entered count and average, publish with a
  warning when marks are missing, Change, Delete) and marks sheet (marks
  in halves or Absent, saves only changed rows). Students see published
  exams newest first with totals, and a percentage chart once there are
  two exams.
- `Checkbox` gained an optional `accessibilityLabel`, so each Absent box
  on the sheet is named after its student.
- Demo: `seed-demo.sql` part 5 (runs once): Pune's 10 CBSE Morning has
  Unit test 1 and the Mid-term marked and published, and Unit test 2
  next week with no marks; one student is absent for one Mid-term paper.
  No notifications are left behind.
- Open (asked at the end): the deactivated test accounts (E2E Student,
  Mail Test, Test Admit) still have active enrolments in 10 CBSE Morning,
  so the sheet lists them and says "Marks missing". The app counts
  students by enrolment everywhere (attendance too); ending those demo
  enrolments would fix it.
- Checks: Jest 65 suites / 342 tests; `npm run check` passes. Live web
  (read only): Admin list, exam page and marks sheet; teacher list;
  student results with chart and totals.
