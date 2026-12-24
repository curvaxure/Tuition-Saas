-- my_role(), my_branches(), has_perm() for each kind of user.
begin;
create extension if not exists pgtap with schema extensions;
select plan(16);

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

set local role authenticated;

-- SuperAdmin
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000001"}', true);
select is(public.my_role(), 'super_admin', 'SuperAdmin role');
select ok(
  public.my_branches() @> array['20000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-00000000000b']::uuid[],
  'SuperAdmin has every branch'
);
select ok(public.has_perm('fees') and public.has_perm('teacher_pay'), 'SuperAdmin has every switch');

-- Admin A (fees on)
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002"}', true);
select is(public.my_role(), 'admin', 'Admin role');
select is(public.my_branches(), array['20000000-0000-4000-8000-00000000000a']::uuid[], 'Admin A has only branch A');
select ok(public.has_perm('fees'), 'Admin A has the fees switch');
select ok(not public.has_perm('teacher_pay'), 'Admin A lacks the teacher pay switch');

-- Admin B (no switches)
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000003"}', true);
select ok(not public.has_perm('fees'), 'Admin B lacks the fees switch');

-- Teacher
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000004"}', true);
select is(public.my_role(), 'teacher', 'Teacher role');
select is(public.my_branches(), array['20000000-0000-4000-8000-00000000000a']::uuid[], 'Teacher has their branch');
select ok(not public.has_perm('fees'), 'Teachers have no switches');

-- Student
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000005"}', true);
select is(public.my_role(), 'student', 'Student role');
select is(public.my_branches(), '{}'::uuid[], 'Students have no staff branches');

-- Inactive admin: no role, no branches, no switches
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000006"}', true);
select is(public.my_role(), null, 'a deactivated user has no role');
select is(public.my_branches(), '{}'::uuid[], 'a deactivated user has no branches');
select ok(not public.has_perm('fees'), 'a deactivated admin loses their switches');

reset role;
select * from finish();
rollback;
