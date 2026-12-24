-- Unit 31a: exams and marks (manage, enter, publish, read, rights).
begin;
create extension if not exists pgtap with schema extensions;
select plan(45);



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

-- Unit 31 fixtures: the Maths A + Science A subject list of Batch A.
select set_config('t.subjects', '[{"subject_id":"45000000-0000-4000-8000-00000000000a","max_marks":50,"pass_marks":18,"exam_date":"2088-09-10"},{"subject_id":"45000000-0000-4000-8000-0000000000ac","max_marks":50,"pass_marks":18}]', true);
select set_config('t.y', '40000000-0000-4000-8000-000000000001', true);

-- Academics Admin sets up the exam.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002"}', true);
select set_config('t.e', public.save_exam(null, '46000000-0000-4000-8000-00000000000a', 'Unit test 1',
  '2088-09-10', '2088-09-14', current_setting('t.subjects')::jsonb)::text, true);
select isnt(current_setting('t.e'), '', 'An Academics Admin sets up an exam with two subjects');
select throws_ok(
  format($f$select public.save_exam(null, %L, 'X', '2089-06-10', '2089-06-12', %L::jsonb)$f$,
    '46000000-0000-4000-8000-00000000000a', current_setting('t.subjects')),
  '23514', null, 'Dates must be inside the academic year'
);
select throws_ok(
  format($f$select public.save_exam(null, %L, 'X', '2088-09-01', '2088-12-01', %L::jsonb)$f$,
    '46000000-0000-4000-8000-00000000000a', current_setting('t.subjects')),
  '23514', null, 'An exam is at most 60 days long'
);
select throws_ok(
  $$select public.save_exam(null, '46000000-0000-4000-8000-00000000000a', 'X', '2088-09-10', '2088-09-14',
      '[{"subject_id":"45000000-0000-4000-8000-00000000000b","max_marks":50,"pass_marks":18}]')$$,
  '23514', null, 'Only subjects of the batch'
);
select throws_ok(
  $$select public.save_exam(null, '46000000-0000-4000-8000-00000000000a', 'X', '2088-09-10', '2088-09-14',
      '[{"subject_id":"45000000-0000-4000-8000-00000000000a","max_marks":50,"pass_marks":60}]')$$,
  '23514', null, 'Pass marks cannot pass the maximum'
);
select throws_ok(
  $$select public.save_exam(null, '46000000-0000-4000-8000-00000000000a', 'X', '2088-09-10', '2088-09-14',
      '[{"subject_id":"45000000-0000-4000-8000-00000000000a","max_marks":50,"pass_marks":18},{"subject_id":"45000000-0000-4000-8000-00000000000a","max_marks":20,"pass_marks":7}]')$$,
  '23514', null, 'A subject only once'
);
select throws_ok(
  $$select public.save_exam(null, '46000000-0000-4000-8000-00000000000a', 'X', '2088-09-10', '2088-09-14',
      '[{"subject_id":"45000000-0000-4000-8000-00000000000a","max_marks":50,"pass_marks":18,"exam_date":"2088-10-01"}]')$$,
  '23514', null, 'A subject date falls within the exam'
);

-- Others cannot manage.
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000004"}', true);
select throws_ok(
  format($f$select public.save_exam(null, %L, 'X', '2088-09-10', '2088-09-14', %L::jsonb)$f$,
    '46000000-0000-4000-8000-00000000000a', current_setting('t.subjects')),
  '42501', null, 'A teacher cannot set up exams'
);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000003"}', true);
select throws_ok(
  format('select public.publish_exam_results(%L)', current_setting('t.e')),
  '42501', null, 'An Admin of another branch cannot publish'
);

