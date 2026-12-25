-- Profile photo and My profile.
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
select plan(16);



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
insert into public.files (id, branch_id, area, object_key, mime_type, size_bytes, original_name, status, created_by) values
  ('4a000000-0000-4000-8000-000000000051', null, 'avatar', 'people/avatar/a1.jpg',
   'image/jpeg', 1000, 'me.jpg', 'ready', '10000000-0000-4000-8000-000000000005'),
  ('4a000000-0000-4000-8000-000000000052', null, 'avatar', 'people/avatar/a2.png',
   'image/png', 1000, 'me2.png', 'ready', '10000000-0000-4000-8000-000000000005');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000005"}', true);
select ok(public.can_upload_file('avatar', null), 'Anyone signed in may upload a profile photo');
select throws_ok(
  $$select public.begin_upload('avatar', null, 'application/pdf', 1000, 'me.pdf')$$,
  '23514', null, 'A profile photo is an image'
);
select is(
  (select object_key like 'people/avatar/%' from public.begin_upload('avatar', null, 'image/jpeg', 1000, 'me.jpg')),
  true, 'and is stored without a branch'
);
select lives_ok($$select public.set_my_avatar('4a000000-0000-4000-8000-000000000051')$$, 'The student sets a photo');
select is(public.my_profile() ->> 'avatar_file_id', '4a000000-0000-4000-8000-000000000051', 'My profile shows it');
select ok(public.my_profile() -> 'student' ->> 'admission_no' is not null, 'with the student''s details');

-- Who sees it.
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000031"}', true);
select is((select count(*)::int from public.files where id = '4a000000-0000-4000-8000-000000000051'), 0, 'Another student does not see it');
select throws_ok(
  $$select public.set_my_avatar('4a000000-0000-4000-8000-000000000052')$$,
  '23514', null, 'nor use someone else''s upload'
);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002"}', true);
select is((select count(*)::int from public.files where id = '4a000000-0000-4000-8000-000000000051'), 1, 'An Admin of the branch sees it');
select ok(public.my_profile() -> 'permissions' is not null, 'An Admin''s profile lists their switches');
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000003"}', true);
select is((select count(*)::int from public.files where id = '4a000000-0000-4000-8000-000000000051'), 0, 'An Admin of another branch does not');
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000004"}', true);
select is((select count(*)::int from public.files where id = '4a000000-0000-4000-8000-000000000051'), 1, 'A teacher of the branch sees it');
select ok(public.my_profile() -> 'subjects' is not null, 'A teacher''s profile lists their subjects');

-- Change and remove.
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000005"}', true);
select lives_ok($$select public.set_my_avatar('4a000000-0000-4000-8000-000000000052')$$, 'The student changes the photo');
select lives_ok($$select public.set_my_avatar(null)$$, 'and removes it (back to the default)');
reset role;
select is(
  (select count(*)::int from public.files
   where id in ('4a000000-0000-4000-8000-000000000051', '4a000000-0000-4000-8000-000000000052') and deleted_at is not null)
  + (select count(*)::int from public.profiles where id = '10000000-0000-4000-8000-000000000005' and avatar_file_id is not null),
  2, 'Old photos are deleted and none is left'
);

select * from finish();
rollback;
