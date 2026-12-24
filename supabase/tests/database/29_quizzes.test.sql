-- Unit 30a: quizzes (build, publish, attempt, marks, flag, rights).
begin;
create extension if not exists pgtap with schema extensions;
select plan(41);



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

-- Unit 30 fixtures: quizzes start switched off.
update public.app_settings set value = value || '{"quizzes": false}'::jsonb where key = 'features';
update public.quizzes set deleted_at = now() where deleted_at is null;
select set_config('t.qs', '[{"kind":"mcq","prompt":"2 + 2 = ?","options":["3","4","5"],"correct":2,"marks":2},{"kind":"mcq","prompt":"Square of 3?","options":["6","9"],"correct":2,"marks":1},{"kind":"written","prompt":"State Pythagoras theorem.","marks":5}]', true);

-- Switched off
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000004"}', true);
select throws_ok(
  $$select public.save_quiz(null, '46000000-0000-4000-8000-00000000000a', '45000000-0000-4000-8000-00000000000a',
      'Quiz', null, now() + interval '2 days', '[]')$$,
  '42501', null, 'Quizzes are refused while the flag is off'
);
reset role;
update public.app_settings set value = value || '{"quizzes": true}'::jsonb where key = 'features';

-- The teacher builds.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000004"}', true);
select set_config('t.q', public.save_quiz(null, '46000000-0000-4000-8000-00000000000a', '45000000-0000-4000-8000-00000000000a',
  'Algebra quiz 1', 'Answer all.', now() + interval '2 days', current_setting('t.qs')::jsonb)::text, true);
select isnt(current_setting('t.q'), '', 'An assigned teacher saves a draft quiz with three questions');
select throws_ok(
  $$select public.save_quiz(null, '46000000-0000-4000-8000-00000000000a', '45000000-0000-4000-8000-0000000000ac',
      'Science', null, now() + interval '2 days', '[]')$$,
  '42501', null, 'Not for a subject they do not teach'
);
select throws_ok(
  $$select public.save_quiz(null, '46000000-0000-4000-8000-00000000000a', '45000000-0000-4000-8000-00000000000a',
      'Bad', null, now() + interval '2 days',
      '[{"kind":"mcq","prompt":"Pick","options":["a","b","c"],"correct":4,"marks":1}]')$$,
  '23514', null, 'The right option must be one of the options'
);
select throws_ok(
  $$select public.save_quiz(null, '46000000-0000-4000-8000-00000000000a', '45000000-0000-4000-8000-00000000000a',
      'Bad', null, now() + interval '2 days',
      '[{"kind":"mcq","prompt":"Pick","options":["only one"],"correct":1,"marks":1}]')$$,
  '23514', null, 'Multiple choice needs two options at least'
);
select throws_ok(
  $$select public.save_quiz(null, '46000000-0000-4000-8000-00000000000a', '45000000-0000-4000-8000-00000000000a',
      'Bad', null, now() + interval '2 days', '[{"kind":"written","prompt":"Why?","marks":0}]')$$,
  '23514', null, 'A question is worth 1 to 100 marks'
);
select throws_ok(
  $$select public.save_quiz(null, '46000000-0000-4000-8000-00000000000a', '45000000-0000-4000-8000-00000000000a',
      'Late', null, now() - interval '1 minute', '[]')$$,
  '23514', null, 'A new quiz does not close in the past'
);
select set_config('t.q2', public.save_quiz(null, '46000000-0000-4000-8000-00000000000a', '45000000-0000-4000-8000-00000000000a',
  'Empty quiz', null, now() + interval '1 day', null)::text, true);
select throws_ok(
  format('select public.publish_quiz(%L)', current_setting('t.q2')),
  '23514', null, 'A quiz without questions cannot be published'
);
select results_eq(
  format($f$select title, status, questions, total_marks from public.quiz_list(%L, %L) where id = %L$f$,
    '46000000-0000-4000-8000-00000000000a', '45000000-0000-4000-8000-00000000000a', current_setting('t.q')),
  $$values ('Algebra quiz 1'::text, 'draft'::text, 3, 8)$$,
  'Staff see the draft with its questions and total marks'
);

