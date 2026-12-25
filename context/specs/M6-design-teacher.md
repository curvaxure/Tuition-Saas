# Unit M6 (teacher): design pass part 2, teacher screens to the canvas

Design pass part 2, teacher area. Branch `feat/saas-design-teacher` off
`feat/saas-build`. Owner request (2026-12-24): every screen "pixel
perfect" to the SaaS design canvas (`design/canvas/T-*.dc.html` and
`W-T-*.dc.html`, stylesheet `design/canvas/shared.css`). Built on the
redone UI kit and app shell (design pass part 1). The owner gave full
autonomy, so every choice below was taken as the recommended option.

## Goal

Every teacher board (`T-*`, `W-T-*`) matched on phone and web with the
kit and tokens of part 1, add / change / delete kept inside the screen
where the item lives, no data or database change.

## Rules

- Kit components and tailwind tokens only; no raw colours or arbitrary
  values. No new tailwind tokens were needed.
- `src/components/ui/*`, `src/features/shell/*`, `navConfig.ts` and
  `app/_layout.tsx` were not touched (another pass owns them).
- Add/view/edit/delete stays inside the screen where the item lives.
- Data hooks, permissions, validation and navigation are unchanged; no
  database or Edge Function change. New lists are built from the existing
  per-class functions.

## Shared teacher parts (`src/features/teacher/`)

- `parts.tsx`: `TeacherPage` (canvas `.scroll` / `.main`), `Eyebrow`,
  `LinkText`, `PanelCard` (`.card` with a `.ph` head), `SubjectSquare`
  (`.subj`, 36/40/44), `TimeColumn`, `MiniStat`, `WideStat`, `TwoColumns`
  (`.md`, 380 side column), `BackRow` (`.top` with `.back` inside the
  body), `StickyBar` (`.sticky`), `CountTile` (`.grid3` / `.g4` count
  cards), `DeleteRow` (red `.row` that asks in place, the canvas delete
  sheet), `Fab` (`.fab`).
- `queries.ts`: `useTeacherDoubts`, `useLecturesWithoutNotes`,
  `useTeacherAssignments`, `useTeacherQuizzes` (one query per class the
  teacher teaches, sharing the per-class cache keys).

## Screens

- **Today** (T-Today, W-T-Today): greeting, stat tiles, the lecture that
  needs the teacher now, later and done lectures, still to mark, to grade
  rows; web stats and two columns with Next, Done and Doubts waiting.
- **Doubts** (T-Doubts, W-T-Doubts): new page `app/teacher/doubts.tsx`,
  every doubt across the teacher's classes, Waiting / Answered; wide
  screens show the open doubt with its answer box beside the list.
- **Timetable** (T-Timetable, W-T-Timetable): week grid of the teacher's
  lectures moved a week at a time with This week totals; Month keeps the
  calendar.
- **Lecture** (T-Lecture): subject banner, room and meeting rows, class
  note, Cancel / Reschedule side by side, Mark attendance in the foot bar.
- **Classes, class page, chapter** (T-Classes, W-T-Classes, T-Subject,
  T-Chapter): class cards in two columns; the class page with banner,
  type chips, content grouped by type with + Add and in-place editors,
  video cards, and the Assignments, Quizzes and Doubts tabs.
- **Assignment answers and grading** (T-Submissions, T-Grade,
  W-T-Submissions, W-T-Grade): `TeacherAssignmentScreen` at
  `/teacher/classes/assignment/[id]`. Count tiles (web: tinted, with To
  grade), To grade / Graded / Missing, rows with avatar and turned-in
  time or marks; grading one answer in place (phone: full page; web: list
  beside the grading panel) with the answer files on a warm-grey card,
  − / + round buttons, quick marks, reply, Save and next, Previous.
  Details card and Actions: Edit assignment (editor in place) and Delete
  assignment (asks first, then goes back).
- **Quiz page** (T-QuizResults, W-T-QuizResults): `TeacherQuizScreen` at
  `/teacher/classes/quiz/[id]`. Published: Took it, Average, To mark
  (web adds Not taken), the yellow "N written answers to mark" card that
  opens the first one, Scores (score, "6 + ? / 10" while written answers
  wait, Not taken), marking in place, Actions (Edit quiz, Delete quiz).
  Draft: questions preview with a Publish to {batch} card (asks first).
