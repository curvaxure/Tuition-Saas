-- End-to-end round 2 fixes (20261231000100_e2e_round2): a parent reads
-- only their own child's marks; receipt PDFs with several centres; a
-- restored note gets its file back; can_act stays in the caller's centre;
-- a Centre head's new branch comes back from the insert; a paused
-- centre's head reaches the billing reads; long-deleted note files are
-- queued for purge.
begin;
create extension if not exists pgtap with schema extensions;
select plan(44);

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

-- Round 2 fixtures. Student 9 is in Batch A with the parent's child and
-- has a mark in the same exam. Batch A has a fee. Gamma gets its own
-- branding row (one per centre), a Centre head (33) and office staff (34).
insert into auth.users (id, aud, role, email, created_at) values
  ('10000000-0000-4000-8000-000000000009', 'authenticated', 'authenticated', 'tsta89009@login.tuition.test', now()),
  ('10000000-0000-4000-8000-000000000033', 'authenticated', 'authenticated', 'head@gamma.login.tuition.test', now()),
  ('10000000-0000-4000-8000-000000000034', 'authenticated', 'authenticated', 'office@gamma.login.tuition.test', now());
insert into public.profiles (id, centre_id, role, username, full_name, is_active, must_change_password) values
  ('10000000-0000-4000-8000-000000000009', (select b.centre_id from public.branches b where b.id = '20000000-0000-4000-8000-00000000000a'),
   'student', 'TSTA89009', 'Test Classmate', true, false);
insert into public.profiles (id, centre_id, role, username, full_name, is_active, must_change_password) values
  ('10000000-0000-4000-8000-000000000033', 'c0000000-0000-4000-8000-00000000000c', 'super_admin', 'gamma-head', 'Gamma Head', true, false),
  ('10000000-0000-4000-8000-000000000034', 'c0000000-0000-4000-8000-00000000000c', 'admin', 'gamma-office', 'Gamma Office', true, false);
insert into public.students (id, branch_id, admission_no, parent_name) values
  ('10000000-0000-4000-8000-000000000009', '20000000-0000-4000-8000-00000000000a', 'TSTA88909', 'Classmate Parent');
insert into public.enrolments (student_id, batch_id, starts_on) values
  ('10000000-0000-4000-8000-000000000009', '46000000-0000-4000-8000-00000000000a', '2026-01-01');
alter table public.exam_marks disable trigger user;
insert into public.exam_marks (centre_id, exam_subject_id, student_id, batch_id, branch_id, academic_year_id, marks, absent)
select b.centre_id, '49000000-0000-4000-8000-0000000000f1', '10000000-0000-4000-8000-000000000009', '46000000-0000-4000-8000-00000000000a', b.id, '40000000-0000-4000-8000-000000000001', 31, false
from public.branches b where b.id = '20000000-0000-4000-8000-00000000000a';
alter table public.exam_marks enable trigger user;
insert into public.batch_fees (batch_id, installment_1_paise, installment_1_due_on, installment_2_paise, installment_2_due_on)
values ('46000000-0000-4000-8000-00000000000a', 3000000, '2088-06-15', 2000000, '2088-10-15');
insert into public.org_branding (centre_id) values ('c0000000-0000-4000-8000-00000000000c')
on conflict do nothing;
insert into public.files (id, branch_id, area, object_key, mime_type, size_bytes, original_name, status, created_by) values
  ('4f000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-00000000000a', 'content', 't/r2/1.pdf',
   'application/pdf', 1000, 'Restored.pdf', 'ready', '10000000-0000-4000-8000-000000000004'),
  ('4f000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-00000000000a', 'content', 't/r2/2.pdf',
   'application/pdf', 1000, 'Recent.pdf', 'ready', '10000000-0000-4000-8000-000000000004');
