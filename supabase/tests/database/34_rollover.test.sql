-- Unit 35a: year rollover (copy setup) and promotion.
begin;
create extension if not exists pgtap with schema extensions;
select plan(32);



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
-- end fixtures

-- Batch A has a fee; Test Student has this year's plan (nothing paid).
-- The next year 2089-90 and a higher class exist.
insert into public.batch_fees (batch_id, installment_1_paise, installment_1_due_on,
                               installment_2_paise, installment_2_due_on)
values ('46000000-0000-4000-8000-00000000000a', 500000, '2088-07-10', 300000, '2088-11-10');
delete from public.academic_years where label = '2089-90';
insert into public.academic_years (id, label, starts_on, ends_on) values
  ('40000000-0000-4000-8000-000000000009', '2089-90', '2089-06-01', '2090-05-31');
insert into public.classes (id, branch_id, name, sort_order) values
  ('44000000-0000-4000-8000-0000000000a9', '20000000-0000-4000-8000-00000000000a', 'Class Z 11', 5);
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002"}', true);
select set_config('t.p', public.create_fee_plan('10000000-0000-4000-8000-000000000005')::text, true);

-- Copying the setup.
select throws_ok(
  $$select * from public.copy_year_setup('40000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000009')$$,
  '42501', null, 'Only the SuperAdmin copies a year'
);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000001"}', true);
select throws_ok(
  $$select * from public.copy_year_setup('40000000-0000-4000-8000-000000000009', '40000000-0000-4000-8000-000000000001')$$,
  '23514', null, 'From an earlier year into a later one'
);
select results_eq(
  $$select batches_copied, batches_skipped, fees_copied from public.copy_year_setup('40000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000009', '20000000-0000-4000-8000-00000000000a')$$,
  $$values (2, 0, 1)$$,
  'The batches of the year are copied with their fees'
);
select results_eq(
  $$select batches_copied, batches_skipped from public.copy_year_setup('40000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000009', '20000000-0000-4000-8000-00000000000a')$$,
  $$values (0, 2)$$,
  'Running it again copies nothing twice'
);
reset role;
select set_config('t.a', (select id::text from public.batches
  where academic_year_id = '40000000-0000-4000-8000-000000000009' and name = 'Batch A'), true);
select is(
  (select count(*) from public.batch_subjects where batch_id = current_setting('t.a')::uuid),
  (select count(*) from public.batch_subjects where batch_id = '46000000-0000-4000-8000-00000000000a'),
  'with their subjects'
);
select results_eq(
  format('select installment_1_paise, installment_1_due_on, installment_2_due_on from public.batch_fees where batch_id = %L', current_setting('t.a')),
  $$values (500000::bigint, '2089-07-10'::date, '2089-11-10'::date)$$,
  'and the fee due dates move on a year'
);
-- A batch of the higher class in the new year.
insert into public.batches (id, branch_id, academic_year_id, class_id, board_id, medium_id, shift, name)
values ('46000000-0000-4000-8000-0000000000f1', '20000000-0000-4000-8000-00000000000a',
        '40000000-0000-4000-8000-000000000009', '44000000-0000-4000-8000-0000000000a9',
        '41000000-0000-4000-8000-000000000001', '42000000-0000-4000-8000-000000000001', 'morning', 'Batch Z');
-- and one in another shift, first by name: the closer match still wins.
insert into public.batches (id, branch_id, academic_year_id, class_id, board_id, medium_id, shift, name)
values ('46000000-0000-4000-8000-0000000000f2', '20000000-0000-4000-8000-00000000000a',
        '40000000-0000-4000-8000-000000000009', '44000000-0000-4000-8000-0000000000a9',
        '41000000-0000-4000-8000-000000000001', '42000000-0000-4000-8000-000000000001', 'evening', 'Batch Y');
insert into public.batch_fees (batch_id, installment_1_paise, installment_1_due_on,
                               installment_2_paise, installment_2_due_on)