- **Assignments and Quizzes across classes** (T-Assignments,
  W-T-Assignments, T-Quizzes, W-T-Quizzes): new pages
  `app/teacher/assignments.tsx` and `app/teacher/quizzes.tsx`: count,
  search, one row per item (phone `.row`; web columns title, subject,
  batch, due), opening the item page; Add (phone `.fab`, web header
  button) asks for the class with chips, then opens the existing editor
  in place.
- **Announcements** (T-Announcements, W-T-Announce): the composer is
  always open on top (heading, title, message, the teacher's batches as
  chips under "To", Send for approval with its icon); Your posts as cards
  (web: the Sent card in the side column) with status and the office's
  reason for one sent back; published posts from the centre stay below
  under "From your centre".
- **Exams and marks** (T-Exams, W-T-Marks): `TeacherExamsScreen`: exams
  of the teacher's batches → Your subjects (only the subjects they may
  see) → the marks sheet: entered count and average with a yellow bar,
  rows with roll number, name, a compact 44 px marks box and Absent;
  Save marks in the foot bar (web: large button in the side column).
- **Leave** (T-Leave, T-LeaveNew, W-T-Leave): days of leave taken this
  year on the yellow card, request cards (web: My requests rows), Ask for
  leave on its own page from the yellow foot button (web: the form open in
  the main column) with Lectures you'll miss as subject rows and the
  office note; withdraw while waiting stays.
- **My pay** (T-Pay, W-T-Pay): the month in progress on the yellow card
  (amount, lectures, time, rate), Months rows (lectures · time · amount,
  Paid / left / Not final yet), how pay is worked out (web: side card);
  opening a month keeps the detail with payouts and lectures.
- **New and change assignment** (T-AssignmentNew, W-T-AssignmentNew):
  `AssignmentEditor.tsx` (moved out of `AssignmentsTab.tsx`, still
  exported from it, so every caller is unchanged). Head with the title
  and "9A · Maths"; Title, Instructions; the flat file card (file row
  with "PDF · 420 KB" and an X, then "Attach a file"); Due and At side by
  side, Marks out of (and the close date when late answers run until a
  date); "Give to" with the class chip; the "Take late answers" switch
  with Any time / Until a date; Delete assignment as a red row that asks
  in place; the foot Cancel and yellow Post (Save when changing). Web:
  an "Assignment" card beside a 380 px "Settings" card, buttons on the
  right.
- **New and change quiz** (T-QuizNew, W-T-QuizNew): `QuizEditor.tsx`
  (moved out of `QuizzesTab.tsx`, still exported from it). Title,
  Instructions, Closes and At; "Questions · N" as canvas cards (cap line
  "Q1 · Multiple choice · 1 mark", the question in bold, the options with
  the right one filled, two columns on web); the pencil opens one in
  place with move, remove and Done (Done checks it first); a new quiz
  starts with question 1 open, a failed save opens the first question
  with a mistake. Two outline buttons Multiple choice / Written; the foot
  Save draft and "Publish to 9A" (asks first, then saves and publishes);
  a published quiz shows Cancel and Save. Web: the questions under the
  "Quiz" card, a "Summary" card (questions, total marks) beside them.
- **Note page** (T-ContentItem, W-T-ContentItem): `TeacherNoteEditor.tsx`,
  opened in place on the class page (the class content steps aside until
  it is saved or closed). Back row with the title and "Note · 9A ·
  Maths", the file large on a warm-grey card (200 high, 260 on web), Title,
  Description, "Shared with" the class, Replace file and Delete note rows;
  a new note starts with "Attach a file". Web: file on the left, Note and
  More cards on the right.
- **Form parts** (`src/features/teacher/formParts.tsx`): `FormHead`,
  `FieldPair` / `FieldHalf` (.grid2), `FieldLabel`, `FormSection` (web
  card with a heading, phone bare), `FormColumns` (.md), `FormFoot`
  (phone .sticky pair, web right-aligned), `AttachCard` (file row and
  "Attach a file" with upload progress, errors and retry), `fileLine`.
  `DeleteRow` takes `divider`.