insert into public.notes (id, batch_id, subject_id, branch_id, academic_year_id, title, file_id, created_by) values
  ('4e000000-0000-4000-8000-000000000001', '46000000-0000-4000-8000-00000000000a', '45000000-0000-4000-8000-00000000000a',
   '20000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000001', 'Restored note',
   '4f000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000004'),
  ('4e000000-0000-4000-8000-000000000002', '46000000-0000-4000-8000-00000000000a', '45000000-0000-4000-8000-00000000000a',
   '20000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000001', 'Recent note',
   '4f000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000004');
-- end round 2 fixtures

-- 1. R2SEC-1: the parent reads only their own child's marks
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000021","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from public.exam_marks), 1, 'a parent reads one mark row: their child''s');
select is((select student_id from public.exam_marks), '10000000-0000-4000-8000-000000000005'::uuid, 'the child''s, not the classmate''s');
select is((select count(*)::int from public.exam_marks_sheet('49000000-0000-4000-8000-0000000000f1')), 0, 'a parent gets no class marks sheet');
select is(public.exam_detail('47000000-0000-4000-8000-0000000000f1'), null, 'nor the staff exam page');
select is((select marks_entered from public.exam_list(null, '40000000-0000-4000-8000-000000000001')
           where id = '47000000-0000-4000-8000-0000000000f1'), null, 'nor the entry counts in the exam list');
select is((public.student_exam_results('10000000-0000-4000-8000-000000000005', '40000000-0000-4000-8000-000000000001') -> 0 -> 'subjects' -> 0 ->> 'marks')::numeric, 46::numeric, 'the child''s results still read');
reset role;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000005","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from public.exam_marks), 1, 'a student still reads only their own mark');
reset role;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from public.exam_marks_sheet('49000000-0000-4000-8000-0000000000f1')), 2, 'the office still reads the whole sheet');
select is((select count(*)::int from public.exam_marks), 2, 'and every mark row of the branch');
reset role;

-- 2. R2SEC-5: the receipt PDF data with two centres' branding, as the backend
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
set local role authenticated;
select lives_ok($$ select public.record_payment(public.create_fee_plan('10000000-0000-4000-8000-000000000005'), 100000, 'cash') $$,
  'the office records a payment with a receipt');
reset role;
select set_config('request.jwt.claims', '', true);
select cmp_ok((select count(*)::int from public.org_branding), '>=', 2, 'two centres have branding rows');
select lives_ok($$ select public.receipt_for_pdf((select id from public.receipts where student_id = '10000000-0000-4000-8000-000000000005')) $$,
  'receipt_for_pdf works for the backend with several centres');
select is(public.receipt_for_pdf((select id from public.receipts where student_id = '10000000-0000-4000-8000-000000000005')) ->> 'student_name',
  'Test Student', 'and reads the receipt');
select is(public.feature_on('quizzes'), false, 'feature_on answers (false) for the backend instead of failing');

-- 3. R2SEC-2: a restored note gets its file back
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;
select lives_ok($$ select public.delete_content('note', '4e000000-0000-4000-8000-000000000001') $$, 'the Centre head deletes a note');
reset role;
select isnt((select deleted_at from public.files where id = '4f000000-0000-4000-8000-000000000001'), null, 'its file is deleted with it');
set local role authenticated;
select lives_ok($$ select public.restore_item('note', '4e000000-0000-4000-8000-000000000001') $$, 'the Centre head restores the note');
reset role;
select is((select deleted_at from public.notes where id = '4e000000-0000-4000-8000-000000000001'), null, 'the note is back');
select is((select deleted_at from public.files where id = '4f000000-0000-4000-8000-000000000001'), null, 'and so is its file');
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000005","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from public.files where id = '4f000000-0000-4000-8000-000000000001'), 1, 'the student can open the file again');
reset role;

-- 4. R2SEC-4: can_act stays inside the Centre head's centre
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;
select ok(public.can_act('reports', '20000000-0000-4000-8000-00000000000a'), 'a Centre head acts on their own branch');
select ok(not public.can_act('reports', '2c000000-0000-4000-8000-00000000000c'), 'not on another centre''s branch');
select ok(not public.can_act('reports', '2c000000-0000-4000-8000-0000000000ff'), 'nor on a branch that does not exist');
select throws_ok($$ select public.check_report_access('2c000000-0000-4000-8000-00000000000c', false) $$, '42501', null,
  'so a report for another centre''s branch is refused');