-- Students do not see drafts.
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000005"}', true);
select is(
  (select count(*) from public.quiz_list('46000000-0000-4000-8000-00000000000a', '45000000-0000-4000-8000-00000000000a')),
  0::bigint, 'A student does not see draft quizzes'
);
select is(public.quiz_detail(current_setting('t.q')::uuid), null, 'nor open one');

-- Admin B (other branch) cannot publish; the teacher can.
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000003"}', true);
select throws_ok(
  format('select public.publish_quiz(%L)', current_setting('t.q')),
  '42501', null, 'An Admin of another branch cannot publish'
);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000004"}', true);
select lives_ok(format('select public.publish_quiz(%L)', current_setting('t.q')), 'The teacher publishes');
select throws_ok(
  format('select public.publish_quiz(%L)', current_setting('t.q')),
  '23514', null, 'Not twice'
);
reset role;
select is(
  (select count(*) from public.notifications
   where kind = 'quiz_new' and data ->> 'screen' = '/student/classroom/quiz/' || current_setting('t.q')),
  2::bigint, 'Both students of the batch are told'
);
select set_config('t.x1', (select id::text from public.quiz_questions where quiz_id = current_setting('t.q')::uuid and position = 1), true);
select set_config('t.x2', (select id::text from public.quiz_questions where quiz_id = current_setting('t.q')::uuid and position = 2), true);
select set_config('t.x3', (select id::text from public.quiz_questions where quiz_id = current_setting('t.q')::uuid and position = 3), true);

-- The student opens it: no right options before the close.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000005"}', true);
select is(
  (select count(*) from jsonb_array_elements(public.quiz_detail(current_setting('t.q')::uuid) -> 'questions') x
   where x ->> 'correct' is not null),
  0::bigint, 'A student gets the questions without the right options'
);
select is(
  jsonb_array_length(public.quiz_detail(current_setting('t.q')::uuid) -> 'questions'),
  3, 'with all three questions'
);
select throws_ok(
  'select count(*) from public.quiz_questions',
  '42501', null, 'and cannot read the questions table directly'
);
select lives_ok(
  format('select public.submit_quiz(%L, %L::jsonb)', current_setting('t.q'),
    jsonb_build_array(
      jsonb_build_object('question_id', current_setting('t.x1'), 'choice', 2),
      jsonb_build_object('question_id', current_setting('t.x2'), 'choice', 1),
      jsonb_build_object('question_id', current_setting('t.x3'), 'text', 'a² + b² = c²'))::text),
  'The student submits'
);
select throws_ok(
  format('select public.submit_quiz(%L, %L::jsonb)', current_setting('t.q'), '[]'),
  '23514', null, 'only once'
);
select results_eq(
  format($f$select (x ->> 'marks')::numeric from jsonb_array_elements(public.quiz_attempt_view(%L) -> 'answers') x order by (x ->> 'position')::int$f$,
    current_setting('t.q')),
  $$values (null::numeric), (null::numeric), (null::numeric)$$,
  'Marks for each question stay hidden from the student until the quiz closes'
);
select is(public.quiz_attempt_view(current_setting('t.q')::uuid) ->> 'marks', null, 'so there is no total yet');
select is(
  (select count(*) from jsonb_array_elements(public.quiz_attempt_view(current_setting('t.q')::uuid) -> 'answers') x
   where x ->> 'correct' is not null),
  0::bigint, 'The result does not show right options before the close'
);

-- Aarav submits nothing: graded at once with 0.
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000031"}', true);
select lives_ok(format('select public.submit_quiz(%L, %L::jsonb)', current_setting('t.q'), '[]'), 'An empty attempt is accepted');
select is((public.quiz_attempt_view(current_setting('t.q')::uuid) ->> 'marks')::numeric, 0.0, 'and graded 0 at once');
select is((select count(*) from public.quiz_attempts), 1::bigint, 'A student reads only their own attempt');

-- Questions lock after an attempt; the title and closing time may change.
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000004"}', true);
select throws_ok(
  format('select public.save_quiz(%L, null, null, %L, null, now() + interval %L, %L::jsonb)',
    current_setting('t.q'), 'Algebra quiz 1', '3 days', current_setting('t.qs')),
  '23514', null, 'Questions are locked once a student has submitted'
);
select lives_ok(
  format('select public.save_quiz(%L, null, null, %L, null, now() + interval %L, null)',
    current_setting('t.q'), 'Algebra quiz 1 (Ch 2)', '3 days'),
  'but the title and closing time can change'
);

