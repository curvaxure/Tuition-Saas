-- Allowed and denied access per role for the Unit 03 tables.
begin;
create extension if not exists pgtap with schema extensions;
select plan(36);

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

-- Signed out: no access to anything.
set local role anon;
select throws_ok($$ select * from public.branches $$, '42501', null, 'anon cannot read branches');
select throws_ok($$ select * from public.profiles $$, '42501', null, 'anon cannot read profiles');
select throws_ok($$ select * from public.academic_years $$, '42501', null, 'anon cannot read academic years');
select throws_ok($$ select * from public.app_settings $$, '42501', null, 'anon cannot read settings');
select throws_ok($$ select * from public.audit_log $$, '42501', null, 'anon cannot read the audit log');
reset role;

-- SuperAdmin
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000001"}', true);
select is(
  (select count(*) from public.branches where code in ('TSTA', 'TSTB')), 2::bigint,
  'SuperAdmin sees every branch'
);
select is(
  (select count(*) from public.profiles where id::text like '10000000-%'), 6::bigint,
  'SuperAdmin sees every profile, inactive ones too'
);
select lives_ok(
  $$ insert into public.branches (code, name) values ('TSTC', 'Test C') $$,
  'SuperAdmin can add a branch'
);
select lives_ok(
  $$ insert into public.admin_permissions (user_id, permission)
     values ('10000000-0000-4000-8000-000000000003', 'reports') $$,
  'SuperAdmin can turn on an admin switch'
);
select lives_ok(
  $$ insert into public.app_settings (key, value) values ('test.flag', 'true') $$,
  'SuperAdmin can change settings'
);
select isnt_empty($$ select 1 from public.audit_log $$, 'SuperAdmin can read the audit log');
reset role;

-- Admin A (branch A)
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002"}', true);
select results_eq(
  $$ select code from public.branches where code like 'TST_' $$,
  $$ values ('TSTA') $$,
  'Admin A sees only branch A'
);
select results_eq(
  $$ select username from public.profiles order by username $$,
  $$ values ('t-ada'), ('t-off'), ('t-tch') $$,
  'Admin A sees the staff of branch A only'
);
select is(
  (select count(*) from public.staff_branches
   where branch_id <> '20000000-0000-4000-8000-00000000000a'
     and user_id <> '10000000-0000-4000-8000-000000000002'),
  0::bigint,
  'Admin A sees no other branch''s staff links'
);
select results_eq(
  $$ select permission from public.admin_permissions $$,
  $$ values ('fees') $$,
  'Admin A sees only their own switches'
);
select throws_ok(
  $$ insert into public.branches (code, name) values ('TSTD', 'Test D') $$,
  '42501', null, 'Admin cannot add a branch'
);
select is_empty(
  $$ update public.branches set name = 'Renamed' where code = 'TSTA' returning id $$,
  'Admin cannot edit a branch'
);
select throws_ok(
  $$ insert into public.admin_permissions (user_id, permission)
     values ('10000000-0000-4000-8000-000000000002', 'teacher_pay') $$,
  '42501', null, 'Admin cannot give themselves a switch'
);
select is_empty(
  $$ delete from public.admin_permissions returning user_id $$,
  'Admin cannot remove switches'
);
select throws_ok(
  $$ update public.profiles set full_name = 'X' $$,
  '42501', null, 'Admin cannot edit profiles directly'
);
select throws_ok(
  $$ insert into public.academic_years (label, starts_on, ends_on) values ('2095-96', '2095-06-01', '2096-05-31') $$,
  '42501', null, 'Admin cannot add an academic year'
);
select is_empty($$ select 1 from public.audit_log $$, 'Admin cannot read the audit log');
select is_empty(
  $$ update public.app_settings set value = '"9.9.9"' where key = 'min_app_version' returning key $$,
  'Admin cannot change settings'
);
reset role;

-- Teacher (branch A)
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000004"}', true);
select results_eq(
  $$ select code from public.branches where code like 'TST_' $$,
  $$ values ('TSTA') $$,
  'Teacher sees only their branches'
);
select results_eq(
  $$ select username from public.profiles $$,
  $$ values ('t-tch') $$,
  'Teacher sees only their own profile'
);
select is_empty($$ select 1 from public.admin_permissions $$, 'Teacher sees no switches');
select isnt_empty($$ select 1 from public.academic_years $$, 'Teacher can read academic years');
reset role;

-- Student
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000005"}', true);
select is_empty($$ select 1 from public.branches where code like 'TST_' $$, 'Student sees no branches yet (Unit 10)');
select results_eq(
  $$ select username from public.profiles $$,
  $$ values ('TSTA26001') $$,
  'Student sees only their own profile'
);
select is_empty($$ select 1 from public.staff_branches $$, 'Student sees no staff links');
select isnt_empty($$ select 1 from public.academic_years $$, 'Student can read academic years');
select lives_ok($$ select * from public.app_settings $$, 'Student can read settings');
select throws_ok(
  $$ update public.profiles set must_change_password = false $$,
  '42501', null, 'Student cannot clear their own password-change flag'
);
reset role;

-- Deactivated admin: nothing at all
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000006"}', true);
select is_empty($$ select 1 from public.branches $$, 'deactivated admin sees no branches');
select is_empty($$ select 1 from public.profiles $$, 'deactivated admin cannot even read their own profile');
select is_empty($$ select 1 from public.academic_years $$, 'deactivated admin sees no academic years');
reset role;

select * from finish();
rollback;
