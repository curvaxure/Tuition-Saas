-- Unit 21a: assignments, submissions, grading, files and notifications.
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
insert into public.files (id, branch_id, area, object_key, mime_type, size_bytes, original_name, status, created_by) values
  ('4a000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-00000000000a', 'content', 't/a/w1.pdf',
   'application/pdf', 1000, 'Worksheet 1.pdf', 'ready', '10000000-0000-4000-8000-000000000004'),
  ('4a000000-0000-4000-8000-000000000011', '20000000-0000-4000-8000-00000000000a', 'submission', 't/a/s1.jpg',
   'image/jpeg', 1000, 'Page 1.jpg', 'ready', '10000000-0000-4000-8000-000000000005'),
  ('4a000000-0000-4000-8000-000000000012', '20000000-0000-4000-8000-00000000000a', 'submission', 't/a/s2.jpg',
   'image/jpeg', 1000, 'Page 2.jpg', 'ready', '10000000-0000-4000-8000-000000000005'),
  ('4a000000-0000-4000-8000-000000000013', '20000000-0000-4000-8000-00000000000a', 'submission', 't/a/s3.pdf',
   'application/pdf', 1000, 'Answer.pdf', 'ready', '10000000-0000-4000-8000-000000000005'),
  ('4a000000-0000-4000-8000-000000000014', '20000000-0000-4000-8000-00000000000a', 'submission', 't/a/s4.pdf',
   'application/pdf', 1000, 'Aarav.pdf', 'ready', '10000000-0000-4000-8000-000000000031');

-- Uploads
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000005"}', true);
select ok(public.can_upload_file('submission', '20000000-0000-4000-8000-00000000000a'), 'A student uploads answers in their branch');
select ok(not public.can_upload_file('submission', '20000000-0000-4000-8000-00000000000b'), 'not in another branch');
select ok(not public.can_upload_file('content', '20000000-0000-4000-8000-00000000000a'), 'and not content');

-- The teacher posts.
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000004"}', true);
select lives_ok(
  $$select public.save_assignment(null, '46000000-0000-4000-8000-00000000000a', '45000000-0000-4000-8000-00000000000a',
      'Worksheet 1', 'Do all questions.', now() + interval '2 days', 20, '4a000000-0000-4000-8000-000000000001', null)$$,
  'An assigned teacher posts an assignment with a worksheet'
);
select throws_ok(
  $$select public.save_assignment(null, '46000000-0000-4000-8000-00000000000a', '45000000-0000-4000-8000-0000000000ac',
      'Science', null, now() + interval '2 days', 10, null, null)$$,
  '42501', null, 'Not for a subject they do not teach'
);
select throws_ok(
  $$select public.save_assignment(null, '46000000-0000-4000-8000-00000000000a', '45000000-0000-4000-8000-00000000000a',
      'Late', null, now() - interval '1 hour', 10, null, null)$$,
  '23514', null, 'A new assignment is not due in the past'
);
select throws_ok(
  $$select public.save_assignment(null, '46000000-0000-4000-8000-00000000000a', '45000000-0000-4000-8000-00000000000a',
      'Zero', null, now() + interval '1 day', 0, null, null)$$,
  '23514', null, 'Marks out of at least 1'
);
select results_eq(
  $$select subject_name, assignments from public.content_subjects()$$,
  $$values ('Maths A'::text, 1)$$,
  'The subject list counts assignments'
);
reset role;
select is(
  (select count(*)::int from public.notifications
   where kind = 'assignment_new' and user_id in ('10000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000031')
     and data->>'screen' like '/student/classroom/assignment/%'),
  2, 'Both students of the batch are told'
);
set local role authenticated;

-- Students submit.
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000005"}', true);
select results_eq(
  $$select title, students, my_submitted_at from public.assignment_list('46000000-0000-4000-8000-00000000000a', '45000000-0000-4000-8000-00000000000a')$$,
  $$values ('Worksheet 1'::text, null::integer, null::timestamptz)$$,
  'A student sees the assignment, no class counts, not submitted'
);
select is((select count(*)::int from public.files where id = '4a000000-0000-4000-8000-000000000001'), 1, 'and its worksheet');
select throws_ok(
  $$select public.submit_assignment((select id from public.assignments),
      array['4a000000-0000-4000-8000-000000000011', '4a000000-0000-4000-8000-000000000011']::uuid[], null)$$,
  '23514', null, 'The same file twice is refused'
);
select throws_ok(
  $$select public.submit_assignment((select id from public.assignments),
      array['4a000000-0000-4000-8000-000000000014']::uuid[], null)$$,
  '23514', null, 'Only their own uploads'
);
select lives_ok(
  $$select public.submit_assignment((select id from public.assignments),
      array['4a000000-0000-4000-8000-000000000011', '4a000000-0000-4000-8000-000000000012']::uuid[], 'Two pages')$$,
  'The student submits two pages'
);
select lives_ok(
  $$select public.submit_assignment((select id from public.assignments),
      array['4a000000-0000-4000-8000-000000000013']::uuid[], null)$$,
  'and replaces them with one PDF'
);
select is(
  (select array_agg(file_id) from public.submission_files),
  array['4a000000-0000-4000-8000-000000000013']::uuid[], 'The submission holds the new file only'
);
reset role;
select is(
  (select count(*)::int from public.files where id in ('4a000000-0000-4000-8000-000000000011', '4a000000-0000-4000-8000-000000000012') and deleted_at is not null),
  2, 'Dropped files are deleted'
);
set local role authenticated;

