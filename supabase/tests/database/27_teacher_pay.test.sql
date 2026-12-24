-- Unit 28a: teacher pay.
begin;
create extension if not exists pgtap with schema extensions;
select plan(39);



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


-- Unit 28 fixtures. July 2000 (the past year), branch A, Old Batch A:
-- Test Teacher (per lecture 500) has one lecture taken, one cancelled,
-- one on a holiday, one given to Test Sub, one in August. Test Sub (per
-- hour 600) also has a 90-minute lecture. Teacher Two (fixed 30,000,
-- first branch A) teaches one lecture in branch B (Old Batch B).
-- Admin A has the Teacher pay switch; the flag is on.
update public.app_settings set value = value || '{"teacherPay": true}' where key = 'features';
insert into public.admin_permissions (user_id, permission) values
  ('10000000-0000-4000-8000-000000000002', 'teacher_pay');
insert into public.profiles (id, role, username, full_name, is_active, must_change_password) values
  ('10000000-0000-4000-8000-000000000025', 'teacher', 't-sub', 'Test Sub', true, false);
insert into public.teachers (id, pay_model, rate_paise) values ('10000000-0000-4000-8000-000000000025', 'per_hour', 60000);
update public.teachers set pay_model = 'per_lecture', rate_paise = 50000 where id = '10000000-0000-4000-8000-000000000004';
update public.teachers set pay_model = 'fixed_monthly', rate_paise = 3000000 where id = '10000000-0000-4000-8000-000000000007';
insert into public.staff_branches (user_id, branch_id) values
  ('10000000-0000-4000-8000-000000000025', '20000000-0000-4000-8000-00000000000a');
insert into public.teacher_subjects (teacher_id, subject_id) values
  ('10000000-0000-4000-8000-000000000025', '45000000-0000-4000-8000-00000000000a');
insert into public.batches (id, branch_id, academic_year_id, class_id, board_id, medium_id, shift, name) values
  ('46000000-0000-4000-8000-0000000000b0', '20000000-0000-4000-8000-00000000000b',
   '40000000-0000-4000-8000-000000000002', '44000000-0000-4000-8000-00000000000b',
   '41000000-0000-4000-8000-000000000001', '42000000-0000-4000-8000-000000000001', 'morning', 'Old Batch B');
insert into public.batch_subjects (batch_id, subject_id) values
  ('46000000-0000-4000-8000-0000000000b0', '45000000-0000-4000-8000-00000000000b');
insert into public.teacher_assignments (teacher_id, batch_id, subject_id, starts_on) values
  ('10000000-0000-4000-8000-000000000004', '46000000-0000-4000-8000-0000000000a0', '45000000-0000-4000-8000-00000000000a', '2000-06-01'),
  ('10000000-0000-4000-8000-000000000025', '46000000-0000-4000-8000-0000000000a0', '45000000-0000-4000-8000-00000000000a', '2000-06-01'),
  ('10000000-0000-4000-8000-000000000007', '46000000-0000-4000-8000-0000000000b0', '45000000-0000-4000-8000-00000000000b', '2000-06-01');
insert into public.batch_holidays (batch_id, starts_on, ends_on, reason) values
  ('46000000-0000-4000-8000-0000000000a0', '2000-07-05', '2000-07-05', 'Test holiday');
