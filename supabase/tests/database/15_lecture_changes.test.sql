-- Unit 15: cancel, restore and reschedule lectures; who is told.
begin;
-- These helpers are not callable through the API (20261225170400); the
-- tests below call them directly to check their logic.
grant execute on function public.batch_starts_on(uuid), public.can_change_lecture(uuid, uuid),
  public.can_edit_content(uuid, uuid, uuid, uuid), public.can_mark_attendance(uuid, uuid),
  public.can_post_content(uuid, uuid, uuid), public.can_read_audit_row(text, uuid),
  public.can_see_library(uuid), public.can_upload_file(text, uuid), public.centre_policy(text),
  public.has_level(text, integer), public.my_platform_role(), public.plan_feature_enabled(text),
  public.require_fees_adjust(uuid), public.set_admin_permissions(uuid, text[]),
  public.staff_level(text, uuid) to authenticated;
create extension if not exists pgtap with schema extensions;
select plan(35);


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

-- Unit 15 fixtures: Test Teacher teaches Maths A to Batch A, Teacher Two
-- to Batch A2. L1 and L2 are Batch A lectures on 3 Jul 2088 (Room A1),
-- L3 a Batch A2 lecture in Room A2 at the same time as L1.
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
   '43000000-0000-4000-8000-0000000000a2', '2088-07-03 10:00+05:30', '2088-07-03 11:00+05:30');

-- Test Teacher cancels L1
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000004"}', true);
select throws_ok(
  $$ select public.cancel_lecture('47000000-0000-4000-8000-000000000001', '  ') $$,
  '23514', 'Give a reason (up to 300 characters)',
  'A cancellation needs a reason'
);
select lives_ok(
  $$ select public.cancel_lecture('47000000-0000-4000-8000-000000000001', 'Teacher unwell') $$,
  'The teacher cancels their own lecture'
);
select throws_ok(
  $$ select public.cancel_lecture('47000000-0000-4000-8000-000000000001', 'Again') $$,
  '23514', 'The lecture is already cancelled',
  'A cancelled lecture cannot be cancelled again'
);
select throws_ok(
  $$ select public.reschedule_lecture('47000000-0000-4000-8000-000000000001',
     '2088-07-04 10:00+05:30', '2088-07-04 11:00+05:30', null) $$,
  '23514', 'A cancelled lecture cannot be moved',
  'A cancelled lecture cannot be moved'
);
reset role;

select results_eq(
  $$ select status, cancel_reason from public.lectures where id = '47000000-0000-4000-8000-000000000001' $$,
  $$ values ('cancelled'::text, 'Teacher unwell'::text) $$,
  'The lecture is cancelled with the reason'
);
select results_eq(
  $$ select kinds, reason, changed_by from public.lecture_changes
     where lecture_id = '47000000-0000-4000-8000-000000000001' $$,
  $$ values ('{cancelled}'::text[], 'Teacher unwell'::text, '10000000-0000-4000-8000-000000000004'::uuid) $$,
  'The change log records the cancellation, its reason and who made it'
);
select results_eq(
  $$ select kind, title, data->>'screen' from public.notifications
     where user_id = '10000000-0000-4000-8000-000000000005' $$,
  $$ values ('lecture_cancelled'::text, 'Maths A cancelled'::text,
             '/student/timetable/lecture/47000000-0000-4000-8000-000000000001'::text) $$,
  'The batch''s student is told, with a link to the lecture'
);
select ok(
  (select body like '%Reason: Teacher unwell' from public.notifications
   where user_id = '10000000-0000-4000-8000-000000000005'),
  'The student''s notification gives the reason'
);
select is(
  (select count(*)::int from public.notifications where user_id = '10000000-0000-4000-8000-000000000004'),
  0,
  'The teacher who cancelled is not told about it'
);
select results_eq(
  $$ select kind, data->>'screen' from public.notifications
     where user_id = '10000000-0000-4000-8000-000000000002' $$,
  $$ values ('lecture_cancelled'::text, '/staff/timetable?batch=46000000-0000-4000-8000-00000000000a'::text) $$,
  'A teacher''s change also goes to the branch''s Academics Admin'
);
select is(
  (select count(*)::int from public.notifications
   where user_id in ('10000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000008',
                     '10000000-0000-4000-8000-000000000007')),
  0,
  'Nobody outside the batch and branch is told'
);
select is(
  (select count(*)::int from public.notification_outbox o
   join public.notifications n on n.id = o.notification_id
   where n.kind like 'lecture_%' and o.channel = 'email'
     and n.user_id::text like '10000000-0000-4000-8000-%'),
  0,
  'Lecture changes are not emailed'
);

