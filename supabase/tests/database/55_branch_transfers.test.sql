-- Branch transfer of a student (SuperAdmin).
begin;
create extension if not exists pgtap with schema extensions;
select plan(17);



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

-- Transfer fixtures: batches of the current year in branches A and B; a
-- student in A with a fee plan (installment 1 overdue, 2 not due yet,
-- part covered by a discount); Admin A has the Accounts switch.
insert into public.admin_permissions (user_id, permission) values ('10000000-0000-4000-8000-000000000002', 'accounts');
insert into public.batches (id, branch_id, academic_year_id, class_id, board_id, medium_id, shift, name) values
  ('46000000-0000-4000-8000-0000000000c1', '20000000-0000-4000-8000-00000000000a', (select id from public.academic_years where is_current),
   '44000000-0000-4000-8000-00000000000a', '41000000-0000-4000-8000-000000000001',
   '42000000-0000-4000-8000-000000000001', 'morning', 'Now A'),
  ('46000000-0000-4000-8000-0000000000c2', '20000000-0000-4000-8000-00000000000b', (select id from public.academic_years where is_current),
   '44000000-0000-4000-8000-00000000000b', '41000000-0000-4000-8000-000000000001',
   '42000000-0000-4000-8000-000000000001', 'evening', 'Now B'),
  ('46000000-0000-4000-8000-0000000000c3', '20000000-0000-4000-8000-00000000000a', (select id from public.academic_years where is_current),
   '44000000-0000-4000-8000-00000000000a', '41000000-0000-4000-8000-000000000001',
   '42000000-0000-4000-8000-000000000001', 'evening', 'Now A2');
insert into public.batch_fees (batch_id, installment_1_paise, installment_1_due_on,
                               installment_2_paise, installment_2_due_on)
  values ('46000000-0000-4000-8000-0000000000c1', 10000, public.today_ist() - 10,
          20000, public.today_ist() + 30);
insert into public.students (id, branch_id, admission_no, parent_name) values
  ('10000000-0000-4000-8000-000000000005', '20000000-0000-4000-8000-00000000000a', 'TSTA88901', 'Test Parent');
insert into public.enrolments (student_id, batch_id) values
  ('10000000-0000-4000-8000-000000000005', '46000000-0000-4000-8000-0000000000c1');
insert into public.leave_requests (student_id, batch_id, from_date, to_date, reason)
  values ('10000000-0000-4000-8000-000000000005', '46000000-0000-4000-8000-0000000000c1', public.today_ist(),
          public.today_ist() + 1, 'Family trip');

select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;
select isnt(public.create_fee_plan('10000000-0000-4000-8000-000000000005', 4000), null, 'the student has a fee plan');
reset role;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$ select public.transfer_student('10000000-0000-4000-8000-000000000005', '46000000-0000-4000-8000-0000000000c2') $$, '42501', null, 'an Admin cannot transfer');
reset role;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$ select public.transfer_student('10000000-0000-4000-8000-000000000005', '46000000-0000-4000-8000-0000000000c3') $$, '23514', null, 'the new batch must be in another branch');
select is((public.transfer_preview('10000000-0000-4000-8000-000000000005') ->> 'carried_paise')::bigint, 26000::bigint, 'the preview shows what moves');
select lives_ok($$ select public.transfer_student('10000000-0000-4000-8000-000000000005', '46000000-0000-4000-8000-0000000000c2', null, 'Family moved') $$, 'the SuperAdmin transfers the student');
reset role;
select is((select branch_id from public.students where id = '10000000-0000-4000-8000-000000000005'), '20000000-0000-4000-8000-00000000000b'::uuid, 'the student is in branch B');
select is((select status from public.enrolments where student_id = '10000000-0000-4000-8000-000000000005' and batch_id = '46000000-0000-4000-8000-0000000000c1'), 'transferred', 'the old enrolment is closed as transferred');
select is((select batch_id from public.enrolments where student_id = '10000000-0000-4000-8000-000000000005' and status = 'active'), '46000000-0000-4000-8000-0000000000c2'::uuid, 'and the new one is active');
select is((select t.outstanding_paise from public.fee_plans fp, public.fee_plan_totals(fp.id) t where fp.student_id = '10000000-0000-4000-8000-000000000005' and fp.branch_id = '20000000-0000-4000-8000-00000000000a'), 0::bigint, 'nothing is left to pay at the old branch');
select is((select t.outstanding_paise from public.fee_plans fp, public.fee_plan_totals(fp.id) t where fp.student_id = '10000000-0000-4000-8000-000000000005' and fp.branch_id = '20000000-0000-4000-8000-00000000000b'), 26000::bigint, 'the unpaid fee moved to the new branch');
select is((select t.due_now_paise from public.fee_plans fp, public.fee_plan_totals(fp.id) t where fp.student_id = '10000000-0000-4000-8000-000000000005' and fp.branch_id = '20000000-0000-4000-8000-00000000000b'), 6000::bigint, 'what was due is due now');
select is((select fi.amount_paise || ' ' || (fi.due_on = public.today_ist() + 30) from public.fee_installments fi join public.fee_plans fp on fp.id = fi.plan_id where fp.student_id = '10000000-0000-4000-8000-000000000005' and fp.branch_id = '20000000-0000-4000-8000-00000000000b'), '20000 true', 'the installment not due yet keeps its date');
select is((select status from public.leave_requests where student_id = '10000000-0000-4000-8000-000000000005'), 'withdrawn', 'a waiting leave request is withdrawn');
select is((select count(*)::int from public.notifications where user_id = '10000000-0000-4000-8000-000000000005' and kind = 'transfer'), 1, 'the student is told');
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
set local role authenticated;
select is((select carried_paise from public.branch_transfers where student_id = '10000000-0000-4000-8000-000000000005'), 26000::bigint, 'an Admin of the old branch with Accounts sees the transfer');
reset role;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000004","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from public.branch_transfers), 0, 'a teacher does not');
reset role;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$ select public.transfer_student('10000000-0000-4000-8000-000000000005', '46000000-0000-4000-8000-0000000000c3', public.today_ist() + 1) $$, '23514', null, 'not a future date');
reset role;
select * from finish();
rollback;
