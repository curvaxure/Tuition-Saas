-- Unit 18: fees ledger (plans, adjustments, payments, reversals, receipts, dues, access).
begin;
create extension if not exists pgtap with schema extensions;
select plan(43);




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


-- Unit 18 fixtures. Aarav joins Batch A. Batch A's fee for 2088-89:
-- ₹30,000 due 15 Jun 2088 and ₹20,000 due 15 Oct 2088 (both in the
-- future, so nothing is due until a test moves a date).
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
insert into public.batch_fees (batch_id, installment_1_paise, installment_1_due_on, installment_2_paise, installment_2_due_on)
values ('46000000-0000-4000-8000-00000000000a', 3000000, '2088-06-15', 2000000, '2088-10-15');

select is(public.format_inr(1250000), '₹12,500', 'Money shows in rupees');
select is(public.format_inr(10000000), '₹1,00,000', 'Money uses Indian grouping');
select is(public.format_inr(5050), '₹50.50', 'Paise show when there are any');

-- Admin A (Fees switch)
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002"}', true);
select lives_ok(
  $$ select public.create_fee_plan('10000000-0000-4000-8000-000000000005', 500000, 0, 100000, 'Sibling discount') $$,
  'The Fees Admin creates a plan from the batch fee with a discount and an opening due'
);
select throws_ok(
  $$ select public.create_fee_plan('10000000-0000-4000-8000-000000000005') $$,
  '23505', 'The student already has a fee plan for this year',
  'One plan per student per year'
);
select throws_ok(
  $$ select public.create_fee_plan('10000000-0000-4000-8000-000000000031', 6000000) $$,
  '23514', 'Discount and scholarship are more than the fee',
  'A discount cannot be more than the fee'
);
select throws_ok(
  $$ select public.create_fee_plan('10000000-0000-4000-8000-000000000008') $$,
  '42501', 'Not allowed',
  'An Admin cannot create a plan in another branch'
);
select results_eq(
  $$ select seq, amount_paise, due_on from public.fee_installments order by seq $$,
  $$ values (1::smallint, 3000000::bigint, '2088-06-15'::date), (2::smallint, 2000000::bigint, '2088-10-15'::date) $$,
  'The plan has the batch''s two installments'
);
select results_eq(
  $$ select (f->'totals'->>'outstanding_paise')::bigint, (f->'totals'->>'due_now_paise')::bigint
     from public.student_fees('10000000-0000-4000-8000-000000000005') f $$,
  $$ values (4600000::bigint, -400000::bigint) $$,
  'Outstanding = installments + opening due - discount; nothing is due yet'
);
select results_eq(
  $$ select x->>'status', (x->>'covered_paise')::bigint
     from public.student_fees('10000000-0000-4000-8000-000000000005') f,
          jsonb_array_elements(f->'installments') x order by x->>'seq' $$,
  $$ values ('part_paid'::text, 400000::bigint), ('upcoming'::text, 0::bigint) $$,
  'The discount covers the opening due first, then installment 1'
);
select results_eq(
  $$ select receipt_number from public.record_payment(
       (select id from public.fee_plans where student_id = '10000000-0000-4000-8000-000000000005'),
       1000000, 'cash') $$,
  $$ values ('TSTA/2088-89/0001'::text) $$,
  'A payment gets the first receipt number of the branch and year'
);
select results_eq(
  $$ select receipt_number from public.record_payment(
       (select id from public.fee_plans where student_id = '10000000-0000-4000-8000-000000000005'),
       500000, 'upi', 'UPI 4411', public.today_ist() - 2) $$,
  $$ values ('TSTA/2088-89/0002'::text) $$,
  'The next payment gets the next number'
);
select throws_ok(
  $$ select * from public.record_payment(
       (select id from public.fee_plans where student_id = '10000000-0000-4000-8000-000000000005'),
       100000, 'cheque') $$,
  '23514', 'Write the cheque number',
  'A cheque needs its number'
);
select throws_ok(
  $$ select * from public.record_payment(
       (select id from public.fee_plans where student_id = '10000000-0000-4000-8000-000000000005'),
       99999999, 'cash') $$,
  '23514', 'This is more than the balance for the year',
  'A payment cannot be more than the year''s balance'
);
select throws_ok(
  $$ select * from public.record_payment(
       (select id from public.fee_plans where student_id = '10000000-0000-4000-8000-000000000005'),
       100000, 'cash', null, public.today_ist() + 1) $$,
  '23514', 'The date must be today or within the last year',
  'A payment cannot be dated in the future'
);
select results_eq(
  $$ select (x->>'covered_paise')::bigint
     from public.student_fees('10000000-0000-4000-8000-000000000005') f,
          jsonb_array_elements(f->'installments') x where x->>'seq' = '1' $$,
  $$ values (1900000::bigint) $$,
  'Payments go to the oldest installment'
);
select throws_ok(
  $$ select public.reverse_payment((select payment_id from public.receipts where number = 'TSTA/2088-89/0001'), ' ') $$,
  '23514', 'Write a reason',
  'A reversal needs a reason'
);
select lives_ok(
  $$ select public.reverse_payment((select payment_id from public.receipts where number = 'TSTA/2088-89/0001'), 'Entered twice') $$,
  'The Fees Admin reverses a payment'
);
select throws_ok(
  $$ select public.reverse_payment((select payment_id from public.receipts where number = 'TSTA/2088-89/0001'), 'Again') $$,
  '23514', 'This payment was already reversed',
  'A payment is reversed once'
);
select throws_ok(
  $$ select public.reverse_payment((select id from public.payments where amount_paise < 0), 'Undo the undo') $$,
  '23514', 'A reversal cannot be reversed',
  'A reversal cannot be reversed'
);
select results_eq(
  $$ select (f->'totals'->>'outstanding_paise')::bigint, (f->'totals'->>'paid_paise')::bigint
     from public.student_fees('10000000-0000-4000-8000-000000000005') f $$,
  $$ values (4100000::bigint, 500000::bigint) $$,
  'After the reversal only the second payment counts'
);
select throws_ok(
  $$ update public.payments set amount_paise = 1 $$,
  '42501', null,
  'The app cannot change payments'
);
select lives_ok(
  $$ select public.add_fee_adjustment((select id from public.fee_plans where student_id = '10000000-0000-4000-8000-000000000005'),
     'fine', 20000, 'Late payment') $$,
  'A fine is added'
);
select throws_ok(
  $$ select public.add_fee_adjustment((select id from public.fee_plans where student_id = '10000000-0000-4000-8000-000000000005'),
     'waiver', 30000, 'Waive more') $$,
  '23514', 'A waiver can cancel at most the fines',
  'A waiver cannot be more than the fines'
);
select lives_ok(
  $$ select public.add_fee_adjustment((select id from public.fee_plans where student_id = '10000000-0000-4000-8000-000000000005'),
     'waiver', 20000, 'First time') $$,
  'The fine is waived'
);
select results_eq(
  $$ select full_name, outstanding_paise, overdue_days from public.fee_dues('20000000-0000-4000-8000-00000000000a') $$,
  $$ values ('Test Student'::text, 4100000::bigint, null::int) $$,
  'Dues list the branch''s plans with their balance'
);
select is(
  (select count(*)::int from public.payments_between('20000000-0000-4000-8000-00000000000a', public.today_ist() - 7, public.today_ist())),
  3,
  'The payments list shows payments and the reversal'
);
reset role;