-- Who may not change a lecture
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000005"}', true);
select throws_ok(
  $$ select public.cancel_lecture('47000000-0000-4000-8000-000000000002', 'No') $$,
  '42501', 'Not allowed',
  'A student cannot cancel a lecture'
);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000007"}', true);
select throws_ok(
  $$ select public.cancel_lecture('47000000-0000-4000-8000-000000000002', 'No') $$,
  '42501', 'Not allowed',
  'A teacher cannot cancel another teacher''s lecture'
);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000003"}', true);
select throws_ok(
  $$ select public.cancel_lecture('47000000-0000-4000-8000-000000000002', 'No') $$,
  '42501', 'Not allowed',
  'An Admin of another branch cannot cancel the lecture'
);
reset role;
update public.centre_policies set teacher_lecture_changes = 'off';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000004"}', true);
select throws_ok(
  $$ select public.cancel_lecture('47000000-0000-4000-8000-000000000002', 'No') $$,
  '42501', 'Not allowed',
  'With the setting off, teachers cannot change their lectures'
);
select ok(
  not public.can_change_lecture('20000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000004'),
  'can_change_lecture says no to the teacher while the setting is off'
);
reset role;
update public.centre_policies set teacher_lecture_changes = 'allowed';

-- Admin A restores L1
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002"}', true);
select lives_ok(
  $$ select public.restore_lecture('47000000-0000-4000-8000-000000000001') $$,
  'An Academics Admin restores a cancelled lecture'
);
select throws_ok(
  $$ select public.restore_lecture('47000000-0000-4000-8000-000000000001') $$,
  '23514', 'The lecture is not cancelled',
  'Only a cancelled lecture can be restored'
);
reset role;
select results_eq(
  $$ select status, cancel_reason from public.lectures where id = '47000000-0000-4000-8000-000000000001' $$,
  $$ values ('scheduled'::text, null::text) $$,
  'The lecture is on again, without a reason'
);
select results_eq(
  $$ select kind, data->>'screen' from public.notifications
     where user_id = '10000000-0000-4000-8000-000000000004' $$,
  $$ values ('lecture_restored'::text, '/teacher/timetable/lecture/47000000-0000-4000-8000-000000000001'::text) $$,
  'The teacher is told when an Admin restores their lecture'
);
select is(
  (select count(*)::int from public.notifications where user_id = '10000000-0000-4000-8000-000000000002'),
  1,
  'An Admin''s own change does not go to the Admins'
);

