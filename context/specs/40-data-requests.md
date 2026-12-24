# 40 Consent and data requests

Owner request (2026-12-15). Requirements doc: "Consent (DPDP)" and the
permission row "Consent records, data export, delete" (SuperAdmin all,
Admin their branch, student their own with the parent acting). In the MVP
the office does the work; self-service stays in Phase 3.

## Rules

- **Asking:** on the student's My data page (`/student/me/data`, from
  Me) the parent asks for a copy of the data, deleting the account, or
  withdrawing consent (`ask_data_request`; name of the parent, optional
  note). One open request of each kind per student. The SuperAdmin and
  the branch's Admins with the Accounts switch get a notification. The
  office can also log a request received on paper or by phone.
- **Who handles:** the SuperAdmin, or an Admin with the Accounts switch
  for their branch (`/staff/super/consent-requests`; on Admin menus with
  that switch; no branch or year picker; open and handled lists).
- **Handling** (`handle_data_request`): the card shows the student's
  consent records (`student_consents`), then
  - copy of data: "Download data" (`export-student-data` Edge Function:
    `student_data_export()` called as the user, a JSON file on R2 under
    `exports/`, link valid 10 minutes), then "Mark done";
  - delete: starts the 30-day soft delete (restore possible, then
    anonymised; fee and mark rows stay);
  - withdraw consent: every live consent gets `withdrawn_at` and the
    account is deactivated;
  - or decline with a reason the student sees.
  The student is told either way (before the account closes).
- The export is JSON (not a ZIP with files): account, student details,
  enrolments, consents, attendance, leave, fees, marks, submissions,
  quiz attempts, transfers, requests.

## Tests

- pgTAP `56_data_requests` (16).
- Jest `dataRequests.test.tsx`: office delete, decline, handled list;
  student request.
