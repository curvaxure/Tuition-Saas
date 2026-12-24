-- Teacher performance: first marking time, holidays, expected answers (functional F07, F08, F18).
begin;
create extension if not exists pgtap with schema extensions;
select plan(4);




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


-- Unit 21 fixtures. Test Teacher teaches Maths A to Batch A; Teacher Two
-- teaches Maths B to Batch B. Aarav is a second student in Batch A.
-- Files: W1 worksheet (content) by Test Teacher; S1-S3 answers by Test
-- Student; S4 an answer by Aarav.
alter table public.teacher_assignments disable trigger user;
insert into public.teacher_assignments (teacher_id, batch_id, subject_id, branch_id, academic_year_id, starts_on) values
  ('10000000-0000-4000-8000-000000000004', '46000000-0000-4000-8000-00000000000a', '45000000-0000-4000-8000-00000000000a',
   '20000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000001', '2088-06-01'),
  ('10000000-0000-4000-8000-000000000007', '46000000-0000-4000-8000-00000000000b', '45000000-0000-4000-8000-00000000000b',
   '20000000-0000-4000-8000-00000000000b', '40000000-0000-4000-8000-000000000001', '2088-06-01');
alter table public.teacher_assignments enable trigger user;
insert into auth.users (id, aud, role, email, created_at) values
  ('10000000-0000-4000-8000-000000000031', 'authenticated', 'authenticated', 'tsta88901@login.tuition.test', now());
insert into public.profiles (id, role, username, full_name, is_active, must_change_password) values
  ('10000000-0000-4000-8000-000000000031', 'student', 'TSTA88901', 'Aarav Test', true, false);
insert into public.students (id, branch_id, admission_no, parent_name) values
  ('10000000-0000-4000-8000-000000000031', '20000000-0000-4000-8000-00000000000a', 'TSTA88901', 'Aarav Parent');
insert into public.enrolments (student_id, batch_id) values
  ('10000000-0000-4000-8000-000000000031', '46000000-0000-4000-8000-00000000000a');
insert into public.consents (student_id, policy_version_id, method, given_by_name, relation)
  (select '10000000-0000-4000-8000-000000000031', v.id, 'app', 'Aarav Parent', 'father'
   from public.policy_versions v where v.is_current);

-- November 2026: Test Teacher (Maths A in Batch A from 1 Jun 2026; both
-- students enrolled from 1 Jan) held three lectures (one marked the same
-- day, one the next day, one never) and one was cancelled; a published
-- Maths A paper (80 and 30 of 100, pass 35); one assignment with one of
-- two submissions. An Admin's assignment does not count.
alter table public.teacher_assignments disable trigger user;
update public.teacher_assignments set starts_on = '2026-06-01'
  where teacher_id = '10000000-0000-4000-8000-000000000004' and batch_id = '46000000-0000-4000-8000-00000000000a';
alter table public.teacher_assignments enable trigger user;
update public.enrolments set starts_on = '2026-01-01' where batch_id = '46000000-0000-4000-8000-00000000000a';
-- Fixture rows outside the fixture year (checks off while inserting).
alter table public.lectures disable trigger user;
alter table public.attendance disable trigger user;
alter table public.exams disable trigger user;
alter table public.exam_subjects disable trigger user;
alter table public.exam_marks disable trigger user;
alter table public.assignments disable trigger user;
alter table public.submissions disable trigger user;
insert into public.lectures (id, batch_id, branch_id, academic_year_id, subject_id, teacher_id, starts_at, ends_at, status) values
  ('48000000-0000-4000-8000-0000000000e1', '46000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000001', '45000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000004', '2026-11-02 10:00+05:30', '2026-11-02 11:00+05:30', 'scheduled'),
  ('48000000-0000-4000-8000-0000000000e2', '46000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000001', '45000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000004', '2026-11-03 10:00+05:30', '2026-11-03 11:00+05:30', 'scheduled'),
  ('48000000-0000-4000-8000-0000000000e3', '46000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000001', '45000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000004', '2026-11-04 10:00+05:30', '2026-11-04 11:00+05:30', 'scheduled'),
  ('48000000-0000-4000-8000-0000000000e4', '46000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000001', '45000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000004', '2026-11-05 10:00+05:30', '2026-11-05 11:00+05:30', 'cancelled');
