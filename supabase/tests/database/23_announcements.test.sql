-- Unit 22a: announcements (audience, approval, scheduling, feeds).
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
select plan(40);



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
-- Posts already on the database (demo data) are hidden for this test;
-- the whole file rolls back.
update public.announcements set deleted_at = now() where deleted_at is null;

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


-- Unit 22 fixtures. Admin A has the Announcements switch (branch A).
-- Test Teacher teaches Maths A to Batch A (class A); Teacher Two teaches
-- Maths B to Batch B but is also staff of branch A. Students: Test
-- Student (Batch A), Aarav (Batch A2, same class), Test Student B
-- (Batch B, branch B).
insert into public.admin_permissions (user_id, permission) values
  ('10000000-0000-4000-8000-000000000002', 'announcements');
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
  ('10000000-0000-4000-8000-000000000031', '46000000-0000-4000-8000-0000000000a2');
insert into public.consents (student_id, policy_version_id, method, given_by_name, relation)
  (select s, v.id, 'app', 'Parent', 'father'
   from public.policy_versions v,
        unnest(array['10000000-0000-4000-8000-000000000031', '10000000-0000-4000-8000-000000000008']::uuid[]) s
   where v.is_current);
insert into public.files (id, branch_id, area, object_key, mime_type, size_bytes, original_name, status, created_by) values
  ('4b000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-00000000000a', 'announcement', 't/n/1.pdf',
   'application/pdf', 1000, 'Circular.pdf', 'ready', '10000000-0000-4000-8000-000000000002');

create temp table seen (who text, n integer);
grant all on seen to authenticated;

-- Admin A posts.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002"}', true);
select ok(public.can_upload_file('announcement', '20000000-0000-4000-8000-00000000000a'), 'An Announcements Admin attaches files');
select is(
  public.audience_count('20000000-0000-4000-8000-00000000000a', null, null, 'everyone'),
  4, 'The branch reaches two students and two teachers'
);
select lives_ok(
  $$select public.save_announcement(null, '20000000-0000-4000-8000-00000000000a', null, null, 'everyone',
      'Holiday on Monday', 'The centre is closed on Monday.', '4b000000-0000-4000-8000-000000000001', 'publish', null)$$,
  'An Admin sends a post to the branch now'
);
select lives_ok(
  $$select public.save_announcement(null, null, null, '46000000-0000-4000-8000-0000000000a2', 'students',
      'A2 test on Friday', 'Chapter 3.', null, 'publish', null)$$,
  'and one to a batch''s students'
);
select lives_ok(
  $$select public.save_announcement(null, null, '44000000-0000-4000-8000-00000000000a', null, 'teachers',
      'Class A teachers meet', 'Saturday 10 am.', null, 'publish', null)$$,
  'and one to the teachers of a class'
);
select throws_ok(
  $$select public.save_announcement(null, '20000000-0000-4000-8000-00000000000b', null, null, 'everyone',
      'Other branch', 'x', null, 'publish', null)$$,
  '42501', null, 'Not to another branch'
);
select throws_ok(
  $$select public.save_announcement(null, null, null, null, 'everyone', 'Everyone', 'x', null, 'publish', null)$$,
  '42501', null, 'Only the SuperAdmin posts to all branches'
);
select throws_ok(
  $$select public.save_announcement(null, '20000000-0000-4000-8000-00000000000a', null, null, 'everyone',
      'Soon', 'x', null, 'schedule', now() + interval '2 minutes')$$,
  '23514', null, 'A schedule is at least five minutes ahead'
);
select lives_ok(
  $$select public.save_announcement(null, '20000000-0000-4000-8000-00000000000a', null, null, 'students',
      'Results next week', 'Watch this space.', null, 'schedule', now() + interval '1 hour')$$,
  'An Admin schedules a post'
);
reset role;
select is(
  (select array_agg(user_id::text order by user_id) from public.notifications where title = 'Holiday on Monday'),
  array['10000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000005',
        '10000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000031'],
  'The branch post reached its students and teachers only'
);
select is(
  (select data->>'screen' from public.notifications where title = 'Holiday on Monday'
   and user_id = '10000000-0000-4000-8000-000000000005'),
  '/student/announcements', 'and opens the right feed'
);
set local role authenticated;

-- Who sees what.
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000005"}', true);
select is(
  (select array_agg(title order by title) from public.announcement_list()),
  array['Holiday on Monday'], 'Test Student sees the branch post only (not A2, teachers or scheduled)'
);
select is((select count(*)::int from public.files where id = '4b000000-0000-4000-8000-000000000001'), 1, 'and its attachment');
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000031"}', true);
select is(
  (select array_agg(title order by title) from public.announcement_list()),
  array['A2 test on Friday', 'Holiday on Monday'], 'Aarav (Batch A2) also sees his batch''s post'
);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000008"}', true);
select is(
  (select count(*)::int from public.announcement_list())
  + (select count(*)::int from public.files where id = '4b000000-0000-4000-8000-000000000001'),
  0, 'A student of another branch sees nothing'
);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000004"}', true);
select is(
  (select array_agg(title order by title) from public.announcement_list()),
  array['Class A teachers meet', 'Holiday on Monday'], 'Test Teacher sees the branch and class posts'
);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000007"}', true);
select is(
  (select array_agg(title order by title) from public.announcement_list()),
  array['Holiday on Monday'], 'Teacher Two (no class A batch) sees the branch post only'
);

