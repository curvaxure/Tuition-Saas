-- A Centre head who also teaches (SaaS unit M5e).
begin;
create extension if not exists pgtap with schema extensions;
select plan(7);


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

insert into public.subjects (id, branch_id, name) values
  ('45000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-00000000000a', 'Maths A'),
  ('45000000-0000-4000-8000-00000000000b', '20000000-0000-4000-8000-00000000000b', 'Maths B');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000004"}', true);
select throws_ok($$ select public.set_my_teaching(array['45000000-0000-4000-8000-00000000000a']::uuid[]) $$,
  '42501', null, 'only a Centre head sets their own teaching');
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000001"}', true);
select is((public.my_teaching() ->> 'teaching')::boolean, false, 'a Centre head does not teach at first');
select is((public.set_my_teaching(array['45000000-0000-4000-8000-00000000000a']::uuid[]) ->> 'teaching')::boolean,
  true, 'the Centre head picks a subject they teach');
reset role;
select ok(exists (select 1 from public.teachers where id = '10000000-0000-4000-8000-000000000001'),
  'they get a teacher record');
select is((select array_agg(branch_id) from public.staff_branches where user_id = '10000000-0000-4000-8000-000000000001'),
  array['20000000-0000-4000-8000-00000000000a']::uuid[], 'and the branch of that subject');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000001"}', true);
select ok(public.is_staff_of('20000000-0000-4000-8000-00000000000b'), 'they still reach every branch');
select is(jsonb_array_length(public.set_my_teaching('{}') -> 'subjects'), 0, 'an empty list stops teaching');
reset role;

select * from finish();
rollback;
