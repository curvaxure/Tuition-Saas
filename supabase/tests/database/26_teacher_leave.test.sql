-- Unit 27a: teacher leave and substitutes.
begin;
create extension if not exists pgtap with schema extensions;
select plan(33);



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

-- Unit 27 fixtures. Test Teacher teaches Maths A to Batch A, Teacher
-- Two to Batch A2. A third teacher (Test Sub) works in branch A and
-- teaches nothing there. Lectures on 3 and 4 July 2088.
insert into public.profiles (id, role, username, full_name, is_active, must_change_password) values
  ('10000000-0000-4000-8000-000000000025', 'teacher', 't-sub', 'Test Sub', true, false);
insert into public.teachers (id) values ('10000000-0000-4000-8000-000000000025');
insert into public.staff_branches (user_id, branch_id) values
  ('10000000-0000-4000-8000-000000000025', '20000000-0000-4000-8000-00000000000a');
insert into public.teacher_assignments (teacher_id, batch_id, subject_id, starts_on) values
  ('10000000-0000-4000-8000-000000000004', '46000000-0000-4000-8000-00000000000a',
   '45000000-0000-4000-8000-00000000000a', '2088-06-01'),
  ('10000000-0000-4000-8000-000000000007', '46000000-0000-4000-8000-0000000000a2',
   '45000000-0000-4000-8000-00000000000a', '2088-06-01');
insert into public.lectures (id, batch_id, subject_id, teacher_id, room_id, starts_at, ends_at) values
  ('47000000-0000-4000-8000-000000000001', '46000000-0000-4000-8000-00000000000a',
   '45000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000004',
   '43000000-0000-4000-8000-00000000000a', '2088-07-03 10:00+05:30', '2088-07-03 11:00+05:30'),
  ('47000000-0000-4000-8000-000000000002', '46000000-0000-4000-8000-00000000000a',
   '45000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000004',
   '43000000-0000-4000-8000-00000000000a', '2088-07-03 12:00+05:30', '2088-07-03 13:00+05:30'),
  ('47000000-0000-4000-8000-000000000003', '46000000-0000-4000-8000-0000000000a2',
   '45000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000007',
   '43000000-0000-4000-8000-0000000000a2', '2088-07-03 10:00+05:30', '2088-07-03 11:00+05:30'),
  ('47000000-0000-4000-8000-000000000004', '46000000-0000-4000-8000-00000000000a',
   '45000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000004',
   '43000000-0000-4000-8000-00000000000a', '2088-07-04 10:00+05:30', '2088-07-04 11:00+05:30');
-- An approved leave for Test Teacher on 3 July 2088; Test Sub is on
-- leave on 4 July 2088.
insert into public.teacher_leaves (id, teacher_id, from_date, to_date, reason, status, decided_at) values
  ('48000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000004',
   '2088-07-03', '2088-07-03', 'Family function', 'approved', now()),
  ('48000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000025',
   '2088-07-04', '2088-07-04', 'Exam duty', 'approved', now());

-- ---- Teacher asks
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000004"}', true);
select throws_ok(
  $$ select public.request_teacher_leave(public.today_ist() - 1, public.today_ist(), 'Fever') $$,
  '23514', 'Leave cannot start in the past', 'Teacher leave cannot start in the past');
select throws_ok(
  $$ select public.request_teacher_leave(public.today_ist(), public.today_ist() + 14, 'Long trip') $$,
  '23514', 'At most 14 days, starting within 60 days', 'Teacher leave is at most 14 days');
select throws_ok(
  $$ select public.request_teacher_leave(public.today_ist(), public.today_ist(), 'x') $$,
  '23514', 'Write a reason', 'A reason is required');
select lives_ok(
  $$ select public.request_teacher_leave(public.today_ist() + 1, public.today_ist() + 2, 'Wedding') $$,
  'A teacher asks for leave');
select throws_ok(
  $$ select public.request_teacher_leave(public.today_ist() + 2, public.today_ist() + 3, 'Again') $$,
  '23514', 'You already asked for leave on these days', 'Overlapping leave is refused');
select is((select count(*)::int from public.teacher_leaves), 2, 'A teacher reads their own leaves');
select lives_ok(
  $$ select public.withdraw_teacher_leave(public.request_teacher_leave(public.today_ist() + 5, public.today_ist() + 5, 'Doctor')) $$,
  'A teacher withdraws a waiting leave');
select is(
  (select status from public.teacher_leaves where from_date = public.today_ist() + 5),
  'withdrawn', 'The withdrawn leave is marked withdrawn');

