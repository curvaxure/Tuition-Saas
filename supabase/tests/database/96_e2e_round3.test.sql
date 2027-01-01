-- End-to-end round 3 fixes (20261231000300_e2e_round3): a student moves
-- back to a branch they were in earlier in the year.
begin;
create extension if not exists pgtap with schema extensions;
select plan(67);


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

-- Transfer fixtures (from 55_branch_transfers): batches of the current
-- year in branches A and B; a student in A with a fee plan (installment 1 overdue, 2 not due yet,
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

-- end transfer fixtures

-- 1. R3STAFF-4: moving back to a branch the student was in this year
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;
select isnt(public.create_fee_plan('10000000-0000-4000-8000-000000000005', 4000), null, 'the student has a fee plan');
-- The plan is made today, so its first installment falls due today (R4-3);
-- set it back ten days so it is overdue, as the test needs (the ledger
-- trigger refuses changes, so it is off for this one statement).
reset role;
set local session_replication_role = replica;
update public.fee_installments set due_on = public.today_ist() - 10
where seq = 1 and plan_id = (select id from public.fee_plans where student_id = '10000000-0000-4000-8000-000000000005');
set local session_replication_role = origin;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;
select lives_ok($$ select public.transfer_student('10000000-0000-4000-8000-000000000005', '46000000-0000-4000-8000-0000000000c2') $$, 'the student moves to branch B');
select lives_ok($$ select public.record_payment((select id from public.fee_plans where student_id = '10000000-0000-4000-8000-000000000005' and branch_id = '20000000-0000-4000-8000-00000000000b'), 100, 'cash') $$, 'a payment at branch B');
reset role;
select is((select t.due_now_paise from public.fee_plans fp, public.fee_plan_totals(fp.id) t where fp.student_id = '10000000-0000-4000-8000-000000000005' and fp.branch_id = '20000000-0000-4000-8000-00000000000a'), 0::bigint, 'the plan left behind shows nothing due now (not a negative amount)');
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;
select lives_ok($$ select public.transfer_student('10000000-0000-4000-8000-000000000005', '46000000-0000-4000-8000-0000000000c1', null, 'Moved back') $$, 'the student moves back to branch A, into the batch they left');
reset role;
select is((select batch_id from public.enrolments where student_id = '10000000-0000-4000-8000-000000000005' and status = 'active'), '46000000-0000-4000-8000-0000000000c1'::uuid, 'the student is in their old batch again');
select is((select count(*)::int from public.fee_plans where student_id = '10000000-0000-4000-8000-000000000005'), 2, 'the branch A plan is reused, not made again');
select is((select t.outstanding_paise || ' ' || t.due_now_paise from public.fee_plans fp, public.fee_plan_totals(fp.id) t where fp.student_id = '10000000-0000-4000-8000-000000000005' and fp.branch_id = '20000000-0000-4000-8000-00000000000b'), '0 0', 'nothing is left to pay at branch B');
select is((select count(*)::int from public.payments pm join public.fee_plans fp on fp.id = pm.plan_id where fp.student_id = '10000000-0000-4000-8000-000000000005' and fp.branch_id = '20000000-0000-4000-8000-00000000000b'), 1, 'the branch B payment stays on its plan');
select is((select t.outstanding_paise || ' ' || t.due_now_paise from public.fee_plans fp, public.fee_plan_totals(fp.id) t where fp.student_id = '10000000-0000-4000-8000-000000000005' and fp.branch_id = '20000000-0000-4000-8000-00000000000a'), '25900 5900', 'the unpaid fee is back at branch A: 59 due now, 200 later');
select is((select opening_due_paise || ' ' || returned_due_paise from public.fee_plans where student_id = '10000000-0000-4000-8000-000000000005' and branch_id = '20000000-0000-4000-8000-00000000000a'), '5900 5900', 'what is due now is added to the opening due, as on the way out');
select is((select string_agg(st.seq || ':' || st.status || ':' || st.covered_paise, ' ' order by st.seq) from public.fee_plans fp, public.fee_installment_status(fp.id) st where fp.student_id = '10000000-0000-4000-8000-000000000005' and fp.branch_id = '20000000-0000-4000-8000-00000000000a'), '1:overdue:4100 2:upcoming:0', 'the move away and back cancel out: the old installments show what is really paid (discount and the branch B payment), and the installment that came back is not listed twice (R4-6)');
select is((select t.opening_paise || ' ' || t.installments_paise || ' ' || t.carried_paise from public.fee_plans fp, public.fee_plan_totals(fp.id) t where fp.student_id = '10000000-0000-4000-8000-000000000005' and fp.branch_id = '20000000-0000-4000-8000-00000000000a'), '0 30000 100', 'no opening due or carry for the undone move; only the payment made at branch B stays as moved');
select is((select d.installments_due from public.fee_dues('20000000-0000-4000-8000-00000000000a') d where d.student_id = '10000000-0000-4000-8000-000000000005'), 1, 'Dues counts the overdue installment (R4-7)');
select is((select fi.amount_paise || ' ' || (fi.due_on = public.today_ist() + 30) || ' ' || fi.is_carried_back from public.fee_installments fi join public.fee_plans fp on fp.id = fi.plan_id where fp.student_id = '10000000-0000-4000-8000-000000000005' and fp.branch_id = '20000000-0000-4000-8000-00000000000a' and fi.seq = 3), '20000 true true', 'and keeps its date');
select is((select bt.carried_paise || ' ' || (bt.to_plan_id = fp.id) from public.branch_transfers bt, public.fee_plans fp where bt.student_id = '10000000-0000-4000-8000-000000000005' and bt.to_branch_id = '20000000-0000-4000-8000-00000000000a' and fp.student_id = bt.student_id and fp.branch_id = bt.to_branch_id), '25900 true', 'the move back is recorded against the reused plan');
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;
select lives_ok($$ select public.record_payment((select id from public.fee_plans where student_id = '10000000-0000-4000-8000-000000000005' and branch_id = '20000000-0000-4000-8000-00000000000a'), 1000, 'cash') $$, 'a payment at branch A');
reset role;
select is((select t.outstanding_paise || ' ' || t.due_now_paise from public.fee_plans fp, public.fee_plan_totals(fp.id) t where fp.student_id = '10000000-0000-4000-8000-000000000005' and fp.branch_id = '20000000-0000-4000-8000-00000000000a'), '24900 4900', 'it pays what was due now first');
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;
select lives_ok($$ select public.transfer_student('10000000-0000-4000-8000-000000000005', '46000000-0000-4000-8000-0000000000c2') $$, 'and the student can move to branch B once more');
reset role;
select is((select t.outstanding_paise || ' ' || t.due_now_paise from public.fee_plans fp, public.fee_plan_totals(fp.id) t where fp.student_id = '10000000-0000-4000-8000-000000000005' and fp.branch_id = '20000000-0000-4000-8000-00000000000b'), '24900 4900', 'with the fee following again');

-- 2. R3STAFF-7: reopening a closed centre switches its logins on again.
-- Centre Delta: head 41, teacher 42, student 43 on; 44 was already off
-- before the close and 45 is deleted. Centre Echo is closed the same way
-- and had its deletion undone before the fix (status set back by hand).
select set_config('request.jwt.claims', '', true);
insert into public.centres (id, code, name, status, plan) values
  ('c9000000-0000-4000-8000-00000000000d', 'r3-delta', 'R3 Delta', 'active', 'growth'),
  ('c9000000-0000-4000-8000-00000000000e', 'r3-echo', 'R3 Echo', 'active', 'growth');
insert into auth.users (id, aud, role, email) values
  ('10000000-0000-4000-8000-000000000041', 'authenticated', 'authenticated', 'head@r3-delta.test'),
  ('10000000-0000-4000-8000-000000000042', 'authenticated', 'authenticated', 'teacher@r3-delta.test'),
  ('10000000-0000-4000-8000-000000000043', 'authenticated', 'authenticated', 'student@r3-delta.test'),
  ('10000000-0000-4000-8000-000000000044', 'authenticated', 'authenticated', 'off@r3-delta.test'),
  ('10000000-0000-4000-8000-000000000045', 'authenticated', 'authenticated', 'gone@r3-delta.test'),
  ('10000000-0000-4000-8000-000000000051', 'authenticated', 'authenticated', 'head@r3-echo.test'),
  ('10000000-0000-4000-8000-000000000052', 'authenticated', 'authenticated', 'teacher@r3-echo.test'),
  ('7f000000-0000-4000-8000-000000000091', 'authenticated', 'authenticated', 'owner@r3-platform.test');
insert into public.profiles (id, centre_id, role, username, full_name, is_active, must_change_password) values
  ('10000000-0000-4000-8000-000000000041', 'c9000000-0000-4000-8000-00000000000d', 'super_admin', 'r3d-head', 'Delta Head', true, false),
  ('10000000-0000-4000-8000-000000000042', 'c9000000-0000-4000-8000-00000000000d', 'teacher', 'r3d-teacher', 'Delta Teacher', true, false),
  ('10000000-0000-4000-8000-000000000043', 'c9000000-0000-4000-8000-00000000000d', 'student', 'R3D001', 'Delta Student', true, false),
  ('10000000-0000-4000-8000-000000000044', 'c9000000-0000-4000-8000-00000000000d', 'teacher', 'r3d-off', 'Delta Off', false, false),
  ('10000000-0000-4000-8000-000000000045', 'c9000000-0000-4000-8000-00000000000d', 'teacher', 'r3d-gone', 'Delta Gone', true, false),
  ('10000000-0000-4000-8000-000000000051', 'c9000000-0000-4000-8000-00000000000e', 'super_admin', 'r3e-head', 'Echo Head', true, false),
  ('10000000-0000-4000-8000-000000000052', 'c9000000-0000-4000-8000-00000000000e', 'teacher', 'r3e-teacher', 'Echo Teacher', true, false);
insert into public.platform_staff (user_id, role, full_name) values
  ('7f000000-0000-4000-8000-000000000091', 'owner', 'R3 Owner');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000041","role":"authenticated"}', true);
select isnt(public.close_centre('r3-delta', 'Testing'), null, 'the Delta head closes the centre');
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000051","role":"authenticated"}', true);
select isnt(public.close_centre('r3-echo'), null, 'the Echo head closes theirs');
reset role;
set local role service_role;
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
select public.finish_centre_close('c9000000-0000-4000-8000-00000000000d');
select public.finish_centre_close('c9000000-0000-4000-8000-00000000000e');
reset role;
-- Delta's teacher 45 is deleted while the centre is closed; Echo's
-- deletion is undone the way it was before this fix (status only).
update public.profiles set deleted_at = now() where id = '10000000-0000-4000-8000-000000000045';
update public.centres set status = 'paused', paused_at = now(), paused_reason = 'platform',
  closed_at = null, delete_after = null where id = 'c9000000-0000-4000-8000-00000000000e';
select is((select count(*)::int from public.profiles where centre_id in ('c9000000-0000-4000-8000-00000000000d', 'c9000000-0000-4000-8000-00000000000e') and is_active), 0, 'no login of either closed centre works');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"7f000000-0000-4000-8000-000000000091","role":"authenticated"}', true);
select lives_ok($$ select public.platform_cancel_delete('c9000000-0000-4000-8000-00000000000d') $$, 'the platform owner undoes Delta''s deletion');
reset role;
select is((select string_agg(username, ' ' order by username collate "C") from public.profiles where centre_id = 'c9000000-0000-4000-8000-00000000000d' and is_active), 'R3D001 r3d-head r3d-teacher', 'exactly the logins the close switched off are on again (not the one off before, not the deleted one)');
select isnt((select reopened_at from public.centre_closures where centre_id = 'c9000000-0000-4000-8000-00000000000d'), null, 'the closure is marked reopened');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"7f000000-0000-4000-8000-000000000091","role":"authenticated"}', true);
select is(public.platform_set_paused('c9000000-0000-4000-8000-00000000000d', false), 'active', 'Delta is resumed');
select is(public.platform_set_paused('c9000000-0000-4000-8000-00000000000e', false), 'active', 'Echo, reopened before the fix, is resumed');
reset role;
select is((select count(*)::int from public.profiles where centre_id = 'c9000000-0000-4000-8000-00000000000e' and is_active), 2, 'and its logins are on again');
select is((select count(*)::int from public.profiles where centre_id = 'c9000000-0000-4000-8000-00000000000d' and is_active), 3, 'Delta keeps its logins after resuming');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000041","role":"authenticated"}', true);
select is(public.my_role(), 'super_admin', 'the Delta head is signed in again');
reset role;