insert into public.lectures (id, batch_id, subject_id, teacher_id, room_id, starts_at, ends_at, status, cancel_reason) values
  ('49000000-0000-4000-8000-000000000001', '46000000-0000-4000-8000-0000000000a0', '45000000-0000-4000-8000-00000000000a',
   '10000000-0000-4000-8000-000000000004', '43000000-0000-4000-8000-00000000000a', '2000-07-03 10:00+05:30', '2000-07-03 11:00+05:30', 'scheduled', null),
  ('49000000-0000-4000-8000-000000000002', '46000000-0000-4000-8000-0000000000a0', '45000000-0000-4000-8000-00000000000a',
   '10000000-0000-4000-8000-000000000004', '43000000-0000-4000-8000-00000000000a', '2000-07-04 10:00+05:30', '2000-07-04 11:00+05:30', 'cancelled', 'Test'),
  ('49000000-0000-4000-8000-000000000003', '46000000-0000-4000-8000-0000000000a0', '45000000-0000-4000-8000-00000000000a',
   '10000000-0000-4000-8000-000000000004', '43000000-0000-4000-8000-00000000000a', '2000-07-05 10:00+05:30', '2000-07-05 11:00+05:30', 'scheduled', null),
  ('49000000-0000-4000-8000-000000000004', '46000000-0000-4000-8000-0000000000a0', '45000000-0000-4000-8000-00000000000a',
   '10000000-0000-4000-8000-000000000004', '43000000-0000-4000-8000-00000000000a', '2000-07-06 10:00+05:30', '2000-07-06 11:00+05:30', 'scheduled', null),
  ('49000000-0000-4000-8000-000000000005', '46000000-0000-4000-8000-0000000000a0', '45000000-0000-4000-8000-00000000000a',
   '10000000-0000-4000-8000-000000000025', '43000000-0000-4000-8000-00000000000a', '2000-07-07 10:00+05:30', '2000-07-07 11:30+05:30', 'scheduled', null),
  ('49000000-0000-4000-8000-000000000006', '46000000-0000-4000-8000-0000000000a0', '45000000-0000-4000-8000-00000000000a',
   '10000000-0000-4000-8000-000000000004', '43000000-0000-4000-8000-00000000000a', '2000-08-01 10:00+05:30', '2000-08-01 11:00+05:30', 'scheduled', null),
  ('49000000-0000-4000-8000-000000000007', '46000000-0000-4000-8000-0000000000b0', '45000000-0000-4000-8000-00000000000b',
   '10000000-0000-4000-8000-000000000007', '43000000-0000-4000-8000-00000000000b', '2000-07-03 10:00+05:30', '2000-07-03 11:00+05:30', 'scheduled', null);
insert into public.substitutions (lecture_id, branch_id, original_teacher_id, substitute_teacher_id) values
  ('49000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-00000000000a',
   '10000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000025');
update public.lectures set teacher_id = '10000000-0000-4000-8000-000000000025', is_custom = true
  where id = '49000000-0000-4000-8000-000000000004';
insert into public.attendance (lecture_id, student_id, batch_id, status) values
  ('49000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000005', '46000000-0000-4000-8000-0000000000a0', 'present');

-- ---- Who may work out pay
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000003"}', true);
select throws_ok($$select public.open_pay_period('20000000-0000-4000-8000-00000000000a', '2000-07-01')$$,
  '42501', 'Not allowed', 'an Admin without the Teacher pay switch cannot open a month');
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000004"}', true);
select throws_ok($$select public.open_pay_period('20000000-0000-4000-8000-00000000000a', '2000-07-01')$$,
  '42501', 'Not allowed', 'a teacher cannot open a month');
reset role;
update public.app_settings set value = value || '{"teacherPay": false}' where key = 'features';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002"}', true);
select throws_ok($$select public.open_pay_period('20000000-0000-4000-8000-00000000000a', '2000-07-01')$$,
  '42501', 'Teacher pay is switched off', 'nothing works with the flag off');
reset role;
update public.app_settings set value = value || '{"teacherPay": true}' where key = 'features';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002"}', true);
select throws_ok($$select public.open_pay_period('20000000-0000-4000-8000-00000000000a', (current_date + 40))$$,
  '23514', 'Pick this month or an earlier one', 'a future month cannot be opened');

-- ---- Working out July 2000 in branch A
select set_config('t.period', public.open_pay_period('20000000-0000-4000-8000-00000000000a', '2000-07-15')::text, true);
select is((select month from public.pay_periods where id = current_setting('t.period')::uuid), '2000-07-01'::date,
  'the month is stored as its first day');
select results_eq(
  $$select lectures, minutes, unmarked, base_paise from public.pay_lines
    where period_id = current_setting('t.period')::uuid and teacher_id = '10000000-0000-4000-8000-000000000004'$$,
  $$values (1, 60, 0, 50000::bigint)$$,
  'per lecture: only the lecture taken counts (not cancelled, holiday, substituted or next month)');