-- installment 1 becomes overdue
alter table public.fee_installments disable trigger user;
update public.fee_installments set due_on = public.today_ist() - 10 where seq = 1;
alter table public.fee_installments enable trigger user;
select throws_ok(
  $$ update public.payments set amount_paise = 1 $$,
  '23514', 'payments rows are never changed or deleted',
  'Even the database owner cannot change a payment'
);
select lives_ok(
  $$ select public.attach_receipt_file((select id from public.receipts where number = 'TSTA/2088-89/0002'),
     '20000000-0000-4000-8000-00000000000a/40000000-0000-4000-8000-000000000001/receipt/test.pdf', 2048) $$,
  'The function attaches the receipt PDF'
);
select results_eq(
  $$ select public.receipt_for_pdf((select id from public.receipts where number = 'TSTA/2088-89/0002'))->>'student_name' $$,
  $$ values ('Test Student'::text) $$,
  'The PDF data names the student'
);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002"}', true);
select results_eq(
  $$ select installments_due, overdue_days, due_now_paise > 0 from public.fee_dues('20000000-0000-4000-8000-00000000000a') $$,
  $$ values (1, 10, true) $$,
  'An installment past its date shows as overdue with its days'
);
select throws_ok(
  $$ select public.attach_receipt_file((select id from public.receipts limit 1), 'x/y.pdf', 10) $$,
  '42501', null,
  'The app cannot attach receipt files'
);

-- Admin B (no Fees switch, other branch)
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000003"}', true);
select is(
  (select count(*)::int from public.fee_plans) + (select count(*)::int from public.payments),
  0,
  'An Admin without the Fees switch sees no fee rows'
);
select throws_ok(
  $$ select public.student_fees('10000000-0000-4000-8000-000000000005') $$,
  '42501', 'Not allowed',
  'An Admin of another branch cannot read a student''s fees'
);
select throws_ok(
  $$ select * from public.record_payment((select id from public.fee_plans limit 1), 100, 'cash') $$,
  'P0002', 'Fee plan not found',
  'An Admin of another branch cannot record a payment'
);
select is(
  (select count(*)::int from public.files where area = 'receipt'),
  0,
  'An Admin of another branch cannot see the receipt PDF'
);

-- Teacher
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000004"}', true);
select throws_ok(
  $$ select * from public.fee_dues() $$,
  '42501', 'Not allowed',
  'A teacher cannot read dues'
);

-- The student
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000005"}', true);
select results_eq(
  $$ select (select count(*)::int from public.payments), (select count(*)::int from public.receipts),
            (select count(*)::int from public.files where area = 'receipt') $$,
  $$ values (3, 2, 1) $$,
  'The student reads their payments, receipts and receipt PDF'
);
select ok(
  (public.student_fees('10000000-0000-4000-8000-000000000005')->>'plan_id') is not null,
  'The student reads their fee summary'
);
select throws_ok(
  $$ select public.student_fees('10000000-0000-4000-8000-000000000031') $$,
  '42501', 'Not allowed',
  'A student cannot read another student''s fees'
);
select throws_ok(
  $$ select * from public.record_payment((select id from public.fee_plans limit 1), 100, 'cash') $$,
  'P0002', 'Fee plan not found',
  'A student cannot record a payment'
);
reset role;

select results_eq(
  $$ select kind, body like '%₹10,000%' from public.notifications
     where user_id = '10000000-0000-4000-8000-000000000005' and kind like 'fee%' $$,
  $$ values ('fee_reversed'::text, true) $$,
  'The student is told about the reversal'
);
select is(
  (select count(*)::int from public.audit_log where table_name = 'payments'
   and after->>'student_id' = '10000000-0000-4000-8000-000000000005'),
  3,
  'Payments and the reversal are audited'
);

select * from finish();
rollback;