-- The teacher enters Maths marks.
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000004"}', true);
select results_eq(
  format($f$select x ->> 'subject_name', (x ->> 'can_enter')::boolean
            from jsonb_array_elements(public.exam_detail(%L) -> 'subjects') x$f$, current_setting('t.e')),
  $$values ('Maths A'::text, true), ('Science A'::text, false)$$,
  'The teacher sees the exam and may enter only their subject'
);
reset role;
select set_config('t.m', (select id::text from public.exam_subjects where exam_id = current_setting('t.e')::uuid and position = 1), true);
select set_config('t.s', (select id::text from public.exam_subjects where exam_id = current_setting('t.e')::uuid and position = 2), true);
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000004"}', true);
select is(
  public.save_exam_marks(current_setting('t.m')::uuid,
    '[{"student_id":"10000000-0000-4000-8000-000000000005","marks":42.5},{"student_id":"10000000-0000-4000-8000-000000000031","absent":true}]'),
  2, 'Marks and an absence are saved together'
);
select throws_ok(
  format($f$select public.save_exam_marks(%L, '[{"student_id":"10000000-0000-4000-8000-000000000005","marks":30}]')$f$, current_setting('t.s')),
  '42501', null, 'Not for a subject they do not teach'
);
select throws_ok(
  format($f$select public.save_exam_marks(%L, '[{"student_id":"10000000-0000-4000-8000-000000000005","marks":50.5}]')$f$, current_setting('t.m')),
  '23514', null, 'Marks cannot pass the maximum'
);
select throws_ok(
  format($f$select public.save_exam_marks(%L, '[{"student_id":"10000000-0000-4000-8000-000000000005","marks":12.25}]')$f$, current_setting('t.m')),
  '23514', null, 'Marks go in halves'
);
select throws_ok(
  format($f$select public.save_exam_marks(%L, '[{"student_id":"10000000-0000-4000-8000-000000000005","marks":12,"absent":true}]')$f$, current_setting('t.m')),
  '23514', null, 'Absent has no marks'
);
select throws_ok(
  format($f$select public.save_exam_marks(%L, '[{"student_id":"10000000-0000-4000-8000-000000000008","marks":12}]')$f$, current_setting('t.m')),
  '23514', null, 'Only students of the batch'
);
select results_eq(
  format('select full_name, marks, absent, entered from public.exam_marks_sheet(%L)', current_setting('t.m')),
  $$values ('Aarav Test'::text, null::numeric, true, true), ('Test Student'::text, 42.5::numeric, false, true)$$,
  'The marks sheet lists every student of the batch'
);
select lives_ok(
  format($f$select public.save_exam_marks(%L, '[{"student_id":"10000000-0000-4000-8000-000000000031"}]')$f$, current_setting('t.m')),
  'An entry can be cleared'
);
select is(
  (select count(*) from public.exam_marks where exam_subject_id = current_setting('t.m')::uuid),
  1::bigint, 'so only one entry is left'
);

-- Subjects with marks are protected.
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002"}', true);
select throws_ok(
  format($f$select public.save_exam(%L, null, 'Unit test 1', '2088-09-10', '2088-09-14',
    '[{"subject_id":"45000000-0000-4000-8000-00000000000a","max_marks":40,"pass_marks":14},{"subject_id":"45000000-0000-4000-8000-0000000000ac","max_marks":50,"pass_marks":18}]')$f$,
    current_setting('t.e')),
  '23514', null, 'The maximum cannot drop below a mark'
);
select throws_ok(
  format($f$select public.save_exam(%L, null, 'Unit test 1', '2088-09-10', '2088-09-14',
    '[{"subject_id":"45000000-0000-4000-8000-0000000000ac","max_marks":50,"pass_marks":18}]')$f$,
    current_setting('t.e')),
  '23514', null, 'A subject with marks cannot be removed'
);
select lives_ok(
  format($f$select public.save_exam(%L, null, 'Unit test 1 (revised)', '2088-09-10', '2088-09-15',
    '[{"subject_id":"45000000-0000-4000-8000-0000000000ac","max_marks":100,"pass_marks":35},{"subject_id":"45000000-0000-4000-8000-00000000000a","max_marks":50,"pass_marks":18}]')$f$,
    current_setting('t.e')),
  'Subjects can be reordered and changed'
);
select results_eq(
  format($f$select x ->> 'subject_name', (x ->> 'max_marks')::int, (x ->> 'entered')::int
            from jsonb_array_elements(public.exam_detail(%L) -> 'subjects') x$f$, current_setting('t.e')),
  $$values ('Science A'::text, 100, 0), ('Maths A'::text, 50, 1)$$,
  'in the new order, keeping the marks'
);
select lives_ok(
  format($f$select public.save_exam_marks(%L, '[{"student_id":"10000000-0000-4000-8000-000000000031","marks":30}]')$f$, current_setting('t.m')),
  'An Academics Admin may enter marks too'
);

-- Students see nothing before publishing.
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000005"}', true);
select is(public.student_exam_results(null, current_setting('t.y')::uuid), '[]'::jsonb, 'Students see no results before publishing');
select is((select count(*) from public.exams), 0::bigint, 'nor the exam');
select throws_ok(
  format('select public.publish_exam_results(%L)', current_setting('t.e')),
  '42501', null, 'and cannot publish'
);