select results_eq(
  $$select lectures, minutes, unmarked, base_paise from public.pay_lines
    where period_id = current_setting('t.period')::uuid and teacher_id = '10000000-0000-4000-8000-000000000025'$$,
  $$values (2, 150, 2, 150000::bigint)$$,
  'per hour: the substitute gets the lecture; 150 minutes at 600 an hour; both not marked');
select results_eq(
  $$select lectures, base_paise from public.pay_lines
    where period_id = current_setting('t.period')::uuid and teacher_id = '10000000-0000-4000-8000-000000000007'$$,
  $$values (0, 3000000::bigint)$$,
  'fixed monthly: the whole salary in the teacher''s first branch');
select set_config('t.subline', (select id from public.pay_lines where period_id = current_setting('t.period')::uuid
  and teacher_id = '10000000-0000-4000-8000-000000000025')::text, true);
select throws_ok($$select public.open_pay_period('20000000-0000-4000-8000-00000000000a', '2000-07-01')$$,
  '23505', 'This month is already worked out', 'a month opens once per branch');
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000001"}', true);
select set_config('t.period_b', public.open_pay_period('20000000-0000-4000-8000-00000000000b', '2000-07-01')::text, true);
select results_eq(
  $$select lectures, base_paise from public.pay_lines where period_id = current_setting('t.period_b')::uuid
    and teacher_id = '10000000-0000-4000-8000-000000000007'$$,
  $$values (1, 0::bigint)$$,
  'fixed monthly: another branch shows the lectures with no amount');

-- ---- Adjustments
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002"}', true);
select set_config('t.line', (select id from public.pay_lines where period_id = current_setting('t.period')::uuid
  and teacher_id = '10000000-0000-4000-8000-000000000004')::text, true);
select throws_ok($$select public.adjust_pay_line(current_setting('t.line')::uuid, -60000, 'Too much')$$,
  '23514', 'The deduction is more than the pay', 'a deduction cannot go below zero');
select throws_ok($$select public.adjust_pay_line(current_setting('t.line')::uuid, 10000, ' ')$$,
  '23514', 'Write why', 'an adjustment needs a reason');
select lives_ok($$select public.adjust_pay_line(current_setting('t.line')::uuid, 10000, 'Extra revision class')$$,
  'Admin A adds a bonus');
select lives_ok($$select public.refresh_pay_period(current_setting('t.period')::uuid)$$, 'recalculating works');
select results_eq(
  $$select adjustment_paise, total_paise from public.pay_period_lines(current_setting('t.period')::uuid)
    where line_id = current_setting('t.line')::uuid$$,
  $$values (10000::bigint, 60000::bigint)$$,
  'recalculating keeps the bonus; total 600');
select throws_ok($$select public.record_payout(current_setting('t.line')::uuid, 10000, 'cash')$$,
  '23514', 'Close the month before paying', 'no payout while the month is open');

-- ---- Close and pay
select lives_ok($$select public.close_pay_period(current_setting('t.period')::uuid)$$, 'Admin A closes the month');
select throws_ok($$select public.adjust_pay_line(current_setting('t.line')::uuid, 0, null)$$,
  '23514', 'The month is closed', 'a closed month cannot be adjusted');
select throws_ok($$select public.record_payout(current_setting('t.line')::uuid, 60001, 'cash')$$,
  '23514', 'This is more than the balance', 'a payout is at most the balance');
select throws_ok($$select public.record_payout(current_setting('t.line')::uuid, 10000, 'cheque', ' ')$$,
  '23514', 'Write the cheque number', 'a cheque needs its number');
select set_config('t.payout', public.record_payout(current_setting('t.line')::uuid, 40000, 'upi', 'UPI 123', null, 'July part')::text, true);
select results_eq(
  $$select paid_paise from public.pay_period_lines(current_setting('t.period')::uuid) where line_id = current_setting('t.line')::uuid$$,
  $$values (40000::bigint)$$, 'the payout counts as paid');
