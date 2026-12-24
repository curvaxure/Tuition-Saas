-- Unit 16: attendance (save a sheet, rules, reads, access).
begin;
create extension if not exists pgtap with schema extensions;
select plan(31);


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

-- Unit 16 fixtures. A second student in Batch A. Both Batch A students
-- enrolled since 2020 (so "today" in IST is always covered). Lectures are
-- written with triggers off so they can sit around now():
--   LA1 Batch A, Test Teacher, started an hour ago (markable)
--   LA2 Batch A, Test Teacher, three days ago (closed for the teacher)
--   LA3 Batch A, Test Teacher, tomorrow (not open yet)
--   LA4 Batch A, Test Teacher, five hours ago, cancelled
--   LA5 Batch A2, Teacher Two, an hour ago, on a holiday
insert into auth.users (id, aud, role, email, created_at) values
  ('10000000-0000-4000-8000-000000000031', 'authenticated', 'authenticated', 'tsta88901@login.tuition.test', now());
insert into public.profiles (id, role, username, full_name, is_active, must_change_password) values
  ('10000000-0000-4000-8000-000000000031', 'student', 'TSTA88901', 'Aarav Test', true, false);
insert into public.students (id, branch_id, admission_no, parent_name) values
  ('10000000-0000-4000-8000-000000000031', '20000000-0000-4000-8000-00000000000a', 'TSTA88901', 'Test Parent');
insert into public.enrolments (student_id, batch_id) values
  ('10000000-0000-4000-8000-000000000031', '46000000-0000-4000-8000-00000000000a');
alter table public.enrolments disable trigger user;
update public.enrolments set starts_on = '2020-01-01'
where student_id in ('10000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000031');
alter table public.enrolments enable trigger user;
insert into public.teacher_assignments (teacher_id, batch_id, subject_id, starts_on) values
  ('10000000-0000-4000-8000-000000000004', '46000000-0000-4000-8000-00000000000a',
   '45000000-0000-4000-8000-00000000000a', '2088-06-01'),
  ('10000000-0000-4000-8000-000000000007', '46000000-0000-4000-8000-0000000000a2',
   '45000000-0000-4000-8000-00000000000a', '2088-06-01');
alter table public.lectures disable trigger user;
insert into public.lectures (id, batch_id, branch_id, academic_year_id, subject_id, teacher_id, starts_at, ends_at, status) values
  ('48000000-0000-4000-8000-000000000001', '46000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-00000000000a',
   '40000000-0000-4000-8000-000000000001', '45000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000004',
   now() - interval '1 hour', now(), 'scheduled'),
  ('48000000-0000-4000-8000-000000000002', '46000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-00000000000a',
   '40000000-0000-4000-8000-000000000001', '45000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000004',
   now() - interval '3 days', now() - interval '3 days' + interval '1 hour', 'scheduled'),
  ('48000000-0000-4000-8000-000000000003', '46000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-00000000000a',
   '40000000-0000-4000-8000-000000000001', '45000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000004',
   now() + interval '1 day', now() + interval '1 day 1 hour', 'scheduled'),
  ('48000000-0000-4000-8000-000000000004', '46000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-00000000000a',
   '40000000-0000-4000-8000-000000000001', '45000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000004',
   now() - interval '5 hours', now() - interval '4 hours', 'cancelled'),
  ('48000000-0000-4000-8000-000000000005', '46000000-0000-4000-8000-0000000000a2', '20000000-0000-4000-8000-00000000000a',
   '40000000-0000-4000-8000-000000000001', '45000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000007',
   now() - interval '1 hour', now(), 'scheduled');
alter table public.lectures enable trigger user;
alter table public.batch_holidays disable trigger user;
insert into public.batch_holidays (batch_id, branch_id, academic_year_id, starts_on, ends_on, reason) values
  ('46000000-0000-4000-8000-0000000000a2', '20000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000001',
   public.today_ist() - 1, public.today_ist() + 1, 'Test holiday');
alter table public.batch_holidays enable trigger user;