-- Test Teacher reschedules L1
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000004"}', true);
select throws_ok(
  $$ select public.reschedule_lecture('47000000-0000-4000-8000-000000000001',
     '2088-07-03 10:30+05:30', '2088-07-03 11:30+05:30', '43000000-0000-4000-8000-0000000000a2', null) $$,
  '23P01', null,
  'A move into a room that is in use is refused'
);
select throws_ok(
  $$ select public.reschedule_lecture('47000000-0000-4000-8000-000000000001',
     now() - interval '1 day', now() - interval '23 hours', null) $$,
  '23514', 'Pick a time that has not passed',
  'A lecture cannot move into the past'
);
select lives_ok(
  $$ select public.reschedule_lecture('47000000-0000-4000-8000-000000000001',
     '2088-07-03 15:00+05:30', '2088-07-03 16:00+05:30', '43000000-0000-4000-8000-0000000000a2', 'Room A1 is being painted') $$,
  'The teacher moves their lecture to a free time and room'
);
reset role;
select results_eq(
  $$ select starts_at, ends_at, room_id, is_custom from public.lectures
     where id = '47000000-0000-4000-8000-000000000001' $$,
  $$ values ('2088-07-03 15:00+05:30'::timestamptz, '2088-07-03 16:00+05:30'::timestamptz,
             '43000000-0000-4000-8000-0000000000a2'::uuid, false) $$,
  'The lecture has its new time and room'
);
select results_eq(
  $$ select title, body from public.notifications
     where user_id = '10000000-0000-4000-8000-000000000005' and kind = 'lecture_changed' $$,
  $$ values ('Maths A changed'::text,
             'Now Sat 3 Jul, 3:00 pm · Room A2 · Test Teacher (was Sat 3 Jul, 10:00 am) · Batch A. Reason: Room A1 is being painted'::text) $$,
  'The student is told the new time and room, the old time and the reason'
);
select results_eq(
  $$ select kinds, reason from public.lecture_changes
     where lecture_id = '47000000-0000-4000-8000-000000000001' and 'time' = any (kinds) $$,
  $$ values ('{time,room}'::text[], 'Room A1 is being painted'::text) $$,
  'The change log records the move and its reason'
);

-- The Admin editor's single-lecture changes notify too; a link change does not
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002"}', true);
select lives_ok(
  $$ select public.save_lecture('47000000-0000-4000-8000-000000000002', '46000000-0000-4000-8000-00000000000a',
     '45000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000004',
     null, '2088-07-03 12:00+05:30', '2088-07-03 13:00+05:30', 'https://meet.example.com/abc') $$,
  'Admin A makes L2 online'
);
select lives_ok(
  $$ select public.save_lecture('47000000-0000-4000-8000-000000000002', '46000000-0000-4000-8000-00000000000a',
     '45000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000004',
     null, '2088-07-03 12:00+05:30', '2088-07-03 13:00+05:30', 'https://meet.example.com/xyz') $$,
  'Admin A changes only the link of L2'
);
reset role;
select is(
  (select count(*)::int from public.notifications
   where user_id = '10000000-0000-4000-8000-000000000005' and kind = 'lecture_changed'),
  2,
  'A room change from the editor notifies; a link-only change does not'
);

-- A lecture that has started cannot change
alter table public.lectures disable trigger user;
update public.lectures set starts_at = now() - interval '30 minutes', ends_at = now() + interval '30 minutes'
where id = '47000000-0000-4000-8000-000000000002';
alter table public.lectures enable trigger user;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002"}', true);
select throws_ok(
  $$ select public.cancel_lecture('47000000-0000-4000-8000-000000000002', 'Late') $$,
  '23514', 'A lecture that has started cannot change',
  'A lecture that has started cannot be cancelled'
);
reset role;

-- Grants
select ok(
  not has_function_privilege('authenticated',
    'public.notify(uuid, text, text, text, jsonb, uuid, boolean)', 'execute'),
  'The app cannot call notify()'
);
select ok(
  not has_function_privilege('authenticated',
    'public.notify_lecture_change(public.lectures, public.lectures, text[], text)', 'execute'),
  'The app cannot call notify_lecture_change()'
);
select ok(
  has_function_privilege('authenticated', 'public.reschedule_lecture(uuid, timestamptz, timestamptz, uuid, text)', 'execute')
  and not has_function_privilege('anon', 'public.cancel_lecture(uuid, text)', 'execute'),
  'Signed-in people can call the change functions; anonymous callers cannot'
);

select * from finish();
rollback;
