# Unit 32: Report cards

Phase 2. Depends on Unit 31 (exams and marks) and Unit 09 (files on R2).

## Goal

After an exam's results are published, the Admin makes a report card PDF
for every student of the exam with one tap; each student downloads their
own from Me → Exams and results.

## Decisions

- **Who:** Academics Admins of the branch and the SuperAdmin make and see
  report cards; the student sees their own once results are published.
  Teachers do not see report cards (requirements: "Exams, marks, report
  cards: SuperAdmin, Admin, Student").
- **When:** only after the exam's results are published. Making them
  again replaces each PDF (the old file is soft-deleted), for example after
  a mark is corrected. Past years are read-only (SuperAdmin excepted, as
  everywhere).
- **Which students:** the exam's students: active in the batch, or with
  marks in the exam.
- **The PDF** (A4, pdf-lib, standard fonts): branch logo, name, address and
  phone; "REPORT CARD" with the exam and its dates; student, admission
  number, batch, academic year, parent; a marks table per subject (out of,
  pass marks, marks, Pass / Below pass / Absent / Not entered, class
  average); the total and percentage over the subjects with marks (as on
  the results screen); attendance in the batch this year up to the last
  day of the exam (present and late count as attended); signature lines
  for the teacher and the branch head. Marks only, no grades.
  Indian-script names (Devanagari and the others) print in Latin letters
  only until a shaped Unicode font is added (pdf-lib cannot shape them;
  `_shared/pdfText.ts`, 2026-12-30). Long names, batch, exam and subject
  names wrap inside their column and shrink if needed.
- **Telling the student:** inbox and push the first time their report card
  is made ("Report card: <exam>"), no email; not again when it is remade.
- **Storage:** a file of area `report_card` on R2
  (`<branch>/<year>/report_card/<uuid>.pdf`); `report_cards` keeps the
  file id. Opened through `sign-file-url` like every file.
- **Edge Function `make-report-card`:** `report_card_targets()` as the
  caller checks rights and returns the students; then per student (four
  at a time) `report_card_for_pdf()` → PDF → R2 → `attach_report_card()`
  (service role). A student whose PDF fails is returned in `failed`; the
  others stand. When none could be stored because R2 refused them, the
  answer is `storage_failed` (502). Up to 200 named students per call, or the whole exam.
- Error hint: `exam_not_published`.

## Verify when done

- pgTAP: not before publishing; Academics Admin for all or chosen
  students; others refused (teacher, other branch, student); the data and
  linking functions are service-role only; the PDF data (marks, class
  average, attendance); remaking replaces the file and does not notify
  again; who sees the file (student yes, other student and teacher no,
  Admin yes); past year refused.
- Jest: report total, attendance text, input, the PDF (one A4 page, odd
  characters, unreadable logo); exam page report cards section (make,
  open, read-only); student report card button.
- Deploy the function; live check: make report cards for a demo exam and
  open one as the student.

## Findings (2026-12-13)

- Migration `20261213000500_report_cards.sql`: `report_cards`, file area
  `report_card` (the `files_select` policy now has a report-card clause),
  `exam_students`, `report_card_targets`, `report_card_for_pdf`,
  `attach_report_card`, `report_card_list`; `student_exam_results` now
  also returns `report_card_file_id`. pgTAP `31_report_cards.test.sql`
  (23 checks) passes; `db:test` passes for all 30 files.
- `make-report-card` deployed to staging and added to
  `npm run functions:deploy`. `wrap` in `_shared/receipt.ts` is now
  exported for the report card (no change to receipts).
- Exam page (Academics staff, results published): "Report cards" with
  "N of M made", Make report cards / Make them again, and each student
  with Open or "Not made". A past year only lists them. Student: "Report
  card (PDF)" on each exam card that has one.
- Live (staging): made the 10 report cards of the demo Mid-term exam
  through the app (under a second each). Diya Shah's opens from R2 as a
  one-page A4 PDF with the right marks (212 / 240, 88.3%), class averages
  and attendance (85 of 88 classes). No email was queued.
- Demo: the Mid-term report cards now exist on staging (made live, not in
  `seed-demo.sql`). Unit test 1 has none, to show the "Make" state.
- Same open point as Unit 31: the deactivated test accounts still enrolled
  in 10 CBSE Morning got report cards too.
- Checks: Jest 66 suites / 350 tests; `npm run check` passes.
