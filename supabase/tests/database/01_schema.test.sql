-- Table rules: RLS everywhere, constraints and membership triggers.
begin;
create extension if not exists pgtap with schema extensions;
select plan(15);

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
-- end fixtures

select is_empty(
  $$ select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity $$,
  'every table in public has row level security enabled'
);

select throws_ok(
  $$ insert into public.branches (code, name) values ('PUN', 'Three letters') $$,
  '23514', null, 'branch code must be four upper-case letters'
);

select throws_ok(
  $$ insert into public.branches (code, name) values ('TSTA', 'Duplicate') $$,
  '23505', null, 'branch codes are unique'
);

select throws_ok(
  $$ insert into public.profiles (id, role, username, full_name)
     values ('10000000-0000-4000-8000-000000000001', 'guardian', 'x-parent', 'X') $$,
  '23514', null, 'role must be one of the five roles'
);

select throws_ok(
  $$ insert into public.profiles (id, role, username, full_name)
     values ('10000000-0000-4000-8000-000000000001', 'student', 'Has Space', 'X') $$,
  '23514', null, 'usernames have no spaces'
);

select throws_ok(
  $$ update public.profiles set username = 'ab'
     where id = '10000000-0000-4000-8000-000000000005' $$,
  '23514', null, 'usernames have at least 3 characters'
);

select lives_ok(
  $$ update public.profiles set username = 'Roll-101.B'
     where id = '10000000-0000-4000-8000-000000000004' $$,
  'a username is kept as typed (letters in any case, digits, . _ -)'
);

select throws_ok(
  $$ update public.profiles set username = 'tsta26001'
     where id = '10000000-0000-4000-8000-000000000003' $$,
  '23505', null, 'usernames are unique ignoring case (tsta26001 vs TSTA26001)'
);

select throws_ok(
  $$ insert into public.staff_branches (user_id, branch_id)
     values ('10000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-00000000000b') $$,
  '23514', 'An admin works in exactly one branch', 'an admin cannot get a second branch'
);

select lives_ok(
  $$ insert into public.staff_branches (user_id, branch_id)
     values ('10000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-00000000000b') $$,
  'a teacher can work in several branches'
);

select throws_ok(
  $$ insert into public.staff_branches (user_id, branch_id)
     values ('10000000-0000-4000-8000-000000000005', '20000000-0000-4000-8000-00000000000a') $$,
  '23514', 'Only admins and teachers can be linked to a branch', 'students are not staff'
);

select throws_ok(
  $$ insert into public.admin_permissions (user_id, permission)
     values ('10000000-0000-4000-8000-000000000004', 'fees') $$,
  '23514', 'Permission switches belong to admins only', 'teachers have no permission switches'
);

select throws_ok(
  $$ insert into public.admin_permissions (user_id, permission)
     values ('10000000-0000-4000-8000-000000000002', 'everything') $$,
  '23514', null, 'only the seven known switches exist'
);

update public.academic_years set is_current = false;
insert into public.academic_years (label, starts_on, ends_on, is_current)
  values ('2090-91', '2090-06-01', '2091-05-31', true);
select throws_ok(
  $$ insert into public.academic_years (label, starts_on, ends_on, is_current)
     values ('2091-92', '2091-06-01', '2092-05-31', true) $$,
  '23505', null, 'only one academic year can be current'
);

select throws_ok(
  $$ insert into public.academic_years (label, starts_on, ends_on)
     values ('2092-93', '2093-05-31', '2092-06-01') $$,
  '23514', null, 'a year must end after it starts'
);

select * from finish();
rollback;