reset role;
select is((select count(*)::integer from public.notifications
  where user_id = '10000000-0000-4000-8000-000000000004' and kind = 'pay_recorded'), 1,
  'the teacher is told about the payout');

-- ---- What a teacher sees
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000004"}', true);
select results_eq($$select total_paise, paid_paise, status from public.my_pay()$$,
  $$values (60000::bigint, 40000::bigint, 'closed'::text)$$, 'the teacher sees their own pay');
select is((select count(*)::integer from public.pay_lines), 1, 'a teacher reads only their own lines');
select is((select count(*)::integer from public.pay_periods), 0, 'a teacher reads no periods');
select throws_ok($$select * from public.pay_line_lectures(current_setting('t.subline')::uuid)$$,
  '42501', 'Not allowed', 'a teacher cannot read another line');
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000025"}', true);
select results_eq($$select count(*)::integer, count(*) filter (where substitute)::integer
  from public.pay_line_lectures((select line_id from public.my_pay() where branch_id = '20000000-0000-4000-8000-00000000000a'))$$,
  $$values (2, 1)$$, 'Test Sub sees the two lectures counted, one as a substitute');
-- F09: a closed month keeps the lectures it paid for.
reset role;
alter table public.lectures disable trigger user;
update public.lectures set status = 'cancelled'
where id = (select k.lecture_id from public.pay_line_lectures_kept k
            where k.line_id = current_setting('t.subline')::uuid and not k.substitute);
alter table public.lectures enable trigger user;
set local role authenticated;
select results_eq($$select count(*)::integer
  from public.pay_line_lectures((select line_id from public.my_pay() where branch_id = '20000000-0000-4000-8000-00000000000a'))$$,
  $$values (2)$$, 'a lecture cancelled after closing still shows in the closed month');
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000003"}', true);
select is((select count(*)::integer from public.pay_periods), 0, 'an Admin without the switch reads no periods');

-- ---- Cancel a payout, reopen
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002"}', true);
select throws_ok($$select public.cancel_payout(current_setting('t.payout')::uuid, '')$$,
  '23514', 'Write why', 'cancelling needs a reason');
select lives_ok($$select public.cancel_payout(current_setting('t.payout')::uuid, 'Paid by mistake')$$,
  'Admin A cancels the payout');
select lives_ok($$select public.reopen_pay_period(current_setting('t.period')::uuid)$$, 'Admin A reopens the month');
select results_eq($$select status, total_paise, paid_paise from public.pay_period_list('20000000-0000-4000-8000-00000000000a')$$,
  $$values ('open'::text, 3210000::bigint, 0::bigint)$$, 'the month list shows the totals');

-- ---- Pay terms per branch, from a month (owner decision 2026-12-14)
select lives_ok($$select public.set_pay_terms('10000000-0000-4000-8000-000000000004',
  '20000000-0000-4000-8000-00000000000a', '2000-07-10', 'per_lecture', 70000)$$,
  'Admin A sets Test Teacher''s rate in branch A from July');
select lives_ok($$select public.refresh_pay_period(current_setting('t.period')::uuid)$$, 'and recalculates');
select results_eq(
  $$select rate_paise, base_paise from public.pay_lines
    where period_id = current_setting('t.period')::uuid and teacher_id = '10000000-0000-4000-8000-000000000004'$$,
  $$values (70000::bigint, 70000::bigint)$$, 'the month uses the branch''s terms');
select throws_ok($$select public.set_pay_terms('10000000-0000-4000-8000-000000000007',
  '20000000-0000-4000-8000-00000000000b', '2000-07-01', 'per_lecture', 70000)$$,
  '42501', null, 'an Admin sets terms only in their own branch');
select lives_ok($$select public.close_pay_period(current_setting('t.period')::uuid)$$, 'closing again');
select throws_ok($$select public.set_pay_terms('10000000-0000-4000-8000-000000000004',
  '20000000-0000-4000-8000-00000000000a', '2000-06-01', 'per_hour', 1)$$,
  '23514', null, 'terms cannot change for a closed month');
reset role;

select * from finish();
rollback;
