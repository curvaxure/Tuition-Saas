-- Unit 17: student leave requests (ask, withdraw, decide, on leave on the sheet).
begin;
create extension if not exists pgtap with schema extensions;
select plan(42);




-- fixtures (same block in every test file)
insert into auth.users (id, aud, role, email) values
  ('10000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 't-sa@login.tuition.test'),
  ('10000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 't-ada@login.tuition.test'),
  ('10000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 't-adb@login.tuition.test'),
  ('10000000-0000-4000-8000-000000000004', 'authenticated', 'authenticated', 't-tch@login.tuition.test'),
  ('10000000-0000-4000-8000-000000000005', 'authenticated', 'authenticated', 't-stu@login.tuition.test'),
  ('10000000-0000-4000-8000-000000000006', 'authenticated', 'authenticated', 't-off@login.tuition.test');
insert into public.branches (id, code, name) values
  ('20000000-0000-4000-8000-00000000000a', 'TSTA', 'Test A'),
  ('20000000-0000-4000-8000-00000000000b', 'TSTB', 'Test B');
insert into public.profiles (id, role, username, full_name, is_active, must_change_password) values
  ('10000000-0000-4000-8000-000000000001', 'super_admin', 't-sa', 'Test SuperAdmin', true, false),
  ('10000000-0000-4000-8000-000000000002', 'admin', 't-ada', 'Test Admin A', true, false),
  ('10000000-0000-4000-8000-000000000003', 'admin', 't-adb', 'Test Admin B', true, false),
  ('10000000-0000-4000-8000-000000000004', 'teacher', 't-tch', 'Test Teacher', true, false),
  ('10000000-0000-4000-8000-000000000005', 'student', 'TSTA26001', 'Test Student', true, false),
  ('10000000-0000-4000-8000-000000000006', 'admin', 't-off', 'Test Inactive Admin', false, false);
-- The test student has given in-app consent to the current policy.
insert into public.consents (student_id, policy_version_id, method, given_by_name, relation)
  (select '10000000-0000-4000-8000-000000000005', v.id, 'app', 'Test Parent', 'mother'
   from public.policy_versions v where v.is_current);
insert into public.staff_branches (user_id, branch_id) values
  ('10000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-00000000000a'),
  ('10000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-00000000000b'),
  ('10000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-00000000000a'),
  ('10000000-0000-4000-8000-000000000006', '20000000-0000-4000-8000-00000000000a');
insert into public.admin_permissions (user_id, permission) values
  ('10000000-0000-4000-8000-000000000002', 'fees'),
  ('10000000-0000-4000-8000-000000000006', 'fees');
insert into public.academic_years (label, starts_on, ends_on)
  values ('2089-90', '2089-06-01', '2090-05-31');
-- end fixtures

-- These tests pin the rules from before centre policies (SaaS M5b):
-- teachers mark their own lectures for 48 hours, change their own
-- lectures, students ask for absence, classmates' doubts show names.
insert into public.centre_policies (attendance_marking, attendance_window_hours, student_self_absence,
                                    teacher_lecture_changes, doubts_without_names)
values ('teacher_window', 48, 'approval', 'allowed', 'off');

-- Unit 07 fixtures: Admin A also has the Academics switch (Admin B has no
-- switches); a past year; setup rows in both branches.
insert into public.admin_permissions (user_id, permission) values
  ('10000000-0000-4000-8000-000000000002', 'academics');
insert into public.academic_years (id, label, starts_on, ends_on) values
  ('40000000-0000-4000-8000-000000000001', '2088-89', '2088-06-01', '2089-05-31'),
  ('40000000-0000-4000-8000-000000000002', '2000-01', '2000-06-01', '2001-05-31');
insert into public.boards (id, name) values ('41000000-0000-4000-8000-000000000001', 'Test Board');
insert into public.mediums (id, name) values ('42000000-0000-4000-8000-000000000001', 'Test Medium');
insert into public.rooms (id, branch_id, name, capacity) values
  ('43000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-00000000000a', 'Room A1', 30),
  ('43000000-0000-4000-8000-00000000000b', '20000000-0000-4000-8000-00000000000b', 'Room B1', 30);
insert into public.classes (id, branch_id, name) values
  ('44000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-00000000000a', 'Class A'),
  ('44000000-0000-4000-8000-00000000000b', '20000000-0000-4000-8000-00000000000b', 'Class B');
insert into public.subjects (id, branch_id, name) values
  ('45000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-00000000000a', 'Maths A'),
  ('45000000-0000-4000-8000-00000000000b', '20000000-0000-4000-8000-00000000000b', 'Maths B');
insert into public.batches (id, branch_id, academic_year_id, class_id, board_id, medium_id, shift, name) values
  ('46000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-00000000000a',
   '40000000-0000-4000-8000-000000000001', '44000000-0000-4000-8000-00000000000a',
   '41000000-0000-4000-8000-000000000001', '42000000-0000-4000-8000-000000000001', 'morning', 'Batch A'),
  ('46000000-0000-4000-8000-0000000000a0', '20000000-0000-4000-8000-00000000000a',
   '40000000-0000-4000-8000-000000000002', '44000000-0000-4000-8000-00000000000a',
   '41000000-0000-4000-8000-000000000001', '42000000-0000-4000-8000-000000000001', 'morning', 'Old Batch A'),
  ('46000000-0000-4000-8000-00000000000b', '20000000-0000-4000-8000-00000000000b',
   '40000000-0000-4000-8000-000000000001', '44000000-0000-4000-8000-00000000000b',
   '41000000-0000-4000-8000-000000000001', '42000000-0000-4000-8000-000000000001', 'evening', 'Batch B');
-- end Unit 07 fixtures
insert into public.batches (id, branch_id, academic_year_id, class_id, board_id, medium_id, shift, name) values
  ('46000000-0000-4000-8000-0000000000a2', '20000000-0000-4000-8000-00000000000a',
   '40000000-0000-4000-8000-000000000001', '44000000-0000-4000-8000-00000000000a',
   '41000000-0000-4000-8000-000000000001', '42000000-0000-4000-8000-000000000001', 'evening', 'Batch A2');

-- Unit 10 fixtures: Admin A has the Accounts switch (Admin B none). A
-- teacher in both branches; a student in each branch; fresh logins for
-- create_account_rows (Supabase Auth would make these).
insert into public.admin_permissions (user_id, permission) values
  ('10000000-0000-4000-8000-000000000002', 'accounts');
insert into auth.users (id, aud, role, email, created_at) values
  ('10000000-0000-4000-8000-000000000007', 'authenticated', 'authenticated', 't-two@login.tuition.test', now()),
  ('10000000-0000-4000-8000-000000000008', 'authenticated', 'authenticated', 'tstb89001@login.tuition.test', now()),
  ('10000000-0000-4000-8000-000000000021', 'authenticated', 'authenticated', 'new.admin@login.tuition.test', now()),
  ('10000000-0000-4000-8000-000000000022', 'authenticated', 'authenticated', 'sneaky.admin@login.tuition.test', now()),
  ('10000000-0000-4000-8000-000000000023', 'authenticated', 'authenticated', 'riya.s@login.tuition.test', now()),
  ('10000000-0000-4000-8000-000000000024', 'authenticated', 'authenticated', 'kabir.m@login.tuition.test', now()),
  ('10000000-0000-4000-8000-000000000025', 'authenticated', 'authenticated', 'new.teacher@login.tuition.test', now()),
  ('10000000-0000-4000-8000-000000000026', 'authenticated', 'authenticated', 'other.name@login.tuition.test', now()),
  ('10000000-0000-4000-8000-000000000027', 'authenticated', 'authenticated', 'stu.b@login.tuition.test', now()),
  ('10000000-0000-4000-8000-000000000028', 'authenticated', 'authenticated', 'tch.b@login.tuition.test', now());
insert into public.profiles (id, role, username, full_name, is_active, must_change_password) values
  ('10000000-0000-4000-8000-000000000007', 'teacher', 't-two', 'Test Teacher Two Branches', true, false),
  ('10000000-0000-4000-8000-000000000008', 'student', 'TSTB89001', 'Test Student B', true, false);
insert into public.staff_branches (user_id, branch_id) values
  ('10000000-0000-4000-8000-000000000007', '20000000-0000-4000-8000-00000000000a'),
  ('10000000-0000-4000-8000-000000000007', '20000000-0000-4000-8000-00000000000b');
insert into public.students (id, branch_id, admission_no, parent_name) values
  ('10000000-0000-4000-8000-000000000005', '20000000-0000-4000-8000-00000000000a', 'TSTA88900', 'Test Parent'),
  ('10000000-0000-4000-8000-000000000008', '20000000-0000-4000-8000-00000000000b', 'TSTB88900', 'Test Parent B');
insert into public.enrolments (student_id, batch_id) values
  ('10000000-0000-4000-8000-000000000005', '46000000-0000-4000-8000-00000000000a'),
  ('10000000-0000-4000-8000-000000000008', '46000000-0000-4000-8000-00000000000b');
-- end Unit 10 fixtures

-- Unit 13 fixtures. Branch A: Maths A and Science A; Batch A studies
-- both, Batch A2 Maths A. Test Teacher teaches Maths A; Teacher Two
-- teaches Maths A (branch A) and Maths B (branch B). Batch B studies
-- Maths B. The old (past-year) batch studies Maths A.
insert into public.subjects (id, branch_id, name) values
  ('45000000-0000-4000-8000-0000000000ac', '20000000-0000-4000-8000-00000000000a', 'Science A');
insert into public.batch_subjects (batch_id, subject_id) values
  ('46000000-0000-4000-8000-00000000000a', '45000000-0000-4000-8000-00000000000a'),
  ('46000000-0000-4000-8000-00000000000a', '45000000-0000-4000-8000-0000000000ac'),
  ('46000000-0000-4000-8000-0000000000a2', '45000000-0000-4000-8000-00000000000a'),
  ('46000000-0000-4000-8000-00000000000b', '45000000-0000-4000-8000-00000000000b'),
  ('46000000-0000-4000-8000-0000000000a0', '45000000-0000-4000-8000-00000000000a');
insert into public.teachers (id) values
  ('10000000-0000-4000-8000-000000000004'), ('10000000-0000-4000-8000-000000000007');
insert into public.teacher_subjects (teacher_id, subject_id) values
  ('10000000-0000-4000-8000-000000000004', '45000000-0000-4000-8000-00000000000a'),
  ('10000000-0000-4000-8000-000000000007', '45000000-0000-4000-8000-00000000000a'),
  ('10000000-0000-4000-8000-000000000007', '45000000-0000-4000-8000-00000000000b');
-- Admin B has the Academics switch for branch B.
insert into public.admin_permissions (user_id, permission) values
  ('10000000-0000-4000-8000-000000000003', 'academics');
insert into public.rooms (id, branch_id, name, capacity) values
  ('43000000-0000-4000-8000-0000000000a2', '20000000-0000-4000-8000-00000000000a', 'Room A2', 20);


-- Unit 17 fixtures. A second student (Aarav) in Batch A; both enrolled
-- since 2020. Lectures written with triggers off around now():
--   LV1 Batch A, Test Teacher, started a minute ago (markable, today)
--   LV2 Batch A, Test Teacher, tomorrow
--   LV3 Batch B, Teacher Two, tomorrow (another branch)
insert into auth.users (id, aud, role, email, created_at) values
  ('10000000-0000-4000-8000-000000000031', 'authenticated', 'authenticated', 'tsta88901@login.tuition.test', now());
insert into public.profiles (id, role, username, full_name, is_active, must_change_password) values
  ('10000000-0000-4000-8000-000000000031', 'student', 'TSTA88901', 'Aarav Test', true, false);
insert into public.students (id, branch_id, admission_no, parent_name, parent_phone) values
  ('10000000-0000-4000-8000-000000000031', '20000000-0000-4000-8000-00000000000a', 'TSTA88901', 'Aarav Parent', '+91 98765 43210');
insert into public.enrolments (student_id, batch_id) values
  ('10000000-0000-4000-8000-000000000031', '46000000-0000-4000-8000-00000000000a');
insert into public.consents (student_id, policy_version_id, method, given_by_name, relation)
  (select '10000000-0000-4000-8000-000000000031', v.id, 'app', 'Aarav Parent', 'father'
   from public.policy_versions v where v.is_current);
alter table public.enrolments disable trigger user;
update public.enrolments set starts_on = '2020-01-01'
where student_id in ('10000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000031');
alter table public.enrolments enable trigger user;
alter table public.lectures disable trigger user;
insert into public.lectures (id, batch_id, branch_id, academic_year_id, subject_id, teacher_id, starts_at, ends_at, status) values
  ('48000000-0000-4000-8000-000000000011', '46000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-00000000000a',
   '40000000-0000-4000-8000-000000000001', '45000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000004',
   now() - interval '1 minute', now() + interval '59 minutes', 'scheduled'),
  ('48000000-0000-4000-8000-000000000012', '46000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-00000000000a',
   '40000000-0000-4000-8000-000000000001', '45000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000004',
   now() + interval '1 day', now() + interval '1 day 1 hour', 'scheduled'),
  ('48000000-0000-4000-8000-000000000013', '46000000-0000-4000-8000-00000000000b', '20000000-0000-4000-8000-00000000000b',
   '40000000-0000-4000-8000-000000000001', '45000000-0000-4000-8000-00000000000b', '10000000-0000-4000-8000-000000000007',
   now() + interval '1 day', now() + interval '1 day 1 hour', 'scheduled');
alter table public.lectures enable trigger user;

-- The teacher marks LV1 first: Test Student absent.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000004"}', true);
select lives_ok(
  $$ select public.save_attendance('48000000-0000-4000-8000-000000000011',
     array['10000000-0000-4000-8000-000000000005']::uuid[]) $$,
  'The teacher marks the lecture before any leave'
);
select is(
  (select count(*)::int from public.leave_requests),
  0,
  'A teacher cannot read leave requests'
);

-- Test Student asks
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000005"}', true);
select throws_ok(
  $$ select public.request_leave(public.today_ist() - 1, public.today_ist(), 'Fever') $$,
  '23514', 'Leave cannot start in the past',
  'Leave cannot start in the past'
);
select throws_ok(
  $$ select public.request_leave(public.today_ist(), public.today_ist(), ' x ') $$,
  '23514', 'Write a reason',
  'A reason is required'
);
select throws_ok(
  $$ select public.request_leave(public.today_ist(), public.today_ist() + 14, 'Long trip') $$,
  '23514', 'At most 14 days, starting within 60 days',
  'Leave is at most 14 days'
);
select throws_ok(
  $$ select public.request_leave(public.today_ist() + 61, public.today_ist() + 61, 'Far away') $$,
  '23514', 'At most 14 days, starting within 60 days',
  'Leave starts within 60 days'
);
select results_eq(
  $$ select lecture_id from public.leave_preview(public.today_ist(), public.today_ist() + 1) $$,
  $$ values ('48000000-0000-4000-8000-000000000012'::uuid) $$,
  'The preview lists the batch''s lectures that have not started'
);
select lives_ok(
  $$ select public.request_leave(public.today_ist(), public.today_ist() + 1, '  Family wedding  ') $$,
  'The student asks for two days'
);
select throws_ok(
  $$ select public.request_leave(public.today_ist() + 1, public.today_ist() + 2, 'More days') $$,
  '23514', 'You already asked for leave on these days',
  'Overlapping requests are refused'
);
select results_eq(
  $$ select reason, status, branch_id, batch_id from public.leave_requests $$,
  $$ values ('Family wedding'::text, 'pending'::text, '20000000-0000-4000-8000-00000000000a'::uuid,
             '46000000-0000-4000-8000-00000000000a'::uuid) $$,
  'The student reads their request, with branch and batch filled in'
);
select throws_ok(
  $$ insert into public.leave_requests (student_id, batch_id, from_date, to_date, reason) values
     ('10000000-0000-4000-8000-000000000005', '46000000-0000-4000-8000-00000000000a', '2088-07-01', '2088-07-01', 'Direct') $$,
  '42501', null,
  'The app cannot write leave requests directly'
);
select throws_ok(
  $$ select public.decide_leave((select id from public.leave_requests limit 1), true, 'Self approve') $$,
  'P0002', 'Request not found',
  'A student cannot decide a request'
);
select throws_ok(
  $$ select * from public.leave_request_list() $$,
  '42501', 'Not allowed',
  'A student cannot list the branch''s requests'
);

-- A student who has not finished the consent step cannot ask
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000008"}', true);
select throws_ok(
  $$ select public.request_leave(public.today_ist(), public.today_ist(), 'No consent yet') $$,
  '42501', 'Not allowed',
  'A student held at the consent step cannot ask for leave'
);

-- Aarav asks and withdraws
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000031"}', true);
select is(
  (select count(*)::int from public.leave_requests),
  0,
  'A student cannot see another student''s request'
);
select lives_ok(
  $$ select public.request_leave(public.today_ist() + 1, public.today_ist() + 1, 'Doctor visit') $$,
  'A second student asks for a day'
);
select lives_ok(
  $$ select public.withdraw_leave((select id from public.leave_requests)) $$,
  'The student withdraws a waiting request'
);
select throws_ok(
  $$ select public.withdraw_leave((select id from public.leave_requests)) $$,
  '23514', 'This request was already decided',
  'A request can be withdrawn once'
);
select lives_ok(
  $$ select public.request_leave(public.today_ist() + 1, public.today_ist() + 1, 'Doctor visit again') $$,
  'After withdrawing, the student can ask again for the same day'
);

-- Admin B (other branch)
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000003"}', true);
select is(
  (select count(*)::int from public.leave_requests),
  0,
  'An Admin of another branch sees none of the requests'
);
select is(
  (select count(*)::int from public.leave_request_list()),
  0,
  'An Admin of another branch lists none of them'
);
select throws_ok(
  $$ select public.decide_leave('00000000-0000-4000-8000-000000000000', true, 'x') $$,
  'P0002', 'Request not found',
  'An unknown request is not found'
);
reset role;

select is(
  (select count(*)::int from public.notifications
   where kind = 'leave_requested' and user_id = '10000000-0000-4000-8000-000000000002'),
  3,
  'The branch''s Academics Admin is told about each request'
);
select is(
  (select count(*)::int from public.notifications
   where kind = 'leave_requested' and user_id = '10000000-0000-4000-8000-000000000003'),
  0,
  'Admins of other branches are not told'
);

-- Admin A (Academics) decides
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002"}', true);
select results_eq(
  $$ select full_name, status, parent_name, lectures from public.leave_request_list('20000000-0000-4000-8000-00000000000a')
     order by full_name $$,
  $$ values ('Aarav Test'::text, 'pending'::text, 'Aarav Parent'::text, 1),
            ('Test Student'::text, 'pending'::text, 'Test Parent'::text, 2) $$,
  'The Admin lists waiting requests with the parent and the lectures they cover'
);
select results_eq(
  $$ select full_name, status from public.leave_request_list(null, false) $$,
  $$ values ('Aarav Test'::text, 'withdrawn'::text) $$,
  'Withdrawn requests are listed with the decided ones'
);
select throws_ok(
  $$ select public.decide_leave((select id from public.leave_requests
     where student_id = '10000000-0000-4000-8000-000000000005'), true, '  ') $$,
  '23514', 'Write a call note',
  'A call note is required'
);
select lives_ok(
  $$ select public.decide_leave((select id from public.leave_requests
     where student_id = '10000000-0000-4000-8000-000000000005'), true, 'Spoke to mother') $$,
  'The Admin approves after the call'
);
select throws_ok(
  $$ select public.decide_leave((select id from public.leave_requests
     where student_id = '10000000-0000-4000-8000-000000000005'), false, 'Changed mind') $$,
  '23514', 'This request was already decided or withdrawn',
  'A decision is final'
);
select lives_ok(
  $$ select public.decide_leave((select id from public.leave_requests
     where student_id = '10000000-0000-4000-8000-000000000031' and status = 'pending'), false, 'Spoke to father, no visit') $$,
  'The Admin rejects another request'
);
select results_eq(
  $$ select status from public.attendance
     where lecture_id = '48000000-0000-4000-8000-000000000011'
       and student_id = '10000000-0000-4000-8000-000000000005' $$,
  $$ values ('on_leave'::text) $$,
  'An absence already marked on a leave day becomes on leave'
);
select results_eq(
  $$ select full_name, status, on_leave from public.attendance_sheet('48000000-0000-4000-8000-000000000012') $$,
  $$ values ('Aarav Test'::text, null::text, false),
            ('Test Student'::text, 'on_leave'::text, true) $$,
  'The sheet shows the student on leave before marking'
);
select results_eq(
  $$ select students, on_leave from public.attendance_board(
       (select (starts_at at time zone 'Asia/Kolkata')::date from public.lectures
        where id = '48000000-0000-4000-8000-000000000012'),
       '20000000-0000-4000-8000-00000000000a')
     where lecture_id = '48000000-0000-4000-8000-000000000012' $$,
  $$ values (2, 1) $$,
  'The board counts students on leave'
);

-- The teacher cannot mark a student on leave absent
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000004"}', true);
select lives_ok(
  $$ select public.save_attendance('48000000-0000-4000-8000-000000000011',
     array['10000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000031']::uuid[]) $$,
  'A sheet that still lists the student as absent saves'
);
select results_eq(
  $$ select student_id, status from public.attendance
     where lecture_id = '48000000-0000-4000-8000-000000000011' order by status $$,
  $$ values ('10000000-0000-4000-8000-000000000031'::uuid, 'absent'::text),
            ('10000000-0000-4000-8000-000000000005'::uuid, 'on_leave'::text) $$,
  'The student on leave stays on leave'
);

-- The student sees the decision
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000005"}', true);
select results_eq(
  $$ select status, decided_at is not null from public.leave_requests $$,
  $$ values ('approved'::text, true) $$,
  'The student sees the decision'
);
select throws_ok(
  $$ select call_note from public.leave_requests $$,
  '42501', null,
  'The student cannot read the call note'
);
select results_eq(
  $$ select status from public.student_attendance('10000000-0000-4000-8000-000000000005',
     public.today_ist(), public.today_ist())
     where lecture_id = '48000000-0000-4000-8000-000000000011' $$,
  $$ values ('on_leave'::text) $$,
  'The student''s attendance shows on leave'
);
select throws_ok(
  $$ select public.withdraw_leave((select id from public.leave_requests)) $$,
  '23514', 'This request was already decided',
  'A decided request cannot be withdrawn'
);
reset role;

select results_eq(
  $$ select kind, title from public.notifications
     where user_id in ('10000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000031')
       and kind like 'leave%' order by kind $$,
  $$ values ('leave_approved'::text, 'Leave approved'::text),
            ('leave_rejected'::text, 'Leave not approved'::text) $$,
  'Each student is told the decision'
);
select is(
  (select count(*)::int from public.notifications
   where kind like 'leave%' and body like '%Spoke%'),
  0,
  'The call note is not sent to the student'
);
select is(
  (select count(*)::int from public.audit_log a
   join public.leave_requests lr on lr.id::text = a.row_id
   where a.table_name = 'leave_requests' and lr.student_id = '10000000-0000-4000-8000-000000000005'),
  2,
  'Asking and deciding are audited'
);

select * from finish();
rollback;