insert into public.attendance (lecture_id, student_id, batch_id, branch_id, academic_year_id, status, marked_at) values
  ('48000000-0000-4000-8000-0000000000e1', '10000000-0000-4000-8000-000000000005', '46000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000001', 'present', '2026-11-02 10:05+05:30'),
  ('48000000-0000-4000-8000-0000000000e2', '10000000-0000-4000-8000-000000000005', '46000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000001', 'present', '2026-11-04 09:00+05:30');
insert into public.exams (id, batch_id, branch_id, academic_year_id, name, starts_on, ends_on, results_published_at, created_by) values
  ('47000000-0000-4000-8000-0000000000e1', '46000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000001', 'November test', '2026-11-10', '2026-11-10', now(), '10000000-0000-4000-8000-000000000002');
insert into public.exam_subjects (id, exam_id, subject_id, max_marks, pass_marks, position) values
  ('49000000-0000-4000-8000-0000000000e1', '47000000-0000-4000-8000-0000000000e1', '45000000-0000-4000-8000-00000000000a', 100, 35, 1);
insert into public.exam_marks (exam_subject_id, student_id, batch_id, branch_id, academic_year_id, marks, absent) values
  ('49000000-0000-4000-8000-0000000000e1', '10000000-0000-4000-8000-000000000005', '46000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000001', 80, false),
  ('49000000-0000-4000-8000-0000000000e1', '10000000-0000-4000-8000-000000000031', '46000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000001', 30, false);
insert into public.assignments (id, batch_id, subject_id, branch_id, academic_year_id, title, due_at, max_marks, created_by) values
  ('4a000000-0000-4000-8000-0000000000e1', '46000000-0000-4000-8000-00000000000a', '45000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000001', 'Algebra sheet', '2026-11-15 20:00+05:30', 20, '10000000-0000-4000-8000-000000000004'),
  ('4a000000-0000-4000-8000-0000000000e2', '46000000-0000-4000-8000-00000000000a', '45000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000001', 'Set by the Admin', '2026-11-16 20:00+05:30', 20, '10000000-0000-4000-8000-000000000002');
insert into public.submissions (assignment_id, student_id, batch_id, branch_id, academic_year_id) values
  ('4a000000-0000-4000-8000-0000000000e1', '10000000-0000-4000-8000-000000000005', '46000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000001');
alter table public.lectures enable trigger user;
alter table public.attendance enable trigger user;
alter table public.exams enable trigger user;
alter table public.exam_subjects enable trigger user;
alter table public.exam_marks enable trigger user;
alter table public.assignments enable trigger user;
alter table public.submissions enable trigger user;
insert into public.admin_permissions (user_id, permission) values ('10000000-0000-4000-8000-000000000002', 'reports');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002"}', true);
select results_eq(
  $$select lectures, marked_percent, on_time_percent, completion_percent
     from public.report_teacher_performance('20000000-0000-4000-8000-00000000000a', '2026-11-01', '2026-11-30')$$,
  $$values (3, 66.7::numeric, 33.3::numeric, 50.0::numeric)$$, 'before');
reset role;

-- F07: the same-day sheet is corrected the next day.
update public.attendance set status = 'absent', marked_at = '2026-11-03 09:00+05:30'
  where lecture_id = '48000000-0000-4000-8000-0000000000e1';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002"}', true);
select is((select on_time_percent from public.report_teacher_performance('20000000-0000-4000-8000-00000000000a', '2026-11-01', '2026-11-30')),
  33.3::numeric, 'a correction the next day keeps the same-day credit');
reset role;

-- F08: 4 Nov becomes a holiday; F18: a student of another batch answers.
alter table public.batch_holidays disable trigger user;
insert into public.batch_holidays (batch_id, branch_id, academic_year_id, starts_on, ends_on, reason) values
  ('46000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000001', '2026-11-04', '2026-11-04', 'Diwali');
alter table public.batch_holidays enable trigger user;
alter table public.submissions disable trigger user;
insert into public.submissions (assignment_id, student_id, batch_id, branch_id, academic_year_id) values
  ('4a000000-0000-4000-8000-0000000000e1', '10000000-0000-4000-8000-000000000008', '46000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000001');
alter table public.submissions enable trigger user;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002"}', true);
select is((select lectures from public.report_teacher_performance('20000000-0000-4000-8000-00000000000a', '2026-11-01', '2026-11-30')),
  2, 'a lecture on a holiday is not held');
select is((select completion_percent from public.report_teacher_performance('20000000-0000-4000-8000-00000000000a', '2026-11-01', '2026-11-30')),
  50.0::numeric, 'answers from students outside the class do not count');
reset role;

select * from finish();
rollback;
