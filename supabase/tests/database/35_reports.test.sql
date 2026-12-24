-- Unit 36: reports (rights, periods and the numbers).
begin;
create extension if not exists pgtap with schema extensions;
select plan(18);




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

-- Batch A's fee; Test Student's plan with one payment; two lectures with
-- attendance; a published exam (Maths A out of 100) and an unpublished one.
insert into public.batch_fees (batch_id, installment_1_paise, installment_1_due_on,
                               installment_2_paise, installment_2_due_on)
values ('46000000-0000-4000-8000-00000000000a', 500000, '2088-07-10', 300000, '2088-11-10');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002"}', true);
select set_config('t.p', public.create_fee_plan('10000000-0000-4000-8000-000000000005')::text, true);
reset role;
select set_config('request.jwt.claims', '', true);
insert into public.payments (plan_id, student_id, branch_id, academic_year_id, amount_paise, mode, paid_on, received_by)
values (current_setting('t.p')::uuid, '10000000-0000-4000-8000-000000000005', '20000000-0000-4000-8000-00000000000a',
        '40000000-0000-4000-8000-000000000001', 200000, 'cash', '2088-08-01', '10000000-0000-4000-8000-000000000002');
insert into public.lectures (id, batch_id, branch_id, academic_year_id, subject_id, teacher_id, starts_at, ends_at, status) values
  ('48000000-0000-4000-8000-0000000000d1', '46000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-00000000000a',
   '40000000-0000-4000-8000-000000000001', '45000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000004',
   '2088-08-05 10:00+05:30', '2088-08-05 11:00+05:30', 'scheduled'),
  ('48000000-0000-4000-8000-0000000000d2', '46000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-00000000000a',
   '40000000-0000-4000-8000-000000000001', '45000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000004',
   '2088-08-06 10:00+05:30', '2088-08-06 11:00+05:30', 'scheduled');
insert into public.attendance (lecture_id, student_id, batch_id, branch_id, academic_year_id, status) values
  ('48000000-0000-4000-8000-0000000000d1', '10000000-0000-4000-8000-000000000005', '46000000-0000-4000-8000-00000000000a',
   '20000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000001', 'present'),
  ('48000000-0000-4000-8000-0000000000d1', '10000000-0000-4000-8000-000000000031', '46000000-0000-4000-8000-00000000000a',
   '20000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000001', 'absent'),
  ('48000000-0000-4000-8000-0000000000d2', '10000000-0000-4000-8000-000000000005', '46000000-0000-4000-8000-00000000000a',
   '20000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000001', 'late'),
  ('48000000-0000-4000-8000-0000000000d2', '10000000-0000-4000-8000-000000000031', '46000000-0000-4000-8000-00000000000a',
   '20000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000001', 'present');
insert into public.exams (id, batch_id, branch_id, academic_year_id, name, starts_on, ends_on,
                          results_published_at, created_by) values
  ('47000000-0000-4000-8000-0000000000f1', '46000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-00000000000a',
   '40000000-0000-4000-8000-000000000001', 'Unit test', '2088-09-01', '2088-09-02', now(), '10000000-0000-4000-8000-000000000002'),
  ('47000000-0000-4000-8000-0000000000f2', '46000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-00000000000a',
   '40000000-0000-4000-8000-000000000001', 'Not out yet', '2088-10-01', '2088-10-02', null, '10000000-0000-4000-8000-000000000002');
insert into public.exam_subjects (id, exam_id, subject_id, max_marks, pass_marks, position) values
  ('49000000-0000-4000-8000-0000000000f1', '47000000-0000-4000-8000-0000000000f1', '45000000-0000-4000-8000-00000000000a', 100, 35, 1),
  ('49000000-0000-4000-8000-0000000000f2', '47000000-0000-4000-8000-0000000000f2', '45000000-0000-4000-8000-00000000000a', 100, 35, 1);
insert into public.exam_marks (exam_subject_id, student_id, batch_id, branch_id, academic_year_id, marks, absent) values
  ('49000000-0000-4000-8000-0000000000f1', '10000000-0000-4000-8000-000000000005', '46000000-0000-4000-8000-00000000000a',
   '20000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000001', 80, false),
  ('49000000-0000-4000-8000-0000000000f1', '10000000-0000-4000-8000-000000000031', '46000000-0000-4000-8000-00000000000a',
   '20000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000001', 30, false),
  ('49000000-0000-4000-8000-0000000000f2', '10000000-0000-4000-8000-000000000005', '46000000-0000-4000-8000-00000000000a',
   '20000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000001', 10, false);
set local role authenticated;

-- Rights.
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002"}', true);
select throws_ok(
  $$select * from public.report_attendance('20000000-0000-4000-8000-00000000000a', '2088-08-01', '2088-08-31')$$,
  '42501', null, 'An Admin without the Reports switch cannot run reports'
);
reset role;
insert into public.admin_permissions (user_id, permission) values
  ('10000000-0000-4000-8000-000000000002', 'reports'),
  ('10000000-0000-4000-8000-000000000003', 'reports');