-- 3. R3STAFF-2: a waived fine is not money paid towards the installments.
-- Student 9 in Now A2 (branch A) with the same fee as Now A.
select set_config('request.jwt.claims', '', true);
insert into auth.users (id, aud, role, email) values
  ('10000000-0000-4000-8000-000000000009', 'authenticated', 'authenticated', 't-stu9@login.tuition.test');
insert into public.profiles (id, centre_id, role, username, full_name, is_active, must_change_password) values
  ('10000000-0000-4000-8000-000000000009', (select centre_id from public.profiles where id = '10000000-0000-4000-8000-000000000005'),
   'student', 'TSTA88909', 'Test Student Nine', true, false);
insert into public.consents (student_id, policy_version_id, method, given_by_name, relation)
  (select '10000000-0000-4000-8000-000000000009', v.id, 'app', 'Test Parent Nine', 'mother'
   from public.policy_versions v where v.is_current);
insert into public.students (id, branch_id, admission_no, parent_name) values
  ('10000000-0000-4000-8000-000000000009', '20000000-0000-4000-8000-00000000000a', 'TSTA88909', 'Test Parent Nine');
insert into public.enrolments (student_id, batch_id) values
  ('10000000-0000-4000-8000-000000000009', '46000000-0000-4000-8000-0000000000c3');