values ('46000000-0000-4000-8000-0000000000f1', 600000, '2089-07-10', 400000, '2089-11-10');
set local role authenticated;

-- Promotion: who may, and the suggestions.
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002"}', true);
select results_eq(
  $$select name, active, moved from public.promotion_batches('20000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000001') where name = 'Batch A'$$,
  $$values ('Batch A'::text, 2, 0)$$,
  'An Academics Admin sees the batches to promote'
);
select results_eq(
  $$select full_name, outstanding_paise, next_batch_id, same_batch_id::text = current_setting('t.a') from public.promotion_candidates('46000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000009')$$,
  $$values ('Aarav Test'::text, null::bigint, '46000000-0000-4000-8000-0000000000f1'::uuid, true),
           ('Test Student'::text, 800000::bigint, '46000000-0000-4000-8000-0000000000f1'::uuid, true)$$,
  'with the unpaid balance, the next class''s batch and the same class''s batch'
);
reset role;
update public.batches set is_active = false where id = '46000000-0000-4000-8000-0000000000f1';
set local role authenticated;
select is(
  (select distinct next_batch_id from public.promotion_candidates('46000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000009')),
  '46000000-0000-4000-8000-0000000000f2'::uuid,
  'With no batch of the same shift, another batch of the next class is suggested'
);
reset role;
update public.batches set is_active = true where id = '46000000-0000-4000-8000-0000000000f1';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000003"}', true);
select throws_ok(
  $$select * from public.promotion_candidates('46000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000009')$$,
  '42501', null, 'An Admin of another branch cannot'
);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000004"}', true);
select throws_ok(
  $$select public.promote_students('46000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000009', '[{"student_id":"10000000-0000-4000-8000-000000000005","action":"leave"}]')$$,
  '42501', null, 'nor a teacher'
);

-- Checks.
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002"}', true);
select throws_ok(
  $$select public.promote_students('46000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000009', '[{"student_id":"10000000-0000-4000-8000-000000000008","action":"leave"}]')$$,
  '23514', null, 'Only students of the batch'
);
select throws_ok(
  $$select public.promote_students('46000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000009', '[{"student_id":"10000000-0000-4000-8000-000000000005","action":"promote","batch_id":"46000000-0000-4000-8000-00000000000b"}]')$$,
  '23514', null, 'Only into a batch of the new year in the branch'
);
select throws_ok(
  $$select public.promote_students('46000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000001', '[{"student_id":"10000000-0000-4000-8000-000000000005","action":"leave"}]')$$,
  '23514', null, 'Only into a later year'
);
select throws_ok(
  $$select public.promote_students('46000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000009', '[{"student_id":"10000000-0000-4000-8000-000000000005","action":"leave"},{"student_id":"10000000-0000-4000-8000-000000000005","action":"leave"}]')$$,
  '23514', null, 'Each student once'
);