set local role authenticated;
select throws_ok(
  $$select * from public.report_attendance('20000000-0000-4000-8000-00000000000b', '2088-08-01', '2088-08-31')$$,
  '42501', null, 'nor for another branch'
);
select throws_ok(
  $$select * from public.report_attendance(null, '2088-08-01', '2088-08-31')$$,
  '42501', null, 'nor for every branch'
);
select throws_ok(
  $$select * from public.report_attendance('20000000-0000-4000-8000-00000000000a', '2088-08-31', '2088-08-01')$$,
  '23514', null, 'The period must run forwards'
);
select throws_ok(
  $$select * from public.report_fee_collection('20000000-0000-4000-8000-00000000000a', '2088-01-01', '2089-03-01')$$,
  '23514', null, 'and be at most a year long'
);

-- The numbers (Admin A: Reports and Fees).
select results_eq(
  $$select paid_on, full_name, batch_name, mode, amount_paise, received_by from public.report_fee_collection('20000000-0000-4000-8000-00000000000a', '2088-08-01', '2088-08-31')$$,
  $$values ('2088-08-01'::date, 'Test Student'::text, 'Batch A'::text, 'cash'::text, 200000::bigint, 'Test Admin A'::text)$$,
  'Fee collection lists the payments of the period'
);
select is(
  (select count(*)::int from public.report_fee_collection('20000000-0000-4000-8000-00000000000a', '2088-08-02', '2088-08-31')),
  0, 'and only those'
);
select results_eq(
  $$select full_name, total_paise, paid_paise, due_now_paise, outstanding_paise from public.report_dues('20000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000001')$$,
  $$values ('Test Student'::text, 800000::bigint, 200000::bigint, 0::bigint, 600000::bigint)$$,
  'Dues list who still owes for the year'
);
select results_eq(
  $$select full_name, lectures, present, late, absent, percent from public.report_attendance('20000000-0000-4000-8000-00000000000a', '2088-08-01', '2088-08-31')$$,
  $$values ('Aarav Test'::text, 2, 1, 0, 1, 50.0::numeric), ('Test Student'::text, 2, 1, 1, 0, 100.0::numeric)$$,
  'Attendance per student (late counts as attended)'
);
select is(
  (select count(*)::int from public.report_attendance('20000000-0000-4000-8000-00000000000a', '2088-08-06', '2088-08-31')
   where lectures = 1),
  2, 'within the period'
);

-- Approved leave counts neither way (audit F06).
reset role;
insert into public.lectures (id, batch_id, branch_id, academic_year_id, subject_id, teacher_id, starts_at, ends_at, status) values
  ('48000000-0000-4000-8000-0000000000d3', '46000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-00000000000a',
   '40000000-0000-4000-8000-000000000001', '45000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000004',
   '2088-08-07 10:00+05:30', '2088-08-07 11:00+05:30', 'scheduled');
insert into public.attendance (lecture_id, student_id, batch_id, branch_id, academic_year_id, status) values
  ('48000000-0000-4000-8000-0000000000d3', '10000000-0000-4000-8000-000000000031', '46000000-0000-4000-8000-00000000000a',
   '20000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000001', 'on_leave');
select is(
  public.stat_attendance('20000000-0000-4000-8000-00000000000a', '2088-08-01', '2088-08-31'),
  75.0, 'The dashboard leaves approved leave out of the total'
);
set local role authenticated;
select results_eq(
  $$select lectures, percent, on_leave from public.report_attendance('20000000-0000-4000-8000-00000000000a', '2088-08-01', '2088-08-31')
    where full_name = 'Aarav Test'$$,
  $$values (2, 50.0::numeric, 1)$$,
  'and so does the report row, which shows the leave separately'
);
select results_eq(
  $$select exam_name, subject_name, appeared, absent, average_percent, highest_percent, lowest_percent, pass_percent from public.report_class_performance('20000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000001')$$,
  $$values ('Unit test'::text, 'Maths A'::text, 2, 0, 55.0::numeric, 80.0::numeric, 30.0::numeric, 50.0::numeric)$$,
  'Class performance per published exam and subject'
);

-- Admin B: Reports but no Fees.
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000003"}', true);
select lives_ok(
  $$select * from public.report_attendance('20000000-0000-4000-8000-00000000000b', '2088-08-01', '2088-08-31')$$,
  'An Admin with the Reports switch runs the attendance report'
);
select throws_ok(
  $$select * from public.report_dues('20000000-0000-4000-8000-00000000000b')$$,
  '42501', null, 'but money reports also need the Fees switch'
);

-- SuperAdmin, teacher, student.
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000001"}', true);
select is(
  (select count(*)::int from public.report_attendance(null, '2088-08-01', '2088-08-31')),
  2, 'The SuperAdmin runs reports across all branches'
);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000004"}', true);
select throws_ok(
  $$select * from public.report_class_performance('20000000-0000-4000-8000-00000000000a')$$,
  '42501', null, 'A teacher cannot'
);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000005"}', true);
select throws_ok(
  $$select * from public.report_dues('20000000-0000-4000-8000-00000000000a')$$,
  '42501', null, 'nor a student'
);

select * from finish();
rollback;