-- Marking
select results_eq(
  format('select full_name, waiting from public.quiz_attempt_list(%L)', current_setting('t.q')),
  $$values ('Test Student'::text, 1), ('Aarav Test'::text, 0)$$,
  'Staff see attempts waiting for marks first'
);
select throws_ok(
  format('select public.grade_quiz_attempt(%L, %L::jsonb, null)',
    public.quiz_attempt_view(current_setting('t.q')::uuid, (select a.id from public.quiz_attempts a where a.student_id = '10000000-0000-4000-8000-000000000005')) ->> 'attempt_id',
    jsonb_build_array(jsonb_build_object('question_id', current_setting('t.x3'), 'marks', 6))::text),
  '23514', null, 'Marks cannot pass the question''s'
);
select throws_ok(
  format('select public.grade_quiz_attempt(%L, %L::jsonb, null)',
    (select a.id from public.quiz_attempts a where a.student_id = '10000000-0000-4000-8000-000000000005'),
    jsonb_build_array(jsonb_build_object('question_id', current_setting('t.x3'), 'marks', 2.25))::text),
  '23514', null, 'and go in halves'
);
select lives_ok(
  format('select public.grade_quiz_attempt(%L, %L::jsonb, %L)',
    (select a.id from public.quiz_attempts a where a.student_id = '10000000-0000-4000-8000-000000000005'),
    jsonb_build_array(jsonb_build_object('question_id', current_setting('t.x3'), 'marks', 4.5))::text,
    'Good, write the formula too.'),
  'The teacher marks the written answer'
);
reset role;
select is(
  (select marks from public.quiz_attempts where student_id = '10000000-0000-4000-8000-000000000005'),
  6.5, 'The total is 2 + 0 + 4.5'
);
select is(
  (select count(*) from public.notifications where kind = 'quiz_graded'
   and user_id = '10000000-0000-4000-8000-000000000005'),
  1::bigint, 'and the student is told'
);

-- After the close: right options shown, no more attempts.
update public.quizzes set closes_at = now() - interval '1 minute' where id = current_setting('t.q')::uuid;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000005"}', true);
select is(
  (select count(*) from jsonb_array_elements(public.quiz_attempt_view(current_setting('t.q')::uuid) -> 'answers') x
   where x ->> 'correct' is not null),
  2::bigint, 'After the close the student sees the right options'
);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000004"}', true);
select lives_ok(
  format('select public.save_quiz(%L, null, null, %L, null, now() + interval %L, %L::jsonb)',
    current_setting('t.q2'), 'Quick check', '1 day', '[{"kind":"mcq","prompt":"1 + 1?","options":["2","3"],"correct":1,"marks":1}]'),
  'A draft gets questions'
);
select lives_ok(format('select public.publish_quiz(%L)', current_setting('t.q2')), 'and is published');
reset role;
update public.quizzes set closes_at = now() - interval '1 minute' where id = current_setting('t.q2')::uuid;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000031"}', true);
select throws_ok(
  format('select public.submit_quiz(%L, %L::jsonb)', current_setting('t.q2'), '[]'),
  '23514', null, 'No attempt after the closing time'
);

-- Past year read-only (for Admins; the SuperAdmin may correct); delete
-- hides it from students.
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002"}', true);
select throws_ok(
  $$select public.save_quiz(null, '46000000-0000-4000-8000-0000000000a0', '45000000-0000-4000-8000-00000000000a',
      'Old', null, now() + interval '1 day', '[]')$$,
  '23514', null, 'Past years are read-only'
);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000004"}', true);
select lives_ok(format('select public.delete_quiz(%L)', current_setting('t.q')), 'The author deletes the quiz');
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000005"}', true);
select is(
  (select count(*) from public.quiz_list('46000000-0000-4000-8000-00000000000a', '45000000-0000-4000-8000-00000000000a')),
  1::bigint, 'Students then see only the other quiz'
);
reset role;

select * from finish();
rollback;