insert into public.batch_fees (batch_id, installment_1_paise, installment_1_due_on,
                               installment_2_paise, installment_2_due_on)
  values ('46000000-0000-4000-8000-0000000000c3', 10000, public.today_ist() - 10,
          20000, public.today_ist() + 30);
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select set_config('test.plan9', public.create_fee_plan('10000000-0000-4000-8000-000000000009')::text, true);
reset role;
set local session_replication_role = replica;
update public.fee_installments set due_on = public.today_ist() - 10
where seq = 1 and plan_id = current_setting('test.plan9')::uuid;
set local session_replication_role = origin;
set local role authenticated;
select set_config('test.fine9', public.add_fee_adjustment(current_setting('test.plan9')::uuid, 'fine', 150, 'Late')::text, true);
select lives_ok($$ select public.waive_fine(current_setting('test.fine9')::uuid, 'First time') $$, 'the fine is waived');
select lives_ok($$ select public.record_payment(current_setting('test.plan9')::uuid, 500, 'cash') $$, 'a payment');
select lives_ok($$ select public.record_refund(current_setting('test.plan9')::uuid, 200, 'cash', 'Paid twice') $$, 'a refund');
reset role;
select is((select string_agg(st.seq || ':' || st.status || ':' || st.covered_paise, ' ' order by st.seq) from public.fee_installment_status(current_setting('test.plan9')::uuid) st), '1:overdue:300 2:upcoming:0', 'only the money paid (less the refund) covers the installment');
select is((select t.outstanding_paise || ' ' || t.due_now_paise from public.fee_plan_totals(current_setting('test.plan9')::uuid) t), '29700 9700', 'and the totals agree');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select lives_ok($$ select public.add_fee_adjustment(current_setting('test.plan9')::uuid, 'fine', 100, 'Cheque bounced') $$, 'an unwaived fine');
reset role;
select is((select st.covered_paise from public.fee_installment_status(current_setting('test.plan9')::uuid) st where st.seq = 1), 300::bigint, 'does not change what the payments covered');