-- ---- Who reads
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000005"}', true);
select is((select count(*)::int from public.teacher_leaves), 0, 'A student reads no teacher leave');
select throws_ok(
  $$ select public.request_teacher_leave(public.today_ist() + 1, public.today_ist() + 1, 'Fever') $$,
  '42501', 'Not allowed', 'A student cannot ask for teacher leave');
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000003"}', true);
select is((select count(*)::int from public.teacher_leaves
           where teacher_id = '10000000-0000-4000-8000-000000000004'), 0,
  'An Admin of another branch does not read the teacher''s leave');

-- ---- Admin A decides
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002"}', true);
select is((select count(*)::int from public.teacher_leaves
           where teacher_id = '10000000-0000-4000-8000-000000000004'), 3,
  'Admin A reads the leaves of a teacher of branch A');
select is((select count(*)::int from public.teacher_leave_list('20000000-0000-4000-8000-00000000000a', true)),
  1, 'One leave waits');
select throws_ok(
  $$ select public.decide_teacher_leave(
       (select id from public.teacher_leave_list('20000000-0000-4000-8000-00000000000a', true)), false, ' ') $$,
  '23514', 'Write why it is not approved', 'Rejecting needs a note');
select lives_ok(
  $$ select public.decide_teacher_leave(
       (select id from public.teacher_leave_list('20000000-0000-4000-8000-00000000000a', true)), true, null) $$,
  'Admin A approves');
select throws_ok(
  $$ select public.decide_teacher_leave(
       (select id from public.teacher_leaves where reason = 'Wedding'), false, 'No') $$,
  '23514', 'This request was already decided or withdrawn', 'A decision is final');

-- ---- Substitutes
select is(
  (select busy from public.substitute_options('47000000-0000-4000-8000-000000000001')
   where teacher_id = '10000000-0000-4000-8000-000000000007'),
  true, 'Teacher Two is busy at that time');
select is(
  (select busy or on_leave from public.substitute_options('47000000-0000-4000-8000-000000000001')
   where teacher_id = '10000000-0000-4000-8000-000000000025'),
  false, 'Test Sub is free');
select throws_ok(
  $$ select public.set_substitute('47000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000007') $$,
  '23514', 'The teacher has another lecture then', 'A busy teacher cannot substitute');
select throws_ok(
  $$ select public.set_substitute('47000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000025') $$,
  '23514', 'The teacher is on leave that day', 'A teacher on leave cannot substitute');
select lives_ok(
  $$ select public.set_substitute('47000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000025') $$,
  'Admin A sets a substitute');
select is(
  (select teacher_id from public.lectures where id = '47000000-0000-4000-8000-000000000001'),
  '10000000-0000-4000-8000-000000000025'::uuid, 'The lecture now has the substitute');
select is(
  (select count(*)::int from public.teacher_leave_lectures('48000000-0000-4000-8000-000000000001',
     '20000000-0000-4000-8000-00000000000a')),
  2, 'The leave covers the substituted lecture and the other one');
select is(
  (select needs_substitute from public.teacher_leave_list('20000000-0000-4000-8000-00000000000a', false)
   where id = '48000000-0000-4000-8000-000000000001'),
  1, 'One lecture still needs a substitute');

select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000003"}', true);
select throws_ok(
  $$ select public.set_substitute('47000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000025') $$,
  'P0002', 'Lecture not found', 'An Admin of another branch cannot set a substitute');
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000005"}', true);
select is((select count(*)::int from public.substitutions), 0, 'A student reads no substitutions');
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000025"}', true);
select is((select count(*)::int from public.substitutions), 1, 'The substitute reads their substitution');
reset role;

select is(
  (select leave_id from public.substitutions where lecture_id = '47000000-0000-4000-8000-000000000001'),
  '48000000-0000-4000-8000-000000000001'::uuid, 'The substitution is linked to the leave');
select is(
  (select reason from public.lecture_changes
   where lecture_id = '47000000-0000-4000-8000-000000000001' and 'teacher' = any (kinds)
   order by created_at desc limit 1),
  'Substitute for Test Teacher', 'The change log gives the reason');
select ok(
  exists (select 1 from public.notifications
          where user_id = '10000000-0000-4000-8000-000000000004' and kind = 'teacher_leave_approved'),
  'The teacher is told the leave was approved');
select ok(
  exists (select 1 from public.notifications
          where user_id = '10000000-0000-4000-8000-000000000002' and kind = 'teacher_leave_requested'),
  'Admin A was told about the request');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002"}', true);
select lives_ok(
  $$ select public.remove_substitute('47000000-0000-4000-8000-000000000001') $$,
  'Admin A removes the substitute');
reset role;
select is(
  (select teacher_id from public.lectures where id = '47000000-0000-4000-8000-000000000001'),
  '10000000-0000-4000-8000-000000000004'::uuid, 'The lecture is back with its teacher');

select * from finish();
rollback;
