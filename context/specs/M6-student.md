# Unit M6 (student): design pass part 2, student screens

Design pass part 2, student area. Branch `feat/saas-design-student` off
`feat/saas-build`. Owner request (2026-12-24): every screen "pixel
perfect" to the SaaS design canvas
(https://claude.ai/artifact/4bPGfKZBPHcmhpJgX7f7fK, copied in
`design/canvas/`). Built on the redone UI kit, app shell and shared pages
of design pass part 1. Boards compared by reading their HTML and
`shared.css` (no browser could run here).

## Scope

Phone boards S-Home, S-Timetable, S-Lecture, S-Classroom, S-Subject,
S-Chapter, S-Assignment, S-Quiz, S-Doubt, S-DoubtNew, S-Updates, S-Me,
S-Profile, S-Attendance, S-Exams, S-Fees, S-Receipt, S-Leave,
S-LeaveNew, S-MyData, S-SwitchChild; web boards W-S-Home, W-S-Timetable,
W-S-Classroom, W-S-Doubts, W-S-DoubtNew, W-S-Updates, W-S-Exams, W-S-Me,
W-S-Receipt. Not in scope: S-Chats (chat module), notifications and
settings (shared pages).

## Rules

- Kit components (`src/components/ui`) and tailwind tokens only; no raw
  colours and no arbitrary values. The kit, the shell, `navConfig.ts` and
  `app/_layout.tsx` were not changed.
- Student screens that used to share a screen with staff now have their
  own student screen where the canvas differs; the shared screens stay as
  they were for the other roles.
- Copy in `locales/en.json` under each feature's group (new group
  `studentMe` for the Me page).
- Data hooks, permissions, validation and navigation kept; no backend
  change.

## Building blocks (`src/features/student/parts.tsx`)

Local components drawn to the canvas classes, used across the student
screens: `StudentBody` (`.scroll` / web `.main`), `PageHeader` (`.top`
with back), `Eyebrow`, `SectionHead` (`.sec`), `TextLink` (`.link`),
`CardHead` (`.ph`), `SubjectTile` (`.subj`), `TimeColumn`, `StatTile`,
`StickyBar` (`.sticky`), `SubjectHero` (`.banner`), `Ring` (`.ring`),
`SubjectBar`, `Fab` (`.fab`), `TableHead` / `TableCell` / `SimpleTable`
(`.tbl`). Also `lectures.tsx` (lecture cards and status), `updates.ts`
(who posted, icons) and `subjectIcon()` in `src/components/SubjectArt.tsx`.

## What changed per screen

- **Home (S-Home, W-S-Home):** greeting, stat tiles, today's lectures
  with status and Join, work due rows, updates card, "I will be absent"
  sheet (`AbsentSheet.tsx`); wide: tiles in a row and two columns.
- **Timetable (S-Timetable, W-S-Timetable):** day strip and lecture
  cards; wide: week grid (`WeekGrid.tsx`).
- **Lecture (S-Lecture):** subject banner, teacher, room and time rows
  with status, shared items, absent bar.
- **Classroom, Subject, Chapter (S-Classroom, S-Subject, S-Chapter,
  W-S-Classroom):** subject cards; subject banner with chapter chips and
  grouped items; wide: list beside the subject.
- **Doubts (S-Doubt, S-DoubtNew, W-S-Doubts, W-S-DoubtNew):** bubbles and
  reply bar; ask form; wide: list beside the thread.
- **Assignment (S-Assignment):** header, instructions, upload card with
  Turn in bar, submitted card and the teacher's reply.
- **Quiz (S-Quiz):** one question at a time, progress bar, lettered
  option cards, Skip and Next bar; score and answers after.
- **Updates (S-Updates, W-S-Updates):** filter chips and post cards;
  wide: reading column.
- **My attendance (S-Attendance):** period switch, yellow ring card,
  subject bars, lecture rows.
