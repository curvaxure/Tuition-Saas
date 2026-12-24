-- Unit 08 setup functions: changes across branches or batches apply
-- everywhere or nowhere, and follow the same access rules as direct writes.
begin;
create extension if not exists pgtap with schema extensions;
select plan(26);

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
-- end Unit 08 fixtures

-- Signed out
set local role anon;
select throws_ok(
  $$ select public.apply_class(null, 'Anon', 1, true, array['20000000-0000-4000-8000-00000000000a'::uuid]) $$,
  '42501', null, 'anon cannot call setup functions'
);
reset role;

-- SuperAdmin
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000001"}', true);
select lives_ok(
  $$ select public.set_current_year('40000000-0000-4000-8000-000000000001') $$,
  'SuperAdmin can make a year current'
);
select results_eq(
  $$ select id from public.academic_years where is_current $$,
  $$ values ('40000000-0000-4000-8000-000000000001'::uuid) $$,
  'Exactly one year is current afterwards'
);
select is(
  public.apply_class(null, 'Class X', 10, true,
    array['20000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-00000000000b']::uuid[]),
  2, 'SuperAdmin adds a class to two branches at once'
);
select is(
  (select count(*) from public.classes where name = 'Class X'), 2::bigint,
  'Both branches have the new class'
);
select is(
  public.apply_class('class x', 'Class Ten', 10, true,
    array['20000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-00000000000b']::uuid[]),
  2, 'SuperAdmin renames a class in two branches at once'
);
select is(
  (select count(*) from public.classes where name = 'Class Ten'), 2::bigint,
  'The class is renamed in both branches, matched ignoring case'
);
reset role;

-- Admin A (branch A; Academics)
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002"}', true);
select is(
  public.apply_class(null, 'Class Y', 11, true, array['20000000-0000-4000-8000-00000000000a']::uuid[]),
  1, 'Admin adds a class in their branch'
);
select throws_ok(
  $$ select public.apply_class(null, 'Class Z', 12, true,
       array['20000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-00000000000b']::uuid[]) $$,
  '42501', null, 'Admin cannot add a class to another branch'
);
select is(
  (select count(*) from public.classes where name = 'Class Z'), 0::bigint,
  'Nothing was added to their own branch either (all or nothing)'
);
select throws_ok(
  $$ select public.apply_class(null, 'Class Z', 12, true, '{}'::uuid[]) $$,
  '23514', null, 'At least one branch must be picked'
);
select is(
  public.apply_subject(null, 'Physics', true, array['20000000-0000-4000-8000-00000000000a']::uuid[],
    '40000000-0000-4000-8000-000000000001',
    array['46000000-0000-4000-8000-00000000000a', '46000000-0000-4000-8000-0000000000a2']::uuid[]),
  1, 'Admin adds a subject and gives it to two batches'
);
select is(
  (select count(*) from public.batch_subjects bs join public.subjects s on s.id = bs.subject_id
   where s.name = 'Physics'), 2::bigint,
  'Both batches study the new subject'
);
select is(
  public.apply_subject('Physics', 'Physics', true, array['20000000-0000-4000-8000-00000000000a']::uuid[],
    '40000000-0000-4000-8000-000000000001',
    array['46000000-0000-4000-8000-00000000000a']::uuid[]),
  1, 'Admin changes which batches study the subject'
);
select results_eq(
  $$ select bs.batch_id from public.batch_subjects bs join public.subjects s on s.id = bs.subject_id
     where s.name = 'Physics' $$,
  $$ values ('46000000-0000-4000-8000-00000000000a'::uuid) $$,
  'The unticked batch no longer studies it'
);
select throws_ok(
  $$ select public.apply_subject('Physics', 'Physics', true, array['20000000-0000-4000-8000-00000000000a']::uuid[],
       '40000000-0000-4000-8000-000000000001',
       array['46000000-0000-4000-8000-00000000000b']::uuid[]) $$,
  '23514', 'A picked batch is not in these branches or this year', 'A subject cannot be given to another branch''s batch'
);
select is(
  public.save_holiday(null,
    array['46000000-0000-4000-8000-00000000000a', '46000000-0000-4000-8000-0000000000a2']::uuid[],
    '2088-11-01', '2088-11-15', 'Diwali break'),
  2, 'Admin sets one holiday for two batches at once'
);
select is(
  public.save_holiday(
    (select array_agg(id) from public.batch_holidays where reason = 'Diwali break'),
    array['46000000-0000-4000-8000-00000000000a']::uuid[],
    '2088-11-01', '2088-11-04', 'Diwali break'),
  1, 'Admin edits the holiday: shorter, and for one batch only'
);
select results_eq(
  $$ select batch_id, starts_on, ends_on from public.batch_holidays where reason = 'Diwali break' $$,
  $$ values ('46000000-0000-4000-8000-00000000000a'::uuid, '2088-11-01'::date, '2088-11-04'::date) $$,
  'The edited holiday replaced the old rows'
);
select throws_ok(
  $$ select public.save_holiday(null, array['46000000-0000-4000-8000-00000000000a']::uuid[],
       '2088-11-03', '2088-11-06', 'Overlap') $$,
  '23P01', null, 'A holiday cannot overlap another of the same batch'
);
select throws_ok(
  $$ select public.save_holiday(null,
       array['46000000-0000-4000-8000-0000000000a2', '46000000-0000-4000-8000-00000000000b']::uuid[],
       '2088-12-01', '2088-12-02', 'Mixed') $$,
  '42501', null, 'Admin cannot set a holiday for another branch''s batch'
);
select is(
  (select count(*) from public.batch_holidays where reason = 'Mixed'), 0::bigint,
  'Nothing was added for their own batch either (all or nothing)'
);
select throws_ok(
  $$ select public.save_holiday(null, '{}'::uuid[], '2088-12-01', '2088-12-02', 'None') $$,
  '23514', null, 'At least one batch must be picked'
);
select throws_ok(
  $$ select public.set_current_year('40000000-0000-4000-8000-000000000001') $$,
  '42501', null, 'Admin cannot change the current year'
);
reset role;

-- Admin B (branch B; no switches)
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000003"}', true);
select throws_ok(
  $$ select public.apply_class(null, 'Class B2', 1, true, array['20000000-0000-4000-8000-00000000000b']::uuid[]) $$,
  '42501', null, 'Admin without Academics cannot add a class'
);
reset role;

-- Teacher (branch A)
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000004"}', true);
select throws_ok(
  $$ select public.apply_subject(null, 'Teacher subject', true, array['20000000-0000-4000-8000-00000000000a']::uuid[]) $$,
  '42501', null, 'Teacher cannot add a subject'
);
reset role;

select * from finish();
rollback;
