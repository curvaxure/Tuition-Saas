# Unit 17: Self absence (leave requests)

## Goal

A student tells the centre ahead of time that they will miss class. The
branch's Admin calls the parent, writes a short call note, and approves
or rejects. Approved: the teacher's sheet shows the student "On leave"
(locked). Both steps reach the other side by inbox and push.

Split:

- **17a (backend):** `leave_requests` table, RLS, Realtime publication,
  `request_leave`, `leave_preview`, `withdraw_leave`,
  `leave_request_list`, `decide_leave`; attendance gains `on_leave`
  (sheet, board, student list, save). pgTAP `17_leave_requests.test.sql`.
- **17b (student and sheet):** Me → Leave (`/student/me/leave`: my
  requests, withdraw) and `/student/me/leave-new` ("I will be absent":
  dates, reason, the lectures it covers). Hidden when the client flag
  `selfAbsence` is off. "On leave" on the attendance sheet (locked), the
  teacher's Today card and the Admin board. The student Home is not
  built yet (it shows "Coming soon"); its "I will be absent" button comes
  with it. Follow-up migration `…0700_leave_pages` points the decision
  notification at `/student/me/leave` and hides `call_note` from
  students (column grants).
- **17c (Admin):** `/staff/leave-requests` (master-detail: waiting /
  decided, parent phone with Call, call note, Approve / Reject, live via
  Realtime).

## Decisions (taken 2026-12-11 as the recommended options while the owner was away; change any of them)

- **Dates:** whole days, from today up to 60 days ahead, at most 14
  days in one request. Requests may not overlap another waiting or
  approved request of the same student.
- **Reason** is required (3-300 characters).
- **Who decides:** Admins of the student's branch with the Academics
  switch, and the SuperAdmin (the same people who can correct
  attendance). Other Admins of the branch can read the requests.
- **A call note is required** to approve or reject (the flow says the
  Admin calls the parent first). The note stays with the staff: the
  student's notification does not include it.
- **Decisions are final.** A student can withdraw a request only while
  it waits; after withdrawing they may ask again.
- **Notifications:** a new request goes to the branch's Academics
  Admins (inbox and push, no email). The decision goes to the student
  (inbox, push and email: the requirements list leave decisions among
  the emailed events, and they cannot be muted).
- **On leave** covers the batch's lectures on those days. Saving a
  sheet stores `on_leave` for such students whatever the sheet sent (a
  sheet saved offline before the approval may still list them absent).
  Approving turns lectures already marked **absent** in the range into
  `on_leave`; present or late marks stay (the student came).
- **Percentages:** "on leave" lectures are left out of the student's
  attendance percentage (neither attended nor missed).
- **Teachers** do not read leave requests; they see "On leave" on the
  sheet and the count on Today.
- **Realtime:** `leave_requests` is in the `supabase_realtime`
  publication; only the Admin screen subscribes (students never hold a
  Realtime subscription, invariant 9).

## Findings

- 41 pgTAP tests. The first run found that a student held at the
  consent step has a null role, and `my_role() <> 'student'` is null,
  which does not raise. The new functions use
  `is distinct from` / `coalesce(...)`; a test covers it. Older
  functions were checked: the remaining `not in` checks are followed by
  `can_see_lecture`, which is false for a null role, so they were safe;
  the two redefined here now use `coalesce` as well.
- 17c checked live on staging with a script (the browser extension was
  not connected): PUNE26003 asked for Mon 14 Dec (preview: 1 lecture),
  Priya (Academics) got the inbox item, listed it with the parent's
  phone, approved with a call note; the student saw "approved", could
  not read `call_note` (42501) and got "Leave approved" linking to
  `/student/me/leave`. Realtime delivered the insert and the withdrawal
  to the Admin, without `call_note` in the payload.
- Android: the teacher's sheet for that Monday lecture shows Ishaan Shah
  "On leave" (locked) and "1 present · 0 late · 0 absent · 1 on leave".
  The student Leave pages and the Admin screen are covered by Jest tests
  but were not yet looked at on web or Android.
- Staging data left: an approved leave for PUNE26003 on 14 Dec and a
  withdrawn one on 16 Dec, with their notifications.