-- Test Teacher marks LA1
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000004"}', true);
select results_eq(
  $$ select public.save_attendance('48000000-0000-4000-8000-000000000001',
     array['10000000-0000-4000-8000-000000000031']::uuid[]) $$,
  $$ values (2) $$,
  'The teacher saves the sheet of their lecture (two students)'
);
select results_eq(
  $$ select student_id, status, marked_by from public.attendance
     where lecture_id = '48000000-0000-4000-8000-000000000001' order by status desc $$,
  $$ values ('10000000-0000-4000-8000-000000000005'::uuid, 'present'::text, '10000000-0000-4000-8000-000000000004'::uuid),
            ('10000000-0000-4000-8000-000000000031'::uuid, 'absent'::text, '10000000-0000-4000-8000-000000000004'::uuid) $$,
  'Everyone not marked absent or late is present'
);
select lives_ok(
  $$ select public.save_attendance('48000000-0000-4000-8000-000000000001',
     array['10000000-0000-4000-8000-000000000031']::uuid[]) $$,
  'Saving the same sheet again (sent from offline) is fine'
);
select lives_ok(
  $$ select public.save_attendance('48000000-0000-4000-8000-000000000001', '{}',
     array['10000000-0000-4000-8000-000000000031']::uuid[]) $$,
  'The teacher corrects absent to late'
);
select results_eq(
  $$ select status from public.attendance
     where lecture_id = '48000000-0000-4000-8000-000000000001'
       and student_id = '10000000-0000-4000-8000-000000000031' $$,
  $$ values ('late'::text) $$,
  'The correction is saved'
);
reset role;
select results_eq(
  $$ select row_id, after ->> 'absent', after ->> 'late', actor_id from public.audit_log
     where table_name = 'attendance_sheets' $$,
  $$ values ('48000000-0000-4000-8000-000000000001'::text, '1'::text, '0'::text,
            '10000000-0000-4000-8000-000000000004'::uuid) $$,
  'The audit log has one row for the sheet, from its first save'
);
select is(
  (select count(*) from public.audit_log
   where table_name = 'attendance' and row_id = '48000000-0000-4000-8000-000000000001'),
  1::bigint, 'and the correction is logged per student'
);
set local role authenticated;
select throws_ok(
  $$ select public.save_attendance('48000000-0000-4000-8000-000000000001',
     array['10000000-0000-4000-8000-000000000031']::uuid[], array['10000000-0000-4000-8000-000000000031']::uuid[]) $$,
  '23514', 'A student cannot be both absent and late',
  'A student is either absent or late'
);
select throws_ok(
  $$ select public.save_attendance('48000000-0000-4000-8000-000000000001',
     array['10000000-0000-4000-8000-000000000008']::uuid[]) $$,
  '23514', 'A student is not in this batch on the lecture''s day',
  'Only students of the batch can be marked'
);
select throws_ok(
  $$ select public.save_attendance('48000000-0000-4000-8000-000000000002') $$,
  '23514', 'Attendance has closed for this lecture',
  'The teacher cannot mark a lecture more than 48 hours old'
);
select throws_ok(
  $$ select public.save_attendance('48000000-0000-4000-8000-000000000003') $$,
  '23514', 'Attendance opens when the lecture starts',
  'Attendance opens when the lecture starts'
);
select throws_ok(
  $$ select public.save_attendance('48000000-0000-4000-8000-000000000004') $$,
  '23514', 'A cancelled lecture takes no attendance',
  'A cancelled lecture takes no attendance'
);
select throws_ok(
  $$ insert into public.attendance (lecture_id, student_id, batch_id, status) values
     ('48000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000005',
      '46000000-0000-4000-8000-00000000000a', 'present') $$,
  '42501', null,
  'The app cannot write attendance rows directly'
);
select results_eq(
  $$ select full_name, admission_no, status from public.attendance_sheet('48000000-0000-4000-8000-000000000001') $$,
  $$ values ('Aarav Test'::text, 'TSTA88901'::text, 'late'::text),
            ('Test Student'::text, 'TSTA88900'::text, 'present'::text) $$,
  'The sheet lists the batch''s students by name with their marks'
);
select results_eq(
  $$ select students, marked, present, late, absent from public.attendance_board(
       (select (starts_at at time zone 'Asia/Kolkata')::date from public.lectures
        where id = '48000000-0000-4000-8000-000000000001'),
       null, '10000000-0000-4000-8000-000000000004')
     where lecture_id = '48000000-0000-4000-8000-000000000001' $$,
  $$ values (2, true, 1, 1, 0) $$,
  'The teacher''s day shows the lecture as marked with its counts'
);

