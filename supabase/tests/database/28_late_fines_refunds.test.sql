-- Unit 29: late fines and refunds.
begin;
-- Dates in this app are Indian dates; current_date must match them.
set local timezone = 'Asia/Kolkata';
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
-- Late-fee rules of real (demo) branches stay out of this test.
update public.fee_fine_settings set enabled = false;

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


-- Unit 29 fixtures. A year around today with a batch in branch A whose
-- first installment (₹30,000) was due 30 days ago and second (₹20,000)
-- is due in 60 days. Meera is a student of that batch.
insert into public.academic_years (id, label, starts_on, ends_on) values
  ('40000000-0000-4000-8000-000000000003', '2077-78', current_date - 100, current_date + 200);
insert into public.batches (id, branch_id, academic_year_id, class_id, board_id, medium_id, shift, name) values
  ('46000000-0000-4000-8000-0000000000c0', '20000000-0000-4000-8000-00000000000a',
   '40000000-0000-4000-8000-000000000003', '44000000-0000-4000-8000-00000000000a',
   '41000000-0000-4000-8000-000000000001', '42000000-0000-4000-8000-000000000001', 'morning', 'Now Batch A');
insert into public.batch_fees (batch_id, installment_1_paise, installment_1_due_on, installment_2_paise, installment_2_due_on)
values ('46000000-0000-4000-8000-0000000000c0', 3000000, current_date - 30, 2000000, current_date + 60);
insert into auth.users (id, aud, role, email, created_at) values
  ('10000000-0000-4000-8000-000000000041', 'authenticated', 'authenticated', 'tsta00041@login.tuition.test', now());
insert into public.profiles (id, role, username, full_name, is_active, must_change_password) values
  ('10000000-0000-4000-8000-000000000041', 'student', 'TSTA00041', 'Meera Test', true, false);
insert into public.students (id, branch_id, admission_no, parent_name) values
  ('10000000-0000-4000-8000-000000000041', '20000000-0000-4000-8000-00000000000a', 'TSTA00041', 'Meera Parent');
insert into public.enrolments (student_id, batch_id) values
  ('10000000-0000-4000-8000-000000000041', '46000000-0000-4000-8000-0000000000c0');

-- ---- Settings
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000003"}', true);
select throws_ok($$select public.save_fine_settings('20000000-0000-4000-8000-00000000000a', true, 7, 25000)$$,
  '42501', 'Not allowed', 'an Admin of another branch cannot set late fines');
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002"}', true);
select results_eq($$select enabled, grace_days, amount_paise from public.fine_settings('20000000-0000-4000-8000-00000000000a')$$,
  $$values (false, 7, 10000::bigint)$$, 'late fines are off by default');
select throws_ok($$select public.save_fine_settings('20000000-0000-4000-8000-00000000000a', true, 100, 25000)$$,
  '23514', 'Grace days are 0 to 90', 'grace days are limited');
select lives_ok($$select public.save_fine_settings('20000000-0000-4000-8000-00000000000a', true, 7, 25000)$$,
  'the Fees Admin switches late fines on: ₹250 after 7 days');
select lives_ok($$select public.create_fee_plan('10000000-0000-4000-8000-000000000041')$$, 'Meera gets a fee plan');
reset role;
-- A plan made today dates a past installment today (R4-3); set the first
-- one back 30 days so it is overdue, as the test needs (the ledger trigger
-- refuses changes, so it is off for this one statement).
set local session_replication_role = replica;
update public.fee_installments set due_on = current_date - 30
where seq = 1 and plan_id = (select id from public.fee_plans where student_id = '10000000-0000-4000-8000-000000000041');
set local session_replication_role = origin;

-- ---- Nightly fines
select is(public.apply_late_fines(), 1, 'the overdue installment gets a fine');
select is(public.apply_late_fines(), 0, 'only once per installment');
select results_eq(
  $$select amount_paise, installment_id is not null, reason like 'Late fee: installment 1 %'
    from public.fee_adjustments where student_id = '10000000-0000-4000-8000-000000000041' and kind = 'fine'$$,
  $$values (25000::bigint, true, true)$$, 'the fine names the installment');