- **Exams and results (S-Exams, W-S-Exams):** phone: "Your progress"
  card (percent over each bar, latest in ink), then each exam as an
  eyebrow with percent and "Published", subject rows with marks and
  percent, the yellow-tint Total row, Report card (PDF). Wide: "Marks
  only, no grades" under the title, the Marks table (exam, a column per
  subject, total, report card link or "Marks coming in"), then the
  progress card ("Percent in each test", pale bars, latest full yellow).
  Year chips kept when more than one year has started.
- **My fees (S-Fees):** summary card (year and batch, fee / paid /
  balance in three columns, yellow bar, next due), Installments rows
  with status, Receipts rows (receipt number, date, mode, amount, "View
  PDF") that open the new receipt page, refunds and office messages as
  rows, the yellow-tint "Pay at the front desk" note.
- **Receipt (S-Receipt, W-S-Receipt), new route
  `app/student/me/receipt/[id].tsx`:** dashed slip (centre, receipt
  number, date, student, for, mode with reference, received by, amount),
  Save PDF and Share (phone) or Print (web).
- **Leave (S-Leave):** intro, cards (date as "Fri, 20 Dec" or a range,
  status, reason, calm hint, ghost Withdraw with confirm), yellow "I will
  be absent" button at the foot.
- **I will be absent (S-LeaveNew):** "Which day?" chips (Today,
  Tomorrow, the day after, Other days with From / To), lectures you'll
  miss as rows, reason chips (Not well, Family, School exam, Other) that
  fill the Details field, Send request in the bottom bar, then the
  "Request sent" page with "See my requests".
- **My data (S-MyData):** consent card with a green shield tile, "Ask the
  office" radio cards (picked: ink edge on yellow tint), Parent's name,
  Send request (red for delete or withdraw), the parent note; earlier
  requests listed under it.
- **My profile (S-Profile), new `StudentProfileScreen`:** photo with an
  ink camera button for photo options, name and "Student", Studies and
  Parent or guardian rows, personal details, who to ask for changes.
- **Me (S-Me, W-S-Me), new `StudentMeScreen`:** phone: identity card
  (photo, name, batch and branch, admission number), rows with a line
  each ("92% this year", "Unit test 2 · 84%", hints), then profile, my
  data, settings. Wide: identity card and a section list on the left
  (picked row on yellow tint), the section on the right: attendance
  tiles (this year, absent, late) and the By subject table, exams, leave
  with "I will be absent", fees summary and installments, latest
  updates, profile rows, my data rows.
- **QuizScreen:** the marks field's `max-w-[240px]` is now
  `max-w-search`.

## Decisions

- Student-only screens instead of changing shared ones (profile, Me),
  so the teacher, office and parent passes are not affected.
- Exams on wide also appear as a Me section because the student side nav
  has no Exams entry (the canvas side nav has one; `navConfig.ts` is not
  this pass's).
- The receipt page is built from the student's own fees read
  (`student_fees`), because `child_receipt` is parent-only and the
  database is not this pass's.
- Leave reasons: a quick reason fills the Details field (still
  required, at least 3 letters), so one reason text goes to the server as
  before.
- The profile photo is 72 px (`size="lg"`) rather than the board's 96
  px, because the kit's Avatar draws initials small at other sizes.

## Gaps (canvas shows, app has no data or feature)

- Leave: lecture counts per request ("2 lectures"), and choosing single
  lectures to miss (leave is by whole days).
- My data: "Fix something wrong" (no such request kind); the board's
  free note field is dropped (requests send an empty note).
- Receipt: branch name and phone, admission number, and "A copy was
  emailed to …" (not in the student's fees read).
- Profile: the student's subjects list.
- Exams: per-exam dates are no longer shown (the board has none).
- S-SwitchChild is the shell's account switcher
  (`src/features/shell/AccountSwitcher.tsx`), owned by the shell pass;
  not changed here.
- The receipt number is not in monospace in the fees list (ListItem
  titles have one style).

## Not checked

- Nothing was seen in a browser or on a device: 360, 768 and 1280 px, in
  light and dark, are still to be looked at.
- The web Print action and the phone Share sheet on the receipt page.
