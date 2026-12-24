-- Allowed and denied access per role for the Unit 07 setup tables, and
-- the rules their triggers enforce.
begin;
create extension if not exists pgtap with schema extensions;
select plan(53);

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

-- Signed out
set local role anon;
select throws_ok($$ select * from public.boards $$, '42501', null, 'anon cannot read boards');
select throws_ok($$ select * from public.batches $$, '42501', null, 'anon cannot read batches');
select throws_ok($$ select * from public.batch_fees $$, '42501', null, 'anon cannot read batch fees');
reset role;

-- SuperAdmin
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000001"}', true);
select lives_ok($$ insert into public.boards (name) values ('Test Board 2') $$, 'SuperAdmin can add a board');
select lives_ok($$ insert into public.mediums (name) values ('Test Medium 2') $$, 'SuperAdmin can add a medium');
select throws_ok(
  $$ insert into public.boards (name) values (' test board ') $$,
  '23505', null, 'Board names are unique ignoring case and spaces'
);
select lives_ok(
  $$ insert into public.rooms (branch_id, name, capacity)
     values ('20000000-0000-4000-8000-00000000000b', 'Room B2', 20) $$,
  'SuperAdmin can add a room in any branch'
);
select lives_ok(
  $$ insert into public.branding (branch_id, receipt_footer)
     values ('20000000-0000-4000-8000-00000000000a', 'Test footer') $$,
  'SuperAdmin can set a branch''s branding'
);
select isnt_empty(
  $$ update public.batches set name = 'Old Batch A renamed'
     where id = '46000000-0000-4000-8000-0000000000a0' returning id $$,
  'SuperAdmin can still change a past year'
);
select is(
  (select count(*) from public.batches where id::text like '46000000-%'), 3::bigint,
  'SuperAdmin sees the batches of every branch'
);
select isnt_empty(
  $$ select 1 from public.audit_log
     where table_name = 'rooms' and branch_id = '20000000-0000-4000-8000-00000000000b' $$,
  'Adding a room writes the audit log with its branch'
);
reset role;

