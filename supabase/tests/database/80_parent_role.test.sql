-- M3 Parent role: links, what a parent may read and do for their own
-- children only, and the office's parent logins.
begin;
create extension if not exists pgtap with schema extensions;
select plan(46);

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

-- M3 fixtures. Admin A has the Accounts switch. Student 5 (branch A) and
-- student 8 (branch B, not this parent's child) are enrolled; parent 21
-- (Meera) is linked to student 5 only. Login 22 is a fresh login for a
-- parent the office is about to create.
insert into public.admin_permissions (user_id, permission) values
  ('10000000-0000-4000-8000-000000000002', 'accounts');
insert into auth.users (id, aud, role, email, created_at) values
  ('10000000-0000-4000-8000-000000000008', 'authenticated', 'authenticated', 'tstb89001@login.tuition.test', now()),
  ('10000000-0000-4000-8000-000000000021', 'authenticated', 'authenticated', 't-meera@login.tuition.test', now()),
  ('10000000-0000-4000-8000-000000000022', 'authenticated', 'authenticated', 't-ravi@x.login.tuition.test', now());
insert into public.profiles (id, role, username, full_name, is_active, must_change_password) values
  ('10000000-0000-4000-8000-000000000008', 'student', 'TSTB89001', 'Test Student B', true, false),
  ('10000000-0000-4000-8000-000000000021', 'parent', 't-meera', 'Meera Test', true, false);
insert into public.consents (student_id, policy_version_id, method, given_by_name, relation)
  (select '10000000-0000-4000-8000-000000000008', v.id, 'app', 'Other Parent', 'father'
   from public.policy_versions v where v.is_current);
insert into public.students (id, branch_id, admission_no, parent_name) values
  ('10000000-0000-4000-8000-000000000005', '20000000-0000-4000-8000-00000000000a', 'TSTA88900', 'Meera Test'),
  ('10000000-0000-4000-8000-000000000008', '20000000-0000-4000-8000-00000000000b', 'TSTB88900', 'Other Parent');
insert into public.enrolments (student_id, batch_id) values
  ('10000000-0000-4000-8000-000000000005', '46000000-0000-4000-8000-00000000000a'),
  ('10000000-0000-4000-8000-000000000008', '46000000-0000-4000-8000-00000000000b');
update public.enrolments set starts_on = '2026-01-01';
insert into public.parent_links (parent_id, student_id, relation) values
  ('10000000-0000-4000-8000-000000000021', '10000000-0000-4000-8000-000000000005', 'mother');
insert into public.teachers (id, pay_model, rate_paise) values ('10000000-0000-4000-8000-000000000004', 'fixed_monthly', 0);
alter table public.lectures disable trigger user;
alter table public.exams disable trigger user;
alter table public.exam_subjects disable trigger user;
alter table public.exam_marks disable trigger user;
insert into public.lectures (id, batch_id, branch_id, academic_year_id, subject_id, teacher_id, starts_at, ends_at, status) values
  ('48000000-0000-4000-8000-0000000000f1', '46000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000001', '45000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000004', '2026-11-02 10:00+05:30', '2026-11-02 11:00+05:30', 'scheduled'),
  ('48000000-0000-4000-8000-0000000000f2', '46000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000001', '45000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000004', '2026-11-02 12:00+05:30', '2026-11-02 13:00+05:30', 'cancelled');
insert into public.exams (id, batch_id, branch_id, academic_year_id, name, starts_on, ends_on, results_published_at, created_by) values
  ('47000000-0000-4000-8000-0000000000f1', '46000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000001', 'Published test', '2088-11-10', '2088-11-10', now(), '10000000-0000-4000-8000-000000000002'),
  ('47000000-0000-4000-8000-0000000000f2', '46000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000001', 'Draft test', '2088-11-11', '2088-11-11', null, '10000000-0000-4000-8000-000000000002');
insert into public.exam_subjects (id, exam_id, subject_id, max_marks, pass_marks, position) values
  ('49000000-0000-4000-8000-0000000000f1', '47000000-0000-4000-8000-0000000000f1', '45000000-0000-4000-8000-00000000000a', 50, 18, 1);
insert into public.exam_marks (exam_subject_id, student_id, batch_id, branch_id, academic_year_id, marks, absent) values
  ('49000000-0000-4000-8000-0000000000f1', '10000000-0000-4000-8000-000000000005', '46000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000001', 46, false);
alter table public.lectures enable trigger user;
alter table public.exams enable trigger user;
alter table public.exam_subjects enable trigger user;
alter table public.exam_marks enable trigger user;
-- Another family in this centre: parent 23 is linked to student 8. And
-- another centre (Gamma) with its own student 31 and parent 32.
insert into auth.users (id, aud, role, email, created_at) values
  ('10000000-0000-4000-8000-000000000023', 'authenticated', 'authenticated', 't-other@login.tuition.test', now()),
  ('10000000-0000-4000-8000-000000000031', 'authenticated', 'authenticated', 'stu@gamma.login.tuition.test', now()),
  ('10000000-0000-4000-8000-000000000032', 'authenticated', 'authenticated', 'mum@gamma.login.tuition.test', now());
insert into public.profiles (id, role, username, full_name, is_active, must_change_password) values
  ('10000000-0000-4000-8000-000000000023', 'parent', 't-other', 'Other Parent', true, false);
insert into public.parent_links (parent_id, student_id, relation) values
  ('10000000-0000-4000-8000-000000000023', '10000000-0000-4000-8000-000000000008', 'father');
insert into public.centres (id, code, name) values
  ('c0000000-0000-4000-8000-00000000000c', 'gamma-tuition', 'Gamma Tuition');
insert into public.branches (id, centre_id, code, name) values
  ('2c000000-0000-4000-8000-00000000000c', 'c0000000-0000-4000-8000-00000000000c', 'MAIN', 'Gamma Main');
insert into public.profiles (id, centre_id, role, username, full_name, is_active, must_change_password) values
  ('10000000-0000-4000-8000-000000000031', 'c0000000-0000-4000-8000-00000000000c', 'student', 'GAM001', 'Gamma Student', true, false),
  ('10000000-0000-4000-8000-000000000032', 'c0000000-0000-4000-8000-00000000000c', 'parent', 'gamma-mum', 'Gamma Parent', true, false);
insert into public.students (id, centre_id, branch_id, admission_no, parent_name) values
  ('10000000-0000-4000-8000-000000000031', 'c0000000-0000-4000-8000-00000000000c', '2c000000-0000-4000-8000-00000000000c', 'GAMA00001', 'Gamma Parent');
insert into public.parent_links (centre_id, parent_id, student_id, relation) values
  ('c0000000-0000-4000-8000-00000000000c', '10000000-0000-4000-8000-000000000032', '10000000-0000-4000-8000-000000000031', 'mother');
-- end M3 fixtures

select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000021","role":"authenticated"}', true);
set local role authenticated;

-- Identity and own children
select is(public.my_role(), 'parent', 'a parent signs in past the gates without consent');
select is((select count(*)::int from public.my_children()), 1, 'the parent sees one child');
select is((select full_name from public.my_children()), 'Test Student', 'the linked child, by name');
select ok(public.is_parent_of('10000000-0000-4000-8000-000000000005'), 'parent of the linked child');
select ok(not public.is_parent_of('10000000-0000-4000-8000-000000000008'), 'not parent of another student');
select is((select count(*)::int from public.parent_links), 1, 'the parent sees only their own link');
select is((select count(*)::int from public.parent_links where parent_id = '10000000-0000-4000-8000-000000000023'), 0, 'not another family''s link');
select is((select count(*)::int from public.parent_links where centre_id = 'c0000000-0000-4000-8000-00000000000c'), 0, 'not another centre''s links');
select ok(not public.is_parent_of('10000000-0000-4000-8000-000000000031'), 'not parent of another centre''s student');
select throws_ok($$ select * from public.student_attendance('10000000-0000-4000-8000-000000000031', '2026-06-01', '2026-12-01') $$, '42501', null, 'not another centre''s attendance');
select is((select count(*)::int from public.students), 0, 'student records stay hidden from parents');
select is((select count(*)::int from public.profiles where id <> '10000000-0000-4000-8000-000000000021'), 0, 'other profiles stay hidden');

-- Reads for the own child, refused for another student
select lives_ok($$ select * from public.student_attendance('10000000-0000-4000-8000-000000000005', '2026-06-01', '2026-12-01') $$, 'attendance of the own child');
select throws_ok($$ select * from public.student_attendance('10000000-0000-4000-8000-000000000008', '2026-06-01', '2026-12-01') $$, '42501', null, 'not another student''s attendance');
select lives_ok($$ select public.student_fees('10000000-0000-4000-8000-000000000005') $$, 'fees of the own child');
select throws_ok($$ select public.student_fees('10000000-0000-4000-8000-000000000008') $$, '42501', null, 'not another student''s fees');
select is((select count(*)::int from public.student_consents('10000000-0000-4000-8000-000000000005')), 1, 'consents of the own child');
select throws_ok($$ select * from public.student_consents('10000000-0000-4000-8000-000000000008') $$, '42501', null, 'not another student''s consents');
select is(jsonb_array_length(public.student_exam_results('10000000-0000-4000-8000-000000000005', '40000000-0000-4000-8000-000000000001')), 1, 'only the published exam of the own child');
select is((public.student_exam_results('10000000-0000-4000-8000-000000000005', '40000000-0000-4000-8000-000000000001') -> 0 -> 'subjects' -> 0 ->> 'marks')::numeric, 46::numeric, 'with the child''s marks');
select is(jsonb_array_length(public.student_exam_results('10000000-0000-4000-8000-000000000008', '40000000-0000-4000-8000-000000000001')), 0, 'nothing for another student');
select is((select count(*)::int from public.child_lectures('10000000-0000-4000-8000-000000000005', '2026-11-02', '2026-11-02')), 2, 'the child''s lectures of the day, cancelled included');
select throws_ok($$ select * from public.child_lectures('10000000-0000-4000-8000-000000000008', '2026-11-02', '2026-11-02') $$, '42501', null, 'not another student''s lectures');
select throws_ok($$ select * from public.child_updates('10000000-0000-4000-8000-000000000008') $$, '42501', null, 'not another student''s updates');

-- Leave for the own child
select lives_ok($$ select public.request_child_leave('10000000-0000-4000-8000-000000000005', public.today_ist() + 2, public.today_ist() + 2, 'Family function') $$, 'the parent asks for leave');
select throws_ok($$ select public.request_child_leave('10000000-0000-4000-8000-000000000005', public.today_ist() + 2, public.today_ist() + 3, 'Again') $$, '23514', null, 'not twice for the same days');
select throws_ok($$ select public.request_child_leave('10000000-0000-4000-8000-000000000008', public.today_ist() + 2, public.today_ist() + 2, 'Not mine') $$, '42501', null, 'not for another student');
select is((select requested_by from public.leave_requests), '10000000-0000-4000-8000-000000000021'::uuid, 'the request names the parent');
select lives_ok($$ select public.ask_child_data_request('10000000-0000-4000-8000-000000000005', 'export') $$, 'the parent asks for a copy of the data');
select is((select requested_by from public.data_requests), 'Meera Test', 'under the parent''s name');
select throws_ok($$ select public.find_parents('t-meera') $$, '42501', null, 'a parent cannot search parents');
reset role;

-- The office decides: the parent is told
update public.leave_requests set status = 'approved', decided_at = now(), call_note = 'Spoke to mother';
select is((select count(*)::int from public.notifications where user_id = '10000000-0000-4000-8000-000000000021' and kind = 'leave_decided'), 1, 'the parent hears the decision');

-- Office: logins and links
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from public.student_parents('10000000-0000-4000-8000-000000000005')), 1, 'the Admin sees the student''s parent');
select is((select username from public.find_parents('T-MEERA')), 't-meera', 'the Admin finds a parent by username');
select lives_ok($$ select public.create_parent_rows('10000000-0000-4000-8000-000000000022', 't-ravi', 'Ravi Test', '10000000-0000-4000-8000-000000000005', 'father', '+91 98200 11111') $$, 'the Admin makes a parent login for the student');
select is((select count(*)::int from public.student_parents('10000000-0000-4000-8000-000000000005')), 2, 'now two parents');
select throws_ok($$ select public.link_parent('10000000-0000-4000-8000-000000000021', '10000000-0000-4000-8000-000000000008', 'mother') $$, '42501', null, 'not a student of another branch');
select lives_ok($$ select public.unlink_parent('10000000-0000-4000-8000-000000000022', '10000000-0000-4000-8000-000000000005') $$, 'the Admin unlinks a parent');
reset role;
select is((select is_active from public.profiles where id = '10000000-0000-4000-8000-000000000022'), false, 'a parent with no child left cannot sign in');

select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000003","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$ select * from public.student_parents('10000000-0000-4000-8000-000000000005') $$, '42501', null, 'an Admin of another branch cannot see them');
reset role;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000004","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$ select * from public.find_parents('t-meera') $$, '42501', null, 'a teacher cannot search parents');
select is((select count(*)::int from public.parent_links), 0, 'a teacher sees no links');
reset role;

-- Chat (M4) reads a parent's children through chat_parent_children().
select is(public.chat_parent_children('10000000-0000-4000-8000-000000000021'), array['10000000-0000-4000-8000-000000000005'::uuid], 'chat sees the parent''s child');
select is(public.chat_parent_children('10000000-0000-4000-8000-000000000008'), '{}'::uuid[], 'a student has no children');

-- A deactivated child disappears from the parent's view
update public.profiles set is_active = false where id = '10000000-0000-4000-8000-000000000005';
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000021","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from public.my_children()), 0, 'a deactivated child is not listed');
select throws_ok($$ select public.student_fees('10000000-0000-4000-8000-000000000005') $$, '42501', null, 'nor readable');
reset role;

select * from finish();
rollback;
