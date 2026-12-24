-- Unit 32a: report cards (who may make them, the PDF data, linking, who sees them).
begin;
create extension if not exists pgtap with schema extensions;
select plan(27);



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
-- end fixtures

-- An exam of Batch A with Maths and Science; marks in, results published.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002"}', true);
select set_config('t.e', public.save_exam(null, '46000000-0000-4000-8000-00000000000a', 'Unit test 1',
  '2088-09-10', '2088-09-14',
  '[{"subject_id":"45000000-0000-4000-8000-00000000000a","max_marks":50,"pass_marks":18},{"subject_id":"45000000-0000-4000-8000-0000000000ac","max_marks":50,"pass_marks":18}]')::text, true);
select set_config('t.u', public.save_exam(null, '46000000-0000-4000-8000-00000000000a', 'Unit test 2',
  '2088-10-10', '2088-10-12',
  '[{"subject_id":"45000000-0000-4000-8000-00000000000a","max_marks":25,"pass_marks":9}]')::text, true);
reset role;
select set_config('t.m', (select id::text from public.exam_subjects where exam_id = current_setting('t.e')::uuid and position = 1), true);
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002"}', true);
select set_config('t.n', public.save_exam_marks(current_setting('t.m')::uuid,
  '[{"student_id":"10000000-0000-4000-8000-000000000005","marks":42.5},{"student_id":"10000000-0000-4000-8000-000000000031","absent":true}]')::text, true);
do $$ begin perform public.publish_exam_results(current_setting('t.e')::uuid); end $$;

-- Who may make them.
select throws_ok(
  format('select public.report_card_targets(%L)', current_setting('t.u')),
  '23514', null, 'Not before the results are published'
);
select results_eq(
  format('select x from public.report_card_targets(%L) x order by x', current_setting('t.e')),
  $$values ('10000000-0000-4000-8000-000000000005'::uuid), ('10000000-0000-4000-8000-000000000031'::uuid)$$,
  'An Academics Admin makes them for every student of the exam'
);
select results_eq(
  format($f$select x from public.report_card_targets(%L, array['10000000-0000-4000-8000-000000000031']::uuid[]) x$f$, current_setting('t.e')),
  $$values ('10000000-0000-4000-8000-000000000031'::uuid)$$,
  'or for chosen students'
);
select throws_ok(
  format($f$select public.report_card_targets(%L, array['10000000-0000-4000-8000-000000000008']::uuid[])$f$, current_setting('t.e')),
  '23514', null, 'Only students of the exam'
);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000004"}', true);
select throws_ok(
  format('select public.report_card_targets(%L)', current_setting('t.e')),
  '42501', null, 'A teacher cannot make report cards'
);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000003"}', true);
select throws_ok(
  format('select public.report_card_targets(%L)', current_setting('t.e')),
  '42501', null, 'An Admin of another branch cannot'
);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000005"}', true);
select throws_ok(
  format('select public.report_card_targets(%L)', current_setting('t.e')),
  '42501', null, 'A student cannot'
);
select throws_ok(
  format($f$select public.report_card_for_pdf(%L, '10000000-0000-4000-8000-000000000005')$f$, current_setting('t.e')),
  '42501', null, 'The PDF data is for the Edge Function only'
);
select throws_ok(
  format($f$select public.attach_report_card(%L, '10000000-0000-4000-8000-000000000005', 'k', 10, null)$f$, current_setting('t.e')),
  '42501', null, 'and so is linking the file'
);

-- The Edge Function (service role) reads the data and links the PDF.
reset role;
select is(
  (select jsonb_build_object('name', d ->> 'student_name', 'exam', d ->> 'exam_name',
     'subjects', jsonb_array_length(d -> 'subjects'),
     'maths', d -> 'subjects' -> 0 -> 'marks', 'science', d -> 'subjects' -> 1 -> 'entered',
     'average', d -> 'subjects' -> 0 -> 'class_average', 'has_attendance', d ? 'attendance')
   from public.report_card_for_pdf(current_setting('t.e')::uuid, '10000000-0000-4000-8000-000000000005') d),
  '{"name":"Test Student","exam":"Unit test 1","subjects":2,"maths":42.5,"science":false,"average":42.5,"has_attendance":true}'::jsonb,
  'The PDF data has the student, marks per subject with the class average, and attendance'
);
select set_config('t.f1', public.attach_report_card(current_setting('t.e')::uuid,
  '10000000-0000-4000-8000-000000000005', 'b/y/report_card/one.pdf', 2000,
  '10000000-0000-4000-8000-000000000002')::text, true);