-- Admin A (branch A; Fees and Academics switches)
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002"}', true);
select isnt_empty($$ select 1 from public.boards $$, 'Admin reads boards');
select results_eq(
  $$ select name from public.rooms where id::text like '43000000-%' $$,
  $$ values ('Room A1') $$,
  'Admin A sees only branch A''s rooms'
);
select lives_ok(
  $$ insert into public.rooms (branch_id, name, capacity)
     values ('20000000-0000-4000-8000-00000000000a', 'Room A2', 25) $$,
  'Admin with Academics can add a room in their branch'
);
select throws_ok(
  $$ insert into public.rooms (branch_id, name, capacity)
     values ('20000000-0000-4000-8000-00000000000b', 'Room X', 25) $$,
  '42501', null, 'Admin cannot add a room in another branch'
);
select throws_ok(
  $$ insert into public.rooms (branch_id, name, capacity)
     values ('20000000-0000-4000-8000-00000000000a', 'Room A3', 0) $$,
  '23514', null, 'A room needs at least one seat'
);
select throws_ok(
  $$ update public.rooms set branch_id = '20000000-0000-4000-8000-00000000000b'
     where id = '43000000-0000-4000-8000-00000000000a' $$,
  '23514', 'The branch of a rooms row cannot change', 'A room cannot move to another branch'
);
select throws_ok(
  $$ insert into public.boards (name) values ('Admin Board') $$,
  '42501', null, 'Admin cannot add a board'
);
select lives_ok(
  $$ insert into public.classes (branch_id, name, sort_order)
     values ('20000000-0000-4000-8000-00000000000a', 'Class A2', 2) $$,
  'Admin with Academics can add a class'
);
select lives_ok(
  $$ insert into public.subjects (branch_id, name)
     values ('20000000-0000-4000-8000-00000000000a', 'Science A') $$,
  'Admin with Academics can add a subject'
);
select lives_ok(
  $$ insert into public.batches (branch_id, academic_year_id, class_id, board_id, medium_id, shift, name)
     values ('20000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000001',
             '44000000-0000-4000-8000-00000000000a', '41000000-0000-4000-8000-000000000001',
             '42000000-0000-4000-8000-000000000001', 'evening', 'Batch A Evening') $$,
  'Admin with Academics can add a batch'
);
select throws_ok(
  $$ insert into public.batches (branch_id, academic_year_id, class_id, board_id, medium_id, shift, name)
     values ('20000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000001',
             '44000000-0000-4000-8000-00000000000b', '41000000-0000-4000-8000-000000000001',
             '42000000-0000-4000-8000-000000000001', 'evening', 'Mixed') $$,
  '23514', 'The class belongs to another branch', 'A batch cannot use another branch''s class'
);
select throws_ok(
  $$ insert into public.batches (branch_id, academic_year_id, class_id, board_id, medium_id, shift, name)
     values ('20000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000001',
             '44000000-0000-4000-8000-00000000000a', '41000000-0000-4000-8000-000000000001',
             '42000000-0000-4000-8000-000000000001', 'night', 'Night') $$,
  '23514', null, 'Shift is morning or evening'
);
select throws_ok(
  $$ update public.batches set academic_year_id = '40000000-0000-4000-8000-000000000002'
     where id = '46000000-0000-4000-8000-00000000000a' $$,
  '23514', 'The academic year of a batch cannot change', 'A batch keeps its year'
);
select lives_ok(
  $$ insert into public.batch_holidays (batch_id, starts_on, ends_on, reason)
     values ('46000000-0000-4000-8000-00000000000a', '2088-11-01', '2088-11-15', 'Diwali break') $$,
  'Admin with Academics can add a holiday range to a batch'
);
select results_eq(
  $$ select branch_id, academic_year_id from public.batch_holidays
     where batch_id = '46000000-0000-4000-8000-00000000000a' $$,
  $$ values ('20000000-0000-4000-8000-00000000000a'::uuid, '40000000-0000-4000-8000-000000000001'::uuid) $$,
  'A holiday takes its branch and year from the batch'
);
select throws_ok(
  $$ insert into public.batch_holidays (batch_id, starts_on, ends_on, reason)
     values ('46000000-0000-4000-8000-00000000000a', '2089-05-20', '2089-06-10', 'Too long') $$,
  '23514', 'The holiday is outside the batch''s academic year', 'A holiday must end inside the batch''s year'
);
select throws_ok(
  $$ insert into public.batch_holidays (batch_id, starts_on, ends_on, reason)
     values ('46000000-0000-4000-8000-00000000000a', '2088-11-15', '2088-11-20', 'Overlap') $$,
  '23P01', null, 'Holidays of one batch cannot overlap'
);
select throws_ok(
  $$ insert into public.batch_holidays (batch_id, starts_on, ends_on, reason)
     values ('46000000-0000-4000-8000-00000000000a', '2088-12-10', '2088-12-01', 'Backwards') $$,
  '23514', null, 'A holiday cannot end before it starts'
);
select isnt_empty(
  $$ delete from public.batch_holidays
     where batch_id = '46000000-0000-4000-8000-00000000000a' returning id $$,
  'Admin with Academics can remove a holiday'
);
select lives_ok(
  $$ insert into public.batch_subjects (batch_id, subject_id)
     values ('46000000-0000-4000-8000-00000000000a', '45000000-0000-4000-8000-00000000000a') $$,
  'Admin with Academics can give a batch a subject'
);
select throws_ok(
  $$ insert into public.batch_subjects (batch_id, subject_id)
     values ('46000000-0000-4000-8000-00000000000a', '45000000-0000-4000-8000-00000000000b') $$,
  '23514', 'The subject belongs to another branch', 'A batch cannot use another branch''s subject'
);
select lives_ok(
  $$ insert into public.batch_fees (batch_id, installment_1_paise, installment_1_due_on,
                                    installment_2_paise, installment_2_due_on)
     values ('46000000-0000-4000-8000-00000000000a', 2500000, '2088-06-15', 2000000, '2088-11-15') $$,
  'Admin with Fees can set a batch''s fee'
);
select is(
  (select total_paise from public.batch_fees where batch_id = '46000000-0000-4000-8000-00000000000a'),
  4500000::bigint,
  'The year''s total is the sum of the two installments'
);
select throws_ok(
  $$ update public.batch_fees set installment_2_due_on = '2088-06-01'
     where batch_id = '46000000-0000-4000-8000-00000000000a' $$,
  '23514', null, 'The second installment is due after the first'
);
select throws_ok(
  $$ update public.batches set name = 'Changed'
     where id = '46000000-0000-4000-8000-0000000000a0' $$,
  '23514', 'Past academic years are read-only', 'Admin cannot change a batch of a past year'
);
select throws_ok(
  $$ insert into public.batch_holidays (batch_id, starts_on, ends_on, reason)
     values ('46000000-0000-4000-8000-0000000000a0', '2000-11-01', '2000-11-05', 'Diwali') $$,
  '23514', 'Past academic years are read-only', 'Admin cannot add a holiday in a past year'
);
select isnt_empty(
  $$ select 1 from public.branding where branch_id = '20000000-0000-4000-8000-00000000000a' $$,
  'Admin reads their branch''s branding'
);
select is_empty(
  $$ update public.branding set receipt_footer = 'Changed' returning branch_id $$,
  'Admin cannot change branding'
);
reset role;