-- A teacher's post waits for approval.
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000004"}', true);
select throws_ok(
  $$select public.save_announcement(null, null, null, '46000000-0000-4000-8000-00000000000b', 'students',
      'B', 'x', null, 'submit', null)$$,
  '23514', null, 'A teacher posts only to their batches'
);
select throws_ok(
  $$select public.save_announcement(null, null, null, '46000000-0000-4000-8000-00000000000a', 'everyone',
      'A', 'x', null, 'submit', null)$$,
  '23514', null, 'and only to students'
);
select throws_ok(
  $$select public.save_announcement(null, null, null, '46000000-0000-4000-8000-00000000000a', 'students',
      'A', 'x', null, 'publish', null)$$,
  '42501', null, 'and cannot publish'
);
select lives_ok(
  $$select public.save_announcement(null, null, null, '46000000-0000-4000-8000-00000000000a', 'students',
      'Bring graph paper', 'For Thursday''s class.', null, 'submit', null)$$,
  'The teacher sends a post for approval'
);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000005"}', true);
select is(
  (select count(*)::int from public.announcements where title = 'Bring graph paper'),
  0, 'Students do not see it while it waits'
);
reset role;
select is(
  (select array_agg(user_id::text) from public.notifications where kind = 'announcement_pending'
   and user_id::text like '10000000-0000-4000-8000-%'),
  array['10000000-0000-4000-8000-000000000002'], 'The branch''s Announcements Admin is told'
);
set local role authenticated;

select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000003"}', true);
select throws_ok(
  $$select public.decide_announcement((select id from public.announcements where title = 'Bring graph paper'), true, null)$$,
  '42501', null, 'An Admin without the switch for that branch cannot decide'
);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002"}', true);
select is(
  (select count(*)::int from public.announcement_list('pending') where can_decide),
  1, 'Admin A sees it in the approval queue'
);
select throws_ok(
  $$select public.decide_announcement((select id from public.announcements where title = 'Bring graph paper'), false, '')$$,
  '23514', null, 'Rejecting needs a reason'
);
select lives_ok(
  $$select public.decide_announcement((select id from public.announcements where title = 'Bring graph paper'), false, 'Say which Thursday.')$$,
  'Admin A rejects it with a reason'
);
reset role;
select is(
  (select body from public.notifications where kind = 'announcement_rejected'
   and user_id = '10000000-0000-4000-8000-000000000004'),
  'Say which Thursday.', 'The teacher is told why'
);
set local role authenticated;

select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000004"}', true);
select lives_ok(
  $$select public.save_announcement((select id from public.announcements where title = 'Bring graph paper'),
      null, null, '46000000-0000-4000-8000-00000000000a', 'students',
      'Bring graph paper', 'For Thursday 17 Dec.', null, 'submit', null)$$,
  'The teacher fixes it and sends it again'
);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002"}', true);
select lives_ok(
  $$select public.decide_announcement((select id from public.announcements where title = 'Bring graph paper'), true, null)$$,
  'Admin A approves it'
);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000005"}', true);
select is(
  (select count(*)::int from public.announcement_list() where title = 'Bring graph paper'),
  1, 'Now the batch''s students see it'
);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000004"}', true);
select throws_ok(
  $$select public.save_announcement((select id from public.announcements where title = 'Bring graph paper'),
      null, null, '46000000-0000-4000-8000-00000000000a', 'students', 'Changed', 'x', null, 'submit', null)$$,
  '42501', null, 'A published post cannot change'
);
select throws_ok(
  $$select public.delete_announcement((select id from public.announcements where title = 'Bring graph paper'))$$,
  '42501', null, 'nor can its teacher delete it'
);

-- Scheduled posts go out when due.
reset role;
update public.announcements set publish_at = now() - interval '1 minute' where title = 'Results next week';
select is(public.publish_due_announcements(), 1, 'The cron job publishes the due post');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000005"}', true);
select is(
  (select count(*)::int from public.announcement_list() where title = 'Results next week'),
  1, 'and students see it'
);

-- The SuperAdmin posts to everyone; an Admin removes a post.
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000001"}', true);
select lives_ok(
  $$select public.save_announcement(null, null, null, null, 'everyone', 'Happy new year', 'From all of us.', null, 'publish', null)$$,
  'The SuperAdmin posts to all branches'
);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000008"}', true);
select is(
  (select array_agg(title) from public.announcement_list()),
  array['Happy new year'], 'Branch B''s student sees the all-branch post'
);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002"}', true);
select lives_ok(
  $$select public.delete_announcement((select id from public.announcements where title = 'Holiday on Monday'))$$,
  'Admin A deletes a published post'
);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000005"}', true);
select is(
  (select count(*)::int from public.announcement_list() where title = 'Holiday on Monday')
  + (select count(*)::int from public.files where id = '4b000000-0000-4000-8000-000000000001'),
  0, 'It leaves the feed with its attachment'
);
reset role;
select ok(
  (select count(*) from public.audit_log where table_name = 'announcements') >= 10,
  'Announcements are audited'
);

select * from finish();
rollback;