-- Test Student is promoted, Aarav leaves.
select is(
  public.promote_students('46000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000009',
    '[{"student_id":"10000000-0000-4000-8000-000000000005","action":"promote","batch_id":"46000000-0000-4000-8000-0000000000f1"},{"student_id":"10000000-0000-4000-8000-000000000031","action":"leave"}]'),
  '{"promoted":1,"repeated":0,"left":1,"scheduled":1,"fee_plans":1,"fee_plans_missing":0}'::jsonb,
  'Students are promoted or leave in one go'
);
reset role;
select results_eq(
  $$select status, ends_on is not null from public.enrolments
    where batch_id = '46000000-0000-4000-8000-00000000000a' order by student_id$$,
  $$values ('active'::text, false), ('left'::text, true)$$,
  'The student who left is out at once; the promoted one stays until the new batch starts (F11)'
);
select results_eq(
  $$select to_batch_id, starts_on, applied_at is null from public.scheduled_moves
    where student_id = '10000000-0000-4000-8000-000000000005'$$,
  $$values ('46000000-0000-4000-8000-0000000000f1'::uuid, '2089-06-01'::date, true)$$,
  'The move waits for the new batch''s start date'
);
-- The day comes (moved to today for the test).
update public.scheduled_moves set starts_on = public.today_ist()
where student_id = '10000000-0000-4000-8000-000000000005';
select is(public.apply_scheduled_moves(), 1, 'The daily job makes the move on that day');
select results_eq(
  $$select batch_id, status, starts_on from public.enrolments
    where student_id = '10000000-0000-4000-8000-000000000005' and status = 'active'$$,
  $$values ('46000000-0000-4000-8000-0000000000f1'::uuid, 'active'::text, public.today_ist())$$,
  'The promoted student is then in the new batch from that day'
);
select is(
  (select count(*) from public.enrolments
   where student_id = '10000000-0000-4000-8000-000000000031' and status = 'active'),
  0::bigint, 'The student who left has no batch'
);
select results_eq(
  $$select opening_due_paise, (select outstanding_paise from public.fee_plan_totals(fp.id))
    from public.fee_plans fp
    where fp.student_id = '10000000-0000-4000-8000-000000000005'
      and fp.academic_year_id = '40000000-0000-4000-8000-000000000009'$$,
  $$values (800000::bigint, 1800000::bigint)$$,
  'The new year''s fee plan carries last year''s unpaid balance'
);
select is(
  (select count(*) from public.fee_plans
   where student_id = '10000000-0000-4000-8000-000000000005'
     and academic_year_id = '40000000-0000-4000-8000-000000000001'),
  1::bigint, 'and last year''s plan stays'
);
select results_eq(
  format($f$select outstanding_paise, carried_paise from public.fee_plan_totals(%L)$f$, current_setting('t.p')),
  $$values (0::bigint, 800000::bigint)$$,
  'Last year''s plan no longer counts the carried debt (F05), and shows it as carried'
);
select results_eq(
  format($f$select a.amount_paise, np.carried_from_plan_id::text = %L
            from public.fee_adjustments a join public.fee_plans np on np.id = a.carried_to_plan_id
            where a.plan_id = %L and a.kind = 'carried_forward'$f$, current_setting('t.p'), current_setting('t.p')),
  $$values (800000::bigint, true)$$,
  'The carry is traceable both ways'
);
select is(
  (select count(*) from public.fee_installment_status(current_setting('t.p')::uuid) where status = 'overdue'),
  0::bigint, 'and the carried installments are not overdue there'
);
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002"}', true);
select results_eq(
  $$select active, moved from public.promotion_batches('20000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000001') where name = 'Batch A'$$,
  $$values (0, 2)$$,
  'The batch shows everyone has moved on'
);
select throws_ok(
  $$select public.promote_students('46000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000009', '[{"student_id":"10000000-0000-4000-8000-000000000005","action":"leave"}]')$$,
  '23514', null, 'A student cannot be moved twice'
);

-- Start dates per class, and per batch (owner decision 2026-12-14).
reset role;
select is(public.batch_starts_on('46000000-0000-4000-8000-0000000000f1'), '2089-06-01'::date,
  'A batch starts with its year by default');
insert into public.class_year_starts (class_id, academic_year_id, starts_on) select b.class_id, b.academic_year_id, '2089-07-01' from public.batches b where b.id = '46000000-0000-4000-8000-0000000000f1';
select is(public.batch_starts_on('46000000-0000-4000-8000-0000000000f1'), '2089-07-01'::date,
  'or on its class''s start date');
update public.batches set starts_on = '2089-08-01' where id = '46000000-0000-4000-8000-0000000000f1';
select is(public.batch_starts_on('46000000-0000-4000-8000-0000000000f1'), '2089-08-01'::date,
  'unless the batch has its own');
select throws_ok(
  $$update public.batches set starts_on = '2095-01-01' where id = '46000000-0000-4000-8000-0000000000f1'$$,
  '23514', null, 'A start date must be inside the year'
);

select * from finish();
rollback;
