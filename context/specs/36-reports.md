# Unit 36: Reports and export

Phase 2. Depends on Unit 23 (dashboard) and Unit 31 (exams). No flag; the
Admin's Reports switch.

## Goal

Four reports a branch actually uses, on screen and as Excel or PDF files
to send to the owner or the accountant.

## Decisions

- **Who:** the SuperAdmin (the branch picked at the top, or all branches
  with a Branch column) and Admins with the Reports switch (their
  branch). Fee collection and Dues also need the Fees switch; without it
  they are not offered. Teachers and students: no.
- **Reports:**
  - Fee collection (a period): each payment and reversal with date,
    receipt, student, batch, mode, reference, amount and who received it.
    Figures: collected (net), payments, reversals, per mode.
  - Dues (the year picked at the top): students who still owe, with
    parent phone, fee, paid, due now, balance, days overdue; most due
    first. Figures: students, due now, balance, overdue.
  - Attendance (a period): per student and batch, lectures marked,
    present, late, absent, attended % (late counts as attended).
    Figures: students, attended % (weighted by lectures), below 75%.
  - Class performance (the year at the top): per published exam and
    subject, out of, sat, absent, average, highest and lowest (as % of
    the maximum), pass rate. Figures: papers, average and pass rate
    (weighted by who sat).
- **Period:** From and To, this month by default, at most a year, not
  backwards (hint `report_range`, also checked in SQL).
- **Screen:** Staff → Reports (SuperAdmin phone tab; Admins under More).
  Report chips, the period or the year, figures, Download Excel and
  Download PDF, then a table (first 200 rows; up to 5000 read).
- **Export:** the `export-report` Edge Function calls the same SQL report
  function as the user (same rights), builds the file (SheetJS for
  Excel, pdf-lib landscape A4 with the header repeated and page numbers,
  totals row for money reports), writes it to R2 under
  `exports/<user>/` and returns a 10-minute download link. Exports are not
  kept as file rows.
- Not in this unit: charts, scheduled or emailed reports, the daily
  collection report per Admin as its own screen (fee collection for one
  day covers it), teacher performance (Unit 37).

## Verify when done

- pgTAP: switch off, other branch, all branches, period checks, each
  report's numbers, Reports without Fees, SuperAdmin across branches,
  teacher, student.
- Jest: export module (input, call, cells, totals, PDF pages); screen
  (figures, export call, year report, money reports hidden, no switch);
  summaries; nav (Reports under More for an Admin).
- Live check on staging (read only).

## Findings (2026-12-13)

- Migration `20261213001000_reports.sql`; pgTAP `35_reports.test.sql`
  (16 checks) passed on the first dry run.
- The SheetJS CDN import is refused by the Supabase bundler ("Cannot
  import from cdn.sheetjs.com"); the function uses `npm:xlsx@0.18.5`. Its
  known advisories (prototype pollution, ReDoS) are in reading files;
  this function only writes them.
- PostgREST returns at most 1000 rows a call: the screen and the export
  read in pages.
- Live (Priya, Pune): fee collection for 1–13 Dec shows the live-check
  payments and their reversal (net ₹5,000); Excel (`PK` zip) and PDF
  downloads work with the right names; Dues, Attendance and Class
  performance show the demo data. As the SuperAdmin, all branches add
  the Branch column (37 students, 94.0% attended) and the Excel export
  works. A reversal showed "₹-2,500"; now "-₹2,500".
- Open for the owner: an R2 lifecycle rule to delete `exports/` after a
  day (set in the Cloudflare dashboard). Exports are not written to the
  audit log (it records changes only).
