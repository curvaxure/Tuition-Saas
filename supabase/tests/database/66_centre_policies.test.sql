-- Centre policies (SaaS unit M5b): defaults, the Centre head's save, and
-- the policies wired into attendance, lecture changes, announcements and
-- doubts.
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
select plan(20);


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


-- Defaults (no row yet)
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000004"}', true);
select is(public.centre_policy('attendance_marking'), 'office', 'attendance is office staff only by default');
select is(public.centre_policy('teacher_lecture_changes'), 'approval', 'lecture changes need approval by default');
select is(public.centre_policy('parents_message_teachers'), 'on', 'parents message teachers by default');
select ok(
  not public.can_mark_attendance('20000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000004'),
  'by default a teacher does not mark attendance'
);
select throws_ok(
  $$ select public.set_centre_policies('{"attendance_marking": "teacher_any"}') $$,
  '42501', null, 'a teacher cannot change policies'
);
select ok(not public.can_change_lecture('20000000-0000-4000-8000-00000000000a',
  '10000000-0000-4000-8000-000000000004'), 'with approval needed, the teacher cannot change it directly');

-- The teacher asks to cancel L1; Admin A approves.
select isnt(
  public.request_lecture_change('47000000-0000-4000-8000-000000000001', 'cancel', 'Unwell that day'),
  null, 'the teacher asks to cancel their lecture'
);
select throws_ok(
  $$ select public.request_lecture_change('47000000-0000-4000-8000-000000000001', 'cancel', 'Again') $$,
  '23505', null, 'one open request per lecture'
);
select throws_ok(
  $$ select public.request_lecture_change('47000000-0000-4000-8000-000000000003', 'cancel', 'Not mine') $$,
  'P0002', null, 'only for their own lecture'
);
reset role;

select is(
  (select count(*)::int from public.notifications
   where user_id = '10000000-0000-4000-8000-000000000002' and kind = 'lecture_change_request'),
  1, 'the office in that branch is told'
);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002"}', true);
select lives_ok(
  $$ select public.decide_lecture_change(
       (select id from public.lecture_change_requests where lecture_id = '47000000-0000-4000-8000-000000000001'),
       true) $$,
  'the office approves the request'
);
reset role;
select is((select status from public.lectures where id = '47000000-0000-4000-8000-000000000001'),
  'cancelled', 'approving cancels the lecture');
select is(
  (select count(*)::int from public.notifications
   where user_id = '10000000-0000-4000-8000-000000000004' and kind = 'lecture_change_decided'),
  1, 'the teacher hears the decision'
);

-- The Centre head changes policies.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000001"}', true);
select throws_ok(
  $$ select public.set_centre_policies('{"bogus": "on"}') $$,
  '23514', null, 'an unknown policy is refused'
);
select throws_ok(
  $$ select public.set_centre_policies('{"student_chat_groups": "on"}') $$,
  '23514', null, 'students creating chat groups stays off'
);
select is(
  public.set_centre_policies('{"attendance_marking": "teacher_any", "teacher_announcements": "off"}')
    ->> 'attendance_marking',
  'teacher_any', 'the Centre head saves policies'
);
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000004"}', true);
select ok(
  public.can_mark_attendance('20000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000004'),
  'teachers mark their own lectures once the policy allows it'
);
select is(public.centre_policy('teacher_lecture_changes'), 'approval', 'policies left out keep their value');
select throws_ok(
  $$ select public.save_announcement(null, null, null, '46000000-0000-4000-8000-00000000000a', 'students',
       'Bring graph paper', 'For Thursday.', null, 'submit', null) $$,
  '42501', null, 'with teacher announcements off, a teacher cannot post'
);
reset role;

select is(
  (select count(*)::int from public.audit_log where table_name = 'centre_policies'),
  1, 'policy changes go in the audit log'
);

select * from finish();
rollback;
