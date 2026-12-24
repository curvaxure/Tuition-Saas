# Unit 37: Teacher performance

Phase 2. Depends on Unit 31 (exams), Unit 21 (assignments) and Unit 36
(reports). No flag.

## Goal

Let the owner and branch Admins see, per teacher, how classes are going
and whether the routine work gets done, from data the app already has.

## Decisions

- **Where:** a fifth report, "Teachers", on Staff → Reports, with the
  same Excel and PDF export. Same rights as the other reports: the
  SuperAdmin (one branch or all) and Admins with the Reports switch for
  their branch (the requirements name no switch; Reports fits the
  "Academic coordinator" preset). Teachers never see it, not even their
  own (owner's answer: teachers see only their pay summary).
- **One row per teacher and branch for a period** (default this month, at
  most a year):
  - Lectures held: not cancelled and already over.
  - Attendance marked: share of those lectures with attendance saved;
    marked same day: saved by the end of the lecture's day (India time).
  - Exam papers, average and pass rate: published papers dated in the
    period, of the batch and subject the teacher was assigned to on the
    paper's date; average is total marks over total maximum of those who
    sat; pass rate among those who sat.
  - Assignments and submitted: assignments the teacher set that were due
    in the period, and the share of expected submissions that came in
    (students enrolled in the batch on the due date). Assignments set by
    Admins are not counted for anyone.
- Figures: teachers, attendance marked same day (weighted by lectures),
  homework submitted (average over teachers with assignments).
- Not in this unit: ranking or scores, trends over time, students'
  feedback, a teacher's own view.

## Verify when done

- pgTAP: switch off, other branch, teacher (even about themselves),
  period check, the numbers (held, marked, same day, cancelled left out,
  paper results, homework, Admin's assignment left out), SuperAdmin
  across branches.
- Jest: the summary; the export call.
- Live check on staging (read only).

## Findings (2026-12-13)

- Migration `20261213001100_teacher_performance.sql`; pgTAP
  `36_teacher_performance.test.sql` (7 checks). The fixture rows are dated
  November 2026 (outside the fixture year), so the test turns the row
  checks off while inserting them. The SuperAdmin check first counted the
  staging demo teachers too; it now looks for the fixture teacher's row.
- "Marked same day" uses the first time attendance was saved for the
  lecture; correcting a sheet later does not make it late.
- Live: Priya (Pune, 1–13 Dec): 3 teachers, attendance marked same day
  100%, homework submitted 61.2% on average; no exam papers in December.
  SuperAdmin, all branches: 9 teacher rows across Aundh, Kothrud and Pune;
  the PDF export works. For July to September (query as the SuperAdmin,
  rolled back) the Pune teachers show 2 papers each with averages of
  73.9–74.5% and a 100% pass rate.