-- 4. R3STAFF-1: with student fee alerts Off only the family is told.
-- Student 9's family email is meera@family.test; parent 61 (Meera) uses
-- the same address, parent 62 (Ravi) another. Student 9 has a phone.
select set_config('request.jwt.claims', '', true);
update public.students set parent_email = 'meera@family.test' where id = '10000000-0000-4000-8000-000000000009';
insert into auth.users (id, aud, role, email) values
  ('10000000-0000-4000-8000-000000000061', 'authenticated', 'authenticated', 'meera@login.tuition.test'),
  ('10000000-0000-4000-8000-000000000062', 'authenticated', 'authenticated', 'ravi@login.tuition.test');
insert into public.profiles (id, centre_id, role, username, full_name, is_active, must_change_password, contact_email) values
  ('10000000-0000-4000-8000-000000000061', (select centre_id from public.profiles where id = '10000000-0000-4000-8000-000000000009'),
   'parent', 'r3-meera', 'Meera Nine', true, false, 'Meera@Family.test'),
  ('10000000-0000-4000-8000-000000000062', (select centre_id from public.profiles where id = '10000000-0000-4000-8000-000000000009'),
   'parent', 'r3-ravi', 'Ravi Nine', true, false, 'ravi@work.test');
insert into public.parent_links (parent_id, student_id, relation) values
  ('10000000-0000-4000-8000-000000000061', '10000000-0000-4000-8000-000000000009', 'mother'),
  ('10000000-0000-4000-8000-000000000062', '10000000-0000-4000-8000-000000000009', 'father');