-- 5. R2STAFF-1: the Centre head's new branch comes back from the insert
select lives_ok($$ insert into public.branches (code, name) values ('TSTN', 'Test New') returning id $$,
  'a Centre head adds a branch and reads it back (insert ... returning)');
select is((select count(*)::int from public.branches where code = 'TSTN'), 1, 'the new branch is listed');
select is((select count(*)::int from public.branches where id = '2c000000-0000-4000-8000-00000000000c'), 0,
  'another centre''s branch stays hidden');
reset role;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$ insert into public.branches (code, name) values ('TSTX', 'Office branch') $$, '42501', null,
  'office staff still cannot add a branch');
reset role;

-- 6. PLAT-3 / PLAT-2: a paused centre's billing reads get past check_request
update public.centres set status = 'paused', paused_at = now(), paused_reason = 'unpaid'
where id = 'c0000000-0000-4000-8000-00000000000c';
select set_config('request.method', 'POST', true);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000033","role":"authenticated"}', true);
set local role authenticated;
select is(public.my_gate(), 'paused', 'the paused centre''s head stops at the paused gate');
select set_config('request.path', '/rest/v1/rpc/my_billing', true);
select lives_ok($$ select public.check_request() $$, 'the head may read billing while paused');
select set_config('request.path', '/rpc/public_plans', true);
select lives_ok($$ select public.check_request() $$, 'and the plans');
select set_config('request.path', '/rpc/billing_quote', true);
select lives_ok($$ select public.check_request() $$, 'and a price for a plan');
select set_config('request.path', '/rpc/my_centre_state', true);
select lives_ok($$ select public.check_request() $$, 'and why the centre is paused');
select set_config('request.path', '/rpc/save_announcement', true);
select throws_ok($$ select public.check_request() $$, '42501', null, 'but nothing else');
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000034","role":"authenticated"}', true);
select set_config('request.path', '/rpc/my_centre_state', true);
select lives_ok($$ select public.check_request() $$, 'office staff of a paused centre may read why it is paused');
select set_config('request.path', '/rpc/my_billing', true);
select throws_ok($$ select public.check_request() $$, '42501', null, 'but not the billing reads');
reset role;
update public.centres set status = 'closed', closed_at = now(), delete_after = now() + interval '30 days'
where id = 'c0000000-0000-4000-8000-00000000000c';
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000033","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$ select public.check_request() $$, '42501', null, 'a closed centre''s head cannot open billing');
reset role;
select set_config('request.path', '', true);
select set_config('request.method', '', true);

-- 7. R2L-4: long-deleted note files are queued for purge-files
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;
select lives_ok($$ select public.delete_content('note', '4e000000-0000-4000-8000-000000000001') $$, 'the note is deleted again');
select lives_ok($$ select public.delete_content('note', '4e000000-0000-4000-8000-000000000002') $$, 'and another one');
reset role;
alter table public.notes disable trigger user;
alter table public.files disable trigger user;
update public.notes set deleted_at = now() - interval '40 days' where id = '4e000000-0000-4000-8000-000000000001';
update public.files set deleted_at = now() - interval '40 days' where id = '4f000000-0000-4000-8000-000000000001';
alter table public.notes enable trigger user;
alter table public.files enable trigger user;
select set_config('request.jwt.claims', '', true);
select is(public.queue_deleted_content_files(), 1, 'the daily job queues the file deleted 40 days ago');
select is((select count(*)::int from internal.purge_files where object_key = 't/r2/1.pdf'), 1, 'its object waits for purge-files');
select is((select count(*)::int from internal.purge_files where object_key = 't/r2/2.pdf'), 0, 'a file deleted today stays restorable');
select is(public.queue_deleted_content_files(), 0, 'a file is queued once');
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$ select public.queue_deleted_content_files() $$, '42501', null, 'the job is the backend''s only');
reset role;

select * from finish();
rollback;
