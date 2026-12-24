# Unit 34: Enquiries

Phase 2. Depends on Unit 11 (admission) and Unit 23 (dashboard). Flag
`enquiries` and the Admin's Enquiries switch.

## Goal

A light lead list for the front desk: note every parent who calls or
walks in, follow up on the right day, and admit them in one tap when they
join.

## Decisions

- **Who:** Admins with the Enquiries switch for their branch, and the
  SuperAdmin (every branch, or the one picked at the top). Teachers and
  students never see enquiries.
- **Fields:** student's name and phone (required); parent's name, email,
  class (of the branch), school, notes (optional); how they heard of us
  (walk-in, phone call, website, referral, social media, newspaper or
  pamphlet, other); status New, Contacted, Trial class, Joined, Lost;
  follow-up date (open enquiries only, up to a year ahead; a new enquiry
  starts with tomorrow). Joined and Lost clear the follow-up.
- **Screen:** Admin → Enquiries (sidebar, or More on phones). Filters with
  counts: Follow up now (open, follow-up today or earlier), Open, Joined,
  Lost, All; search by name, phone, class or notes. Due follow-ups come
  first. Tapping an enquiry opens it to change, call (`tel:` link), admit
  or delete.
- **Dashboard:** "N enquiry follow-ups due" in Needs action, opening
  Enquiries.
- **Admit as student** (needs the Accounts switch too): opens Admit
  student with the student's name, parent's name, phone, email and school
  filled in; after the account is made the enquiry is linked to the new
  student and marked Joined.
- Enquiries are not tied to an academic year (no past-year lock).
  Deleting is soft. Not in this unit: a history of calls per enquiry,
  reminders by push, a board (kanban) view.
- Error hints: `enquiry_class`, `enquiry_follow_up`, `enquiry_status`,
  `enquiry_student`, `feature_off`.

## Verify when done

- pgTAP: flag off; add and the checks (phone, source, class branch,
  follow-up range, other branch); dashboard count and order; lost clears
  the follow-up; Admin without the switch, teacher, SuperAdmin; linking a
  student (same branch only); delete.
- Jest: due rule, draft checks, filters with counts, add with checks,
  Admit opens the pre-filled admission; dashboard item; admission still
  works without an enquiry.
- Live check on web.

## Findings (2026-12-13)

- Migration `20261213000700_enquiries.sql`; pgTAP `33_enquiries.test.sql`
  (20 checks) passed on the first dry run; `db:test` passes for all 32
  files.
- Flag `enquiries` now on for the demo client (`clients/demo/config.ts`,
  `seed.sql`, staging `app_settings`).
- Demo: `seed-demo.sql` part 7 (runs once): 12 enquiries in Pune and
  Kothrud with every status; several follow-ups due today or overdue;
  Aditya Kulkarni's enquiry is linked to his admission.
- Tests that render the dashboard and the admission form now mock the
  enquiry hooks.
- Live (read only, Priya at Pune): dashboard shows "4 enquiry follow-ups
  due"; Enquiries list with counts (Follow up now 4, Open 5, Joined 1,
  Lost 1), due ones first; an enquiry opens with Call and Admit as
  student; Admit fills in the student's and parent's names, phone, email
  and school (not submitted).
- Checks: Jest 68 suites / 360 tests; `npm run check` passes.