-- Admin B (branch B; no switches)
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000003"}', true);
select results_eq(
  $$ select name from public.batches where id::text like '46000000-%' $$,
  $$ values ('Batch B') $$,
  'Admin B sees only branch B''s batches'
);
select throws_ok(
  $$ insert into public.rooms (branch_id, name, capacity)
     values ('20000000-0000-4000-8000-00000000000b', 'Room B3', 20) $$,
  '42501', null, 'Admin without Academics cannot add a room'
);
select is_empty(
  $$ update public.classes set name = 'Renamed' returning id $$,
  'Admin without Academics cannot rename a class'
);
select throws_ok(
  $$ insert into public.batch_fees (batch_id, installment_1_paise, installment_1_due_on,
                                    installment_2_paise, installment_2_due_on)
     values ('46000000-0000-4000-8000-00000000000b', 100, '2088-06-15', 100, '2088-11-15') $$,
  '42501', null, 'Admin without Fees cannot set a batch''s fee'
);
reset role;

-- Teacher (branch A)
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000004"}', true);
select results_eq(
  $$ select name from public.rooms where id::text like '43000000-%' $$,
  $$ values ('Room A1') $$,
  'Teacher reads their branch''s rooms'
);
select is_empty($$ select 1 from public.batches $$, 'Teacher sees no batches until assignments exist');
select is_empty($$ select 1 from public.batch_fees $$, 'Teacher sees no batch fees');
select throws_ok(
  $$ insert into public.subjects (branch_id, name)
     values ('20000000-0000-4000-8000-00000000000a', 'Teacher subject') $$,
  '42501', null, 'Teacher cannot add a subject'
);
reset role;

-- Student
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000005"}', true);
select isnt_empty($$ select 1 from public.mediums $$, 'Student reads mediums');
select is_empty($$ select 1 from public.rooms $$, 'Student sees no rooms');
select is_empty($$ select 1 from public.batch_fees $$, 'Student sees no batch fees');
select is_empty($$ select 1 from public.branding $$, 'Student sees no branding yet');
reset role;

-- Inactive Admin (branch A)
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000006"}', true);
select is_empty($$ select 1 from public.rooms $$, 'Inactive admin sees no rooms');
select is_empty($$ select 1 from public.boards $$, 'Inactive admin sees no boards');
reset role;

select * from finish();
rollback;