select is((select count(*)::integer from public.notifications
  where user_id = '10000000-0000-4000-8000-000000000041' and kind = 'late_fee'), 1, 'the student is told in the app');
select is((select count(*)::integer from public.notification_outbox
  where user_id = '10000000-0000-4000-8000-000000000041' and channel = 'email'), 0, 'no email for a late fee');

-- ---- Waive
select set_config('t.fine', (select id from public.fee_adjustments where kind = 'fine'
  and student_id = '10000000-0000-4000-8000-000000000041')::text, true);
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000003"}', true);
select throws_ok($$select public.waive_fine(current_setting('t.fine')::uuid, 'Kind')$$,
  'P0002', 'Fee plan not found', 'an Admin of another branch cannot waive (the plan is hidden)');
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002"}', true);
select throws_ok($$select public.waive_fine(current_setting('t.fine')::uuid, ' ')$$,
  '23514', 'Write a reason', 'a waiver needs a reason');
select lives_ok($$select public.waive_fine(current_setting('t.fine')::uuid, 'Parent was in hospital')$$,
  'the Fees Admin waives the fine');
select throws_ok($$select public.waive_fine(current_setting('t.fine')::uuid, 'Again')$$,
  '23514', 'This fine is already waived', 'a fine is waived once');
select results_eq(
  $$select (x->>'late_fee')::boolean, (x->>'waived')::boolean
    from public.student_fees('10000000-0000-4000-8000-000000000041') f, jsonb_array_elements(f->'adjustments') x
    where x->>'kind' = 'fine'$$,
  $$values (true, true)$$, 'the fee card shows a waived late fee');
reset role;
select is(public.apply_late_fines(), 0, 'a waived fine is not added again');

-- ---- Refunds
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002"}', true);
select set_config('t.plan', (select id from public.fee_plans where student_id = '10000000-0000-4000-8000-000000000041')::text, true);
select throws_ok($$select public.record_refund(current_setting('t.plan')::uuid, 100, 'cash', 'Left early')$$,
  '23514', 'This is more than what was paid', 'nothing paid, nothing to refund');
select lives_ok($$select public.record_payment(current_setting('t.plan')::uuid, 1000000, 'cash')$$, 'Meera pays ₹10,000');
select throws_ok($$select public.record_refund(current_setting('t.plan')::uuid, 1000001, 'cash', 'Left early')$$,
  '23514', 'This is more than what was paid', 'a refund is at most what was paid');
select throws_ok($$select public.record_refund(current_setting('t.plan')::uuid, 200000, 'cheque', 'Left early', ' ')$$,
  '23514', 'Write the cheque number', 'a cheque refund needs its number');
select throws_ok($$select public.record_refund(current_setting('t.plan')::uuid, 200000, 'upi', '')$$,
  '23514', 'Write a reason', 'a refund needs a reason');
select lives_ok($$select public.record_refund(current_setting('t.plan')::uuid, 200000, 'upi', 'Left the batch in October', 'UPI 99')$$,
  'the Fees Admin records a refund');
select results_eq(
  $$select (f->'totals'->>'refunded_paise')::bigint, (f->'totals'->>'outstanding_paise')::bigint,
           jsonb_array_length(f->'refunds'), f->'refunds'->0->>'refunded_by'
    from public.student_fees('10000000-0000-4000-8000-000000000041') f$$,
  $$values (200000::bigint, 4200000::bigint, 1, 'Test Admin A'::text)$$,
  'the refund raises the balance and shows on the fee card');
select is((select count(*)::integer from public.refunds_between('20000000-0000-4000-8000-00000000000a',
  current_date - 7, current_date)), 1, 'the branch refund list shows it');
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000003"}', true);
select throws_ok($$select * from public.refunds_between('20000000-0000-4000-8000-00000000000a', current_date - 7, current_date)$$,
  '42501', 'Not allowed', 'an Admin of another branch cannot list them');
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000041"}', true);
select is((select jsonb_array_length(f->'refunds') from public.student_fees('10000000-0000-4000-8000-000000000041') f), 1,
  'the student sees the refund');
reset role;
select is((select count(*)::integer from public.notifications
  where user_id = '10000000-0000-4000-8000-000000000041' and kind = 'refund_recorded'), 1, 'the student is told about the refund');

select * from finish();
rollback;
