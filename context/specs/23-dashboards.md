# Unit 23: Dashboards

## Goal

The Admin's branch dashboard and the SuperAdmin's cross-branch dashboard
(ui-context.md, "Admin: Dashboard" and "SuperAdmin: Cross-branch
dashboard"): stat cards with a Month / Year trend (sparkline and change
vs the previous period), a fee collection chart, "Needs action", and
today's lectures; for the SuperAdmin a branch comparison table.

Split:

- **23a (backend):** `monthly_stats` (one row per branch and month,
  filled nightly by pg_cron and back-filled for the current academic
  year), `dashboard_overview(p_branch)` (today, live) and
  `dashboard_trend(p_branch, 'month' | 'year')`. pgTAP
  `24_dashboard.test.sql`.
- **23b (screens):** `/staff` (Dashboard): Month / Year toggle, four stat
  cards, collection chart, Needs action, today's lectures (from
  `attendance_board`), and for the SuperAdmin with "All branches" the
  branch comparison table.

## Decisions (taken 2026-12-11 as the recommended options while the owner was away; change any of them)

- **Cards:** Students (with a place in the branch today), Attendance
  today (present or late out of marked), Collected this month, Dues now
  (what is owed today: installments due minus credits, paid-ahead plans
  count as zero). Fee cards only with the Fees switch (the numbers are
  not sent otherwise).
- **Trends** come from `monthly_stats`: Month = the last 7 months; Year =
  the last 5 academic years (students and dues at the year's last month,
  attendance the average of its months, collected the sum). The change
  compares the live value with the previous month (or year).
- **Dues history** cannot be rebuilt for months before this unit: those
  months have no dues point. Snapshots keep dues from now on.
- **Needs action:** leave requests to decide, students with overdue fees
  (Fees switch), lectures that ended today without attendance, teacher
  posts waiting (Announcements switch). "Lectures without a teacher" from
  the mockup is left out: the MVP has no teacher leave, so there is
  nothing to count.
- Snapshot job: 00:10 IST every night (`snapshot-monthly-stats`); on the
  1st it also closes the month that ended.

## Findings

- 23a: 24 pgTAP tests passed in the first dry run (with 01_schema). The
  full run then caught `23_announcements` counting staging's real
  "waiting for approval" notifications from the Unit 22 live check; it
  now counts test users' rows only.
- 23b: `src/features/dashboard/` (DashboardScreen, stats, queries),
  `src/components/charts/` (StatCard, Sparkline, TrendBarChart),
  `src/services/dashboardApi.ts`, route `app/staff/index.tsx`. Today's
  numbers refresh every minute.
- Year mode: Attendance and Collected come from last night's snapshot;
  Students and Dues are live in both modes.
- **All branches:** attendance (today and in trends) is the plain mean of
  the branches, not weighted by students. Good enough for 4-10 branches
  of similar size; weighting needs present/marked counts from the
  database.
- Chart colour: `--chart-mark`. The dataviz validator passes it in light
  mode; in dark mode (`#FFDA08`) it is outside the lightness band meant
  for multi-colour palettes, but contrast passes and there is one series,
  so it stays (it is the design system's token).
- The chart has hover / press readout and a "Show as table" view.
- Live check on web (staging): Priya (Pune Central) and the SuperAdmin
  (all branches, with the branch table); Month and Year; phone and
  desktop, light and dark; no sideways scroll, no page errors. Not checked
  on Android (the emulator is signed in as a student).

## Metrics per role (owner request 2026-12-14)

| Role | Home shows |
| --- | --- |
| SuperAdmin (all branches) | Students; attendance (month or year, and today); collected; dues and overdue students; fee trend; needs action; branch comparison; today's lectures |
| Admin (their branch) | The same without the branch comparison; money cards only with the Fees switch |
| Teacher (Today) | Lectures today; attendance to mark; answers to grade; today's lectures; the to-grade list |
| Student (Home) | Attendance this year; assignments to turn in; today's lectures; due soon; latest updates; "I will be absent". Never any fee information |

Student Home is `src/features/home/StudentHomeScreen.tsx`; "to turn in"
comes from `my_due_work()` (not turned in and not closed).

## Timetable calendar

All timetables (Admin, teacher, student) are a month calendar with the
picked day's lectures below (`TimetableWeek`): dots per lecture on
phones, subject and time in the cells on wider screens.