-- Others may not mark
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000007"}', true);
select throws_ok(
  $$ select public.save_attendance('48000000-0000-4000-8000-000000000001') $$,
  '42501', 'Not allowed',
  'A teacher cannot mark another teacher''s lecture'
);
select throws_ok(
  $$ select public.save_attendance('48000000-0000-4000-8000-000000000005') $$,
  '23514', 'A lecture on a holiday takes no attendance',
  'A lecture on a holiday takes no attendance'
);
select is(
  (select count(*)::int from public.attendance),
  0,
  'A teacher who does not teach the batch sees none of its attendance'
);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000005"}', true);
select throws_ok(
  $$ select public.save_attendance('48000000-0000-4000-8000-000000000001') $$,
  '42501', 'Not allowed',
  'A student cannot mark attendance'
);
select throws_ok(
  $$ select * from public.attendance_sheet('48000000-0000-4000-8000-000000000001') $$,
  'P0002', 'Lecture not found',
  'A student cannot read the sheet'
);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000003"}', true);
select throws_ok(
  $$ select public.save_attendance('48000000-0000-4000-8000-000000000001') $$,
  '42501', 'Not allowed',
  'An Admin of another branch cannot mark attendance'
);
select is(
  (select count(*)::int from public.attendance),
  0,
  'An Admin of another branch sees none of it'
);
select throws_ok(
  $$ select * from public.student_attendance('10000000-0000-4000-8000-000000000005', public.today_ist() - 7, public.today_ist()) $$,
  '42501', 'Not allowed',
  'An Admin of another branch cannot read a student''s attendance'
);

-- Admin A (Academics) marks the old lecture
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002"}', true);
select lives_ok(
  $$ select public.save_attendance('48000000-0000-4000-8000-000000000002',
     array['10000000-0000-4000-8000-000000000005']::uuid[]) $$,
  'An Academics Admin marks a lecture older than 48 hours'
);
select results_eq(
  $$ select students, marked, present, late, absent from public.attendance_board(
       (select (starts_at at time zone 'Asia/Kolkata')::date from public.lectures
        where id = '48000000-0000-4000-8000-000000000001'),
       '20000000-0000-4000-8000-00000000000a')
     where lecture_id = '48000000-0000-4000-8000-000000000001' $$,
  $$ values (2, true, 1, 1, 0) $$,
  'The Admin''s board shows the branch''s lectures with counts'
);
select results_eq(
  $$ select count(*)::int from public.student_attendance('10000000-0000-4000-8000-000000000005',
     public.today_ist() - 7, public.today_ist()) $$,
  $$ values (2) $$,
  'An Admin of the branch reads a student''s attendance'
);

-- The student reads their own
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000005"}', true);
select results_eq(
  $$ select lecture_id, status from public.attendance order by status desc $$,
  $$ values ('48000000-0000-4000-8000-000000000001'::uuid, 'present'::text),
            ('48000000-0000-4000-8000-000000000002'::uuid, 'absent'::text) $$,
  'A student reads only their own attendance rows'
);
select results_eq(
  $$ select lecture_id, status from public.student_attendance('10000000-0000-4000-8000-000000000005',
     public.today_ist() - 7, public.today_ist()) $$,
  $$ values ('48000000-0000-4000-8000-000000000001'::uuid, 'present'::text),
            ('48000000-0000-4000-8000-000000000002'::uuid, 'absent'::text) $$,
  'A student''s list leaves out cancelled and future lectures, newest first'
);
select throws_ok(
  $$ select * from public.student_attendance('10000000-0000-4000-8000-000000000031',
     public.today_ist() - 7, public.today_ist()) $$,
  '42501', 'Not allowed',
  'A student cannot read another student''s attendance'
);
reset role;

select is(
  (select count(*)::int from public.audit_log
   where table_name = 'attendance' and row_id = '48000000-0000-4000-8000-000000000001'),
  1,
  'Only the correction is audited, not the first marking or an unchanged save'
);
select throws_ok(
  $$ delete from public.lectures where id = '48000000-0000-4000-8000-000000000001' $$,
  '23503', null,
  'A lecture with attendance cannot be deleted'
);

select * from finish();
rollback;