insert into public.push_tokens (user_id, token, platform) values
  ('10000000-0000-4000-8000-000000000009', 'ExponentPushToken[r3-nine]', 'android');
insert into public.centre_policies (centre_id, student_fee_alerts)
  values ((select centre_id from public.profiles where id = '10000000-0000-4000-8000-000000000009'), 'off')
  on conflict (centre_id) do update set student_fee_alerts = 'off';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select is((select count(*)::int from public.send_fee_reminders(array[current_setting('test.plan9')::uuid]) r where r.sent), 1, 'the office sends a fee reminder');
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000009","role":"authenticated"}', true);
select is((select count(*)::int from public.notifications where kind = 'fee_reminder'), 0, 'with fee alerts Off the student does not see it');
select is(jsonb_array_length(public.student_fees('10000000-0000-4000-8000-000000000009') -> 'reminders'), 0, 'nor the office''s reminder on My fees');
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000061","role":"authenticated"}', true);
select is((select count(*)::int from public.notifications where kind = 'fee_reminder' and data ->> 'screen' = '/parent/fees'), 1, 'a parent login is told, pointing at the parent''s fees page');
select is(jsonb_array_length(public.student_fees('10000000-0000-4000-8000-000000000009') -> 'reminders'), 1, 'and sees the reminder on the child''s fees');
reset role;
select set_config('request.jwt.claims', '', true);
select is((select string_agg(o.channel, ',' order by o.channel) from public.notification_outbox o join public.notifications n on n.id = o.notification_id where n.user_id = '10000000-0000-4000-8000-000000000009' and n.kind = 'fee_reminder'), 'email', 'the family email still goes, with no push to the student''s phone');
select is((select count(*)::int from public.notification_outbox o join public.notifications n on n.id = o.notification_id where n.user_id = '10000000-0000-4000-8000-000000000061' and o.channel = 'email'), 0, 'no second email to the same family address');
select is((select count(*)::int from public.notification_outbox o join public.notifications n on n.id = o.notification_id where n.user_id = '10000000-0000-4000-8000-000000000062' and o.channel = 'email'), 1, 'a parent with another address gets an email');
select isnt(public.notify('10000000-0000-4000-8000-000000000009', 'late_fee', 'Late fee added', 'Pay soon', '{}', null, false), null, 'the nightly late fee notice');
select isnt(public.notify('10000000-0000-4000-8000-000000000009', 'announcement', 'Holiday', 'Closed Monday', '{}', null, false), null, 'and an announcement');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000009","role":"authenticated"}', true);
select is((select string_agg(kind, ',') from public.notifications), 'announcement', 'the student sees only the announcement');
reset role;
select set_config('request.jwt.claims', '', true);
update public.centre_policies set student_fee_alerts = 'on' where centre_id = (select centre_id from public.profiles where id = '10000000-0000-4000-8000-000000000009');
select isnt(public.notify('10000000-0000-4000-8000-000000000009', 'refund_recorded', 'Refund recorded', 'Rs 2 refunded', '{}', null, true), null, 'with fee alerts On a refund notice');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000009","role":"authenticated"}', true);
select is((select count(*)::int from public.notifications where kind = 'refund_recorded'), 1, 'reaches the student');
select is(jsonb_array_length(public.student_fees('10000000-0000-4000-8000-000000000009') -> 'reminders'), 1, 'who now sees the reminder on My fees too');
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000062","role":"authenticated"}', true);
select is((select count(*)::int from public.notifications where kind = 'refund_recorded'), 1, 'and the parents as well');
reset role;