-- Undo turn in (owner decision 2026-12-14): back to a draft until graded.
select is(
  public.undo_turn_in((select id from public.assignments)) -> 'files' -> 0 ->> 'id',
  '4a000000-0000-4000-8000-000000000013', 'The student undoes turn in and keeps the file as a draft'
);
select is((select count(*)::int from public.submissions), 0, 'so it is no longer turned in');
select throws_ok(
  $$select public.undo_turn_in((select id from public.assignments))$$,
  '23514', null, 'There is nothing to undo when it is not turned in'
);
select lives_ok(
  $$select public.submit_assignment((select id from public.assignments),
      array['4a000000-0000-4000-8000-000000000013']::uuid[], null)$$,
  'The student turns it in again'
);
select is(public.my_answer_draft((select id from public.assignments)), null, 'which clears the draft');

select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000031"}', true);
select is(
  (select count(*)::int from public.submissions) + (select count(*)::int from public.files where id = '4a000000-0000-4000-8000-000000000013'),
  0, 'Another student sees neither the submission nor its file'
);
select throws_ok(
  $$select public.submit_assignment((select id from public.assignments),
      array['4a000000-0000-4000-8000-000000000013']::uuid[], null)$$,
  '23514', null, 'nor can submit it as theirs'
);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000008"}', true);
select is((select count(*)::int from public.assignments), 0, 'A student of another batch does not see the assignment');
select throws_ok(
  $$select public.submit_assignment('00000000-0000-4000-8000-000000000000', array['4a000000-0000-4000-8000-000000000013']::uuid[], null)$$,
  '42501', null, 'and cannot submit'
);

-- The teacher grades.
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000004"}', true);
select results_eq(
  $$select title, waiting from public.to_grade()$$,
  $$values ('Worksheet 1'::text, 1)$$,
  'Today shows one answer to grade'
);
select results_eq(
  $$select full_name, submission_id is not null, jsonb_array_length(files), late from public.grading_queue((select id from public.assignments))$$,
  $$values ('Test Student'::text, true, 1, false), ('Aarav Test'::text, false, 0, null::boolean)$$,
  'The queue lists the waiting answer first, then who has not submitted'
);
select is((select count(*)::int from public.files where id = '4a000000-0000-4000-8000-000000000013'), 1, 'The teacher opens the answer file');
select throws_ok(
  $$select public.grade_submission((select id from public.submissions), 21, null)$$,
  '23514', null, 'Not more than the maximum'
);
select throws_ok(
  $$select public.grade_submission((select id from public.submissions), 7.25, null)$$,
  '23514', null, 'Halves only'
);
select lives_ok(
  $$select public.grade_submission((select id from public.submissions), 18.5, 'Good work. Check Q4.')$$,
  'The teacher grades with a reply'
);
select is((select count(*)::int from public.to_grade()), 0, 'Nothing left to grade');
select results_eq(
  $$select students, submitted, graded from public.assignment_list('46000000-0000-4000-8000-00000000000a', '45000000-0000-4000-8000-00000000000a')$$,
  $$values (2, 1, 1)$$,
  'Staff see class counts'
);
select throws_ok(
  $$select public.save_assignment((select id from public.assignments), null, null, 'Worksheet 1', null, now() + interval '2 days', 10, null, null)$$,
  '23514', null, 'Marks out of cannot drop below a grade'
);
reset role;
select is(
  (select body from public.notifications where kind = 'assignment_graded' and user_id = '10000000-0000-4000-8000-000000000005'),
  '18.5 / 20 · Good work. Check Q4.', 'The student is told the marks'
);
set local role authenticated;

select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000007"}', true);
select throws_ok(
  $$select public.grade_submission((select id from public.submissions), 10, null)$$,
  '42501', null, 'A teacher not assigned cannot grade'
);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002"}', true);
select lives_ok(
  $$select public.grade_submission((select id from public.submissions), 19, 'Good work.')$$,
  'An Academics Admin may change the grade'
);

-- The student sees the grade and cannot change the answer now.
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000005"}', true);
select results_eq(
  $$select marks, reply, jsonb_array_length(files) from public.my_submission((select id from public.assignments))$$,
  $$values (19.0::numeric, 'Good work.'::text, 1)$$,
  'The student sees marks and reply'
);
select throws_ok(
  $$select public.submit_assignment((select id from public.assignments), array['4a000000-0000-4000-8000-000000000013']::uuid[], null)$$,
  '23514', null, 'No new answer once graded'
);
select throws_ok(
  $$select public.undo_turn_in((select id from public.assignments))$$,
  '23514', null, 'nor undo turn in'
);
select throws_ok(
  $$select public.delete_assignment((select id from public.assignments))$$,
  '42501', null, 'Students cannot delete assignments'
);

-- The teacher deletes it: hidden with its answers.
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000004"}', true);
select lives_ok($$select public.delete_assignment((select id from public.assignments))$$, 'The teacher deletes the assignment');
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000005"}', true);
select is(
  (select count(*)::int from public.assignments) + (select count(*)::int from public.submissions),
  0, 'The student no longer sees it or the answer (their own upload stays theirs)'
);
reset role;
select is(
  (select count(*)::int from public.audit_log where table_name in ('assignments', 'submissions')
     and actor_id::text like '10000000-0000-4000-8000-%'),
  8, 'Posting, submitting, undoing, grading and deleting are audited'
);

select * from finish();
rollback;