- **Quiz editor**: the arbitrary widths in `QuizzesTab` and `QuizScreen`
  are now tokens (`tablet:w-preview`, `tablet:w-64`).

## Decisions

- Pages opened from a list (class page, lecture, assignment, quiz) set the
  shell's top bar with `usePageHead` (the lead's `useShellHeader`): the
  page title, the line under it and a back arrow, no tab bar on phones.
  States opened in place inside a page (a form, a pay month, the exams
  drill-down, Ask for leave, the note page) keep the in-body `BackRow`,
  whose back closes the state.
- The canvas delete sheets / dialogs are drawn as an in-place question
  with Keep and a filled red Delete (no new kit dialog).
- The grading marks stay a typed field between the − / + buttons (the
  canvas shows a 44 px number) so half marks can be typed.
- Teacher Announcements keep the centre's published posts below the
  teacher's own (the canvas shows only the teacher's posts), so teachers
  still read office notices.
- Leave shows days taken, not days left: there is no leave allowance
  setting.
- The exams sheet saves straight to the office as before (no draft state);
  the canvas Save draft / Send to office pair is one Save marks button.

- The canvas .sticky foot is drawn at the end of the form, not pinned to
  the screen: the forms sit in place inside list pages that already
  scroll, and pinning would cover the list under them.
- "Give to" / "Shared with" show the one class chip: an assignment or
  note belongs to one batch and subject; giving to several batches is a
  gap below.
- "Notify students now" is not a switch: posting always tells the batch,
  said in one line under the settings.
- Quiz "Opens" and "Time limit" are Closes and At (the app has a closing
  time, no opening time or limit).
- "Publish to 9A" in the editor asks first, like the quiz page, then saves
  and publishes in one go.
- The teacher note page is its own component (`TeacherNoteEditor`); the
  office's `NoteEditor` in `editors.tsx` stays as it was (office scope),
  both using the same save and delete calls.
- The assignment and quiz editors keep their props; `batchName` and
  `subjectName` are optional (the class page shows them in its banner).

## Gaps (canvas shows, app has no data or feature)

- Navigation: the lead added Doubts to the phone tabs and Assignments and
  Quizzes to the web side nav and Me (`12322a9`). "Grading" in the canvas
  side nav has no page of its own.
- T-Me is the shell's Me page (`src/features/shell/MoreScreen.tsx`), not
  redone here.
- Assignment: Remind missing students, Close for answers, draft
  assignments, Give to several batches, option switches.
- Quiz: Hardest question (no per-question stats), Close now, time limit
  and opening time, Excel export of scores, time taken.
- Content item: Seen by (no view tracking), Shared with several batches,
  Hide from students, restore within 30 days (delete is final).
- New assignment: Save draft (no draft assignments), Give to several
  batches, Notify students now switch.
- New quiz: opening time, time limit, Students count in Summary.
- Leave: days left (no allowance), leave type chips.
- Exams: the staff `ExamsScreen` sheet still has `min-w-[140px]` (office
  scope; the teacher sheet is separate).

## Verify when done

- Jest: `assignmentEditor.test.tsx` (post with a file, late answers off
  closes at the due time, change and delete after asking),
  `quizzes.test.tsx` (question checks open the question, Written adds
  and opens one, the first closes to its card, draft saved),
  `teacherNoteEditor.test.tsx` (file needed, file shown large, save,
  delete after asking), and the earlier teacher tests.
- Phone 360-414, tablet 768-1024, desktop 1280: nothing cut off, no
  sideways scroll, touch targets 48 px; light and dark.
- `npm run check` passes; code map rerun.

## Findings

### Not checked

- No browser or device ran in this session: the screens were compared by
  reading the board HTML/CSS, not by eye, at 360, 768 and 1280 px, light
  and dark.
- The attendance test (`attendance.test.tsx`) was seen to fail once under
  load and pass on every rerun; it was not changed here.