-- 5. R3STAFF-6 / R3L-12: reasons and names made only of invisible text
reset role;
select set_config('request.jwt.claims', '', true);
select ok(internal.has_visible_text('Paid twice'), 'plain text is visible');
select ok(internal.has_visible_text(E' \u0915\u094D\u200D\u0937 '), 'Devanagari with a joiner is visible');
select ok(not internal.has_visible_text(E'\u200B\u200B\u200B\u200B'), 'zero-width spaces are not');
select ok(not internal.has_visible_text(E'\u00A0\u00A0\u2060\uFEFF\u200D'), 'nor no-break spaces, word joiners, marks and joiners');
select ok(not coalesce(internal.has_visible_text(null), false), 'nor nothing');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select throws_ok($$ select public.record_refund(current_setting('test.plan9')::uuid, 1, 'cash', E'\u200B\u200B\u200B\u200B') $$, '23514', 'Write some visible text', 'a refund reason must show');
select throws_ok($$ select public.add_fee_adjustment(current_setting('test.plan9')::uuid, 'fine', 100, E'\u00A0\u00A0\u00A0') $$, '23514', 'Write some visible text', 'so must a fine reason');
select throws_ok($$ select public.waive_fine((select id from public.fee_adjustments where plan_id = current_setting('test.plan9')::uuid and kind = 'fine' and reason = 'Cheque bounced'), E'\u200B\u200B\u200B\u200B') $$, '23514', 'Write some visible text', 'and a waiver reason');
select throws_ok($$ select public.save_exam(null, '46000000-0000-4000-8000-0000000000c3', E'\u200B\u200B', public.today_ist(), public.today_ist(), '[]'::jsonb) $$, '23514', 'Write some visible text', 'an exam name must show');
select throws_ok($$ select public.chat_create_group(E'\u200B\u200B', array['10000000-0000-4000-8000-000000000004'::uuid]) $$, '23514', 'Write some visible text', 'so must a chat group name');
select set_config('test.chat', (select g.id from public.chat_create_group('R3 group', array['10000000-0000-4000-8000-000000000004'::uuid]) g)::text, true);
select throws_ok($$ select public.chat_rename_group(current_setting('test.chat')::uuid, E'\u2060\u2060') $$, '23514', 'Write some visible text', 'also when renaming');
select throws_ok($$ select public.save_announcement(null, '20000000-0000-4000-8000-00000000000a', null, null, null, E'\u00A0\u00A0', 'Body', null, 'draft', null) $$, '23514', 'Write some visible text', 'and an announcement title');
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000004","role":"authenticated"}', true);
select throws_ok($$ select public.request_teacher_leave(public.today_ist() + 5, public.today_ist() + 5, E'\u200B\u200B\u200B\u200B') $$, '23514', 'Write some visible text', 'and a teacher''s leave reason');
select throws_ok($$ select public.request_teacher_leave(public.today_ist() + 5, public.today_ist() + 5, '') $$, '23514', 'Write a reason', 'an empty reason still gets the old answer');
reset role;

select * from finish();
rollback;