select is(
  (select count(*) from public.notifications
   where user_id = '10000000-0000-4000-8000-000000000005' and kind = 'report_card'),
  1::bigint, 'The student is told when the first report card is made'
);
select set_config('t.f2', public.attach_report_card(current_setting('t.e')::uuid,
  '10000000-0000-4000-8000-000000000005', 'b/y/report_card/two.pdf', 2100,
  '10000000-0000-4000-8000-000000000002')::text, true);
select is(
  (select file_id::text from public.report_cards
   where exam_id = current_setting('t.e')::uuid and student_id = '10000000-0000-4000-8000-000000000005'),
  current_setting('t.f2'), 'Making it again replaces the file'
);
select isnt(
  (select deleted_at from public.files where id = current_setting('t.f1')::uuid),
  null, 'and the old file is removed'
);
select is(
  (select count(*) from public.notifications
   where user_id = '10000000-0000-4000-8000-000000000005' and kind = 'report_card'),
  2::bigint, 'and the student is told it was updated'
);

-- Who sees them.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000005"}', true);
select is(
  (select count(*) from public.files where id = current_setting('t.f2')::uuid),
  1::bigint, 'The student sees their report card file'
);
select is(
  (select public.student_exam_results(null, '40000000-0000-4000-8000-000000000001') -> 0 ->> 'report_card_file_id'),
  current_setting('t.f2'), 'and it is on their results'
);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000031"}', true);
select is(
  (select count(*) from public.report_cards), 0::bigint, 'Another student sees no report card'
);
select is(
  (select count(*) from public.files where id = current_setting('t.f2')::uuid),
  0::bigint, 'nor its file'
);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000004"}', true);
select is(
  (select count(*) from public.files where id = current_setting('t.f2')::uuid),
  0::bigint, 'Teachers do not see report cards'
);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002"}', true);
select results_eq(
  format('select full_name, file_id is not null from public.report_card_list(%L)', current_setting('t.e')),
  $$values ('Aarav Test'::text, false), ('Test Student'::text, true)$$,
  'The Academics Admin sees which students have one'
);
select is(
  (select count(*) from public.files where id = current_setting('t.f2')::uuid),
  1::bigint, 'and can open it'
);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000003"}', true);
select throws_ok(
  format('select * from public.report_card_list(%L)', current_setting('t.e')),
  '42501', null, 'An Admin of another branch cannot list them'
);

-- A corrected mark makes the card outdated until it is made again.
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002"}', true);
do $$ begin perform public.save_exam_marks(current_setting('t.m')::uuid,
  '[{"student_id":"10000000-0000-4000-8000-000000000005","marks":40}]'); end $$;
select results_eq(
  format('select full_name, outdated from public.report_card_list(%L)', current_setting('t.e')),
  $$values ('Aarav Test'::text, false), ('Test Student'::text, true)$$,
  'After a mark is corrected, staff see the card needs making again'
);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000005"}', true);
select is(
  (public.student_exam_results(null, '40000000-0000-4000-8000-000000000001') -> 0 ->> 'report_card_outdated')::boolean,
  true, 'and the student sees it is outdated'
);
reset role;
do $$ begin perform public.attach_report_card(current_setting('t.e')::uuid,
  '10000000-0000-4000-8000-000000000005', 'b/y/report_card/three.pdf', 2200,
  '10000000-0000-4000-8000-000000000002'); end $$;
select is(
  (select outdated_at from public.report_cards
   where exam_id = current_setting('t.e')::uuid and student_id = '10000000-0000-4000-8000-000000000005'),
  null, 'Making it again clears the mark'
);
select is(
  (select count(*) from public.notifications
   where user_id = '10000000-0000-4000-8000-000000000005' and kind = 'report_card'),
  3::bigint, 'and tells the student'
);

-- Past years are read-only.
reset role;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000001"}', true);
insert into public.exams (id, batch_id, branch_id, academic_year_id, name, starts_on, ends_on,
                          results_published_at, created_by)
  select '47000000-0000-4000-8000-0000000000e1', b.id, b.branch_id, b.academic_year_id, 'Old exam',
       y.starts_on, y.starts_on + 2, now(), '10000000-0000-4000-8000-000000000001'
from public.batches b join public.academic_years y on y.id = b.academic_year_id
where b.id = '46000000-0000-4000-8000-0000000000a0';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002"}', true);
select throws_ok(
  $$select public.report_card_targets('47000000-0000-4000-8000-0000000000e1')$$,
  '23514', null, 'Report cards of a past year cannot be made'
);

select * from finish();
rollback;