-- Publish
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002"}', true);
select lives_ok(format('select public.publish_exam_results(%L)', current_setting('t.e')), 'The Admin publishes the results');
select throws_ok(
  format('select public.publish_exam_results(%L)', current_setting('t.e')),
  '23514', null, 'once'
);
select results_eq(
  format('select marks_entered, marks_expected from public.exam_list(null, %L)', current_setting('t.y')),
  $$values (2, 4)$$,
  'The list shows how many marks are in'
);
reset role;
select is(
  (select count(*) from public.notifications where kind = 'exam_results' and data ->> 'screen' = '/student/me/exams'
   and user_id in ('10000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000031')),
  2::bigint, 'Both students are told'
);

-- Students read their own results.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000005"}', true);
select results_eq(
  format($f$select x ->> 'subject_name', (x ->> 'marks')::numeric, (x ->> 'max_marks')::int
            from jsonb_array_elements(public.student_exam_results(null, %L) -> 0 -> 'subjects') x$f$, current_setting('t.y')),
  $$values ('Science A'::text, null::numeric, 100), ('Maths A'::text, 42.5::numeric, 50)$$,
  'The student sees their marks once published'
);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000031"}', true);
select is((select count(*) from public.exam_marks), 1::bigint, 'A student reads only their own marks');
select is(
  (public.student_exam_results('10000000-0000-4000-8000-000000000005', current_setting('t.y')::uuid) -> 0 -> 'subjects' -> 1 ->> 'marks')::numeric,
  30.0, 'and cannot ask for another student''s'
);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000004"}', true);
select is(
  (public.student_exam_results('10000000-0000-4000-8000-000000000005', current_setting('t.y')::uuid) -> 0 -> 'subjects' -> 0 ->> 'marks')::numeric,
  42.5, 'The batch''s teacher reads a student''s results'
);

-- Past results stay visible after the student leaves the batch (owner decision).
reset role;
alter table public.enrolments disable trigger user;
update public.enrolments set status = 'completed', ends_on = '2089-05-31'
where student_id = '10000000-0000-4000-8000-000000000005' and batch_id = '46000000-0000-4000-8000-00000000000a';
alter table public.enrolments enable trigger user;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000005"}', true);
select is(
  (public.student_exam_results(null, current_setting('t.y')::uuid) -> 0 -> 'subjects' -> 1 ->> 'marks')::numeric,
  42.5, 'A student still sees results of a batch they have left'
);
select is((select count(*) from public.exams), 1::bigint, 'and the exam itself');
reset role;
alter table public.enrolments disable trigger user;
update public.enrolments set status = 'active', ends_on = null
where student_id = '10000000-0000-4000-8000-000000000005' and batch_id = '46000000-0000-4000-8000-00000000000a';
alter table public.enrolments enable trigger user;
set local role authenticated;

-- Teachers see marks of their own subjects only (owner decision 2026-12-14).
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002"}', true);
select lives_ok(
  format($f$select public.save_exam_marks(%L, '[{"student_id":"10000000-0000-4000-8000-000000000005","marks":70}]')$f$, current_setting('t.s')),
  'The Academics Admin enters a Science mark'
);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000004"}', true);
select is(
  jsonb_array_length(public.student_exam_results('10000000-0000-4000-8000-000000000005', current_setting('t.y')::uuid) -> 0 -> 'subjects'),
  1, 'The Maths teacher gets only Maths in a student''s results'
);
select is((select count(*) from public.exam_marks_sheet(current_setting('t.s')::uuid)), 0::bigint, 'and no Science marks sheet');
select is(
  (select count(*) from public.exam_marks where exam_subject_id = current_setting('t.s')::uuid),
  0::bigint, 'nor Science marks from the table'
);

-- Past years; delete.
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002"}', true);
select throws_ok(
  $$select public.save_exam(null, '46000000-0000-4000-8000-0000000000a0', 'Old', '2000-09-10', '2000-09-12',
      '[{"subject_id":"45000000-0000-4000-8000-00000000000a","max_marks":50,"pass_marks":18}]')$$,
  '23514', null, 'Past years are read-only'
);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000004"}', true);
select throws_ok(format('select public.delete_exam(%L)', current_setting('t.e')), '42501', null, 'A teacher cannot delete an exam');
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002"}', true);
select lives_ok(format('select public.delete_exam(%L)', current_setting('t.e')), 'The Admin deletes it');
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000005"}', true);
select is(public.student_exam_results(null, current_setting('t.y')::uuid), '[]'::jsonb, 'and its results are gone for students');
reset role;

select * from finish();
rollback;
