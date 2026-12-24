-- First-login gates: forced password change, then consent (students).
begin;
create extension if not exists pgtap with schema extensions;
select plan(34);

-- fixtures
insert into auth.users (id, aud, role, email) values
  ('10000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 't-sa@login.tuition.test'),
  ('10000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 't-ada@login.tuition.test'),
  ('10000000-0000-4000-8000-000000000005', 'authenticated', 'authenticated', 't-stu@login.tuition.test'),
  ('10000000-0000-4000-8000-000000000006', 'authenticated', 'authenticated', 't-off@login.tuition.test'),
  ('10000000-0000-4000-8000-000000000007', 'authenticated', 'authenticated', 't-new@login.tuition.test'),
  ('10000000-0000-4000-8000-000000000008', 'authenticated', 'authenticated', 't-nocon@login.tuition.test'),
  ('10000000-0000-4000-8000-000000000009', 'authenticated', 'authenticated', 't-tnew@login.tuition.test');
insert into public.branches (id, code, name) values
  ('20000000-0000-4000-8000-00000000000a', 'TSTA', 'Test A');
insert into public.profiles (id, role, username, full_name, is_active, must_change_password) values
  ('10000000-0000-4000-8000-000000000001', 'super_admin', 't-sa', 'Test SuperAdmin', true, false),
  ('10000000-0000-4000-8000-000000000002', 'admin', 't-ada', 'Test Admin A', true, false),
  ('10000000-0000-4000-8000-000000000005', 'student', 'TSTA26001', 'Test Student', true, false),
  ('10000000-0000-4000-8000-000000000006', 'student', 'TSTA26006', 'Test Inactive Student', false, false),
  ('10000000-0000-4000-8000-000000000007', 'student', 'TSTA26007', 'Test New Student', true, true),
  ('10000000-0000-4000-8000-000000000008', 'student', 'TSTA26008', 'Test No Consent', true, false),
  ('10000000-0000-4000-8000-000000000009', 'teacher', 't-tnew', 'Test New Teacher', true, true);
insert into public.staff_branches (user_id, branch_id) values
  ('10000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-00000000000a'),
  ('10000000-0000-4000-8000-000000000009', '20000000-0000-4000-8000-00000000000a');
insert into public.consents (student_id, policy_version_id, method, given_by_name, relation)
  (select '10000000-0000-4000-8000-000000000005', v.id, 'app', 'Test Parent', 'mother'
   from public.policy_versions v where v.is_current);
insert into public.policy_versions (id, version, title, sections, is_current) values
  ('30000000-0000-4000-8000-000000000001', 9001, 'Old test policy', '[{"heading": "h", "body": "b"}]', false);
insert into public.academic_years (label, starts_on, ends_on)
  values ('2089-90', '2089-06-01', '2090-05-31');
insert into public.app_settings (key, value) values ('test.flag', 'true');
-- end fixtures

-- Signed out: nothing.
set local role anon;
select throws_ok($$ select * from public.policy_versions $$, '42501', null, 'anon cannot read policies');
select throws_ok($$ select * from public.consents $$, '42501', null, 'anon cannot read consents');
select throws_ok(
  $$ select public.give_consent(gen_random_uuid(), 'Anon Parent', 'mother', null) $$,
  '42501', null, 'anon cannot give consent'
);
reset role;

-- New student: must change the password first.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000007"}', true);
select is(public.my_gate(), 'change_password', 'new student must change the password first');
select is(public.my_role(), null, 'gated student has no role for policies');
select is(public.my_account_role(), 'student', 'gated student still has an account role');
select is((select count(*) from public.profiles), 1::bigint, 'gated student reads own profile');
select is_empty($$ select 1 from public.academic_years $$, 'gated student reads no academic years');
select isnt_empty($$ select 1 from public.app_settings $$, 'gated student reads settings');
select isnt_empty($$ select 1 from public.policy_versions where is_current $$, 'gated student reads the current policy');
select throws_ok(
  $$ select public.give_consent((select id from public.policy_versions where is_current), 'Test Parent', 'mother', 'test') $$,
  '42501', null, 'consent is refused before the password is changed'
);
reset role;

-- New teacher: the password gate applies to staff too.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000009"}', true);
select is(public.my_gate(), 'change_password', 'new teacher must change the password');
select is_empty($$ select 1 from public.branches $$, 'gated teacher reads no branches');
select is(public.my_branches(), '{}'::uuid[], 'gated teacher has no branches');
reset role;

-- Changing the password in auth clears the password gate.
update auth.users set encrypted_password = 'changed' where id = '10000000-0000-4000-8000-000000000007';
update auth.users set email = 't-tnew2@login.tuition.test' where id = '10000000-0000-4000-8000-000000000009';
select is(
  (select must_change_password from public.profiles where id = '10000000-0000-4000-8000-000000000007'),
  false, 'a password change clears must_change_password'
);
select is(
  (select must_change_password from public.profiles where id = '10000000-0000-4000-8000-000000000009'),
  true, 'other changes to the login keep must_change_password'
);

-- Student who changed the password but has not consented yet.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000008"}', true);
select is(public.my_gate(), 'consent', 'student without consent is at the consent gate');
select is_empty($$ select 1 from public.academic_years $$, 'student without consent reads no academic years');
select is_empty(
  $$ select 1 from public.consents where student_id <> '10000000-0000-4000-8000-000000000008' $$,
  'a student cannot see other students'' consents'
);
select throws_ok(
  $$ select public.give_consent('30000000-0000-4000-8000-000000000001', 'Test Parent', 'mother', 'test') $$,
  '23514', null, 'consent to an old policy version is refused'
);
select throws_ok(
  $$ select public.give_consent((select id from public.policy_versions where is_current), 'Test Parent', 'uncle', 'test') $$,
  '23514', null, 'an unknown relation is refused'
);
select throws_ok(
  $$ select public.give_consent((select id from public.policy_versions where is_current), ' ', 'mother', 'test') $$,
  '23514', null, 'an empty parent name is refused'
);
select throws_ok(
  $$ insert into public.consents (student_id, policy_version_id, method, given_by_name, relation)
     select '10000000-0000-4000-8000-000000000008', id, 'app', 'Test Parent', 'mother'
     from public.policy_versions where is_current $$,
  '42501', null, 'a student cannot insert a consent row directly'
);
select lives_ok(
  $$ select public.give_consent((select id from public.policy_versions where is_current), ' Test Parent ', 'father', 'android 36') $$,
  'a student at the consent gate can give consent'
);
select results_eq(
  $$ select method, given_by_name, relation, recorded_by, given_at = now()
     from public.consents where student_id = '10000000-0000-4000-8000-000000000008' $$,
  $$ values ('app', 'Test Parent', 'father', '10000000-0000-4000-8000-000000000008'::uuid, true) $$,
  'the consent row is filled in by the server'
);
select is(public.my_gate(), 'ok', 'after consent the gate is open');
select is(public.my_role(), 'student', 'after consent the student has a role');
select isnt_empty($$ select 1 from public.academic_years $$, 'after consent the student reads academic years');
select throws_ok(
  $$ select public.give_consent((select id from public.policy_versions where is_current), 'Test Parent', 'mother', 'test') $$,
  '42501', null, 'consent cannot be given twice'
);
select throws_ok(
  $$ update public.consents set withdrawn_at = now() $$,
  '42501', null, 'a student cannot change a consent row'
);
reset role;

-- A new policy version asks for consent again.
update public.policy_versions set is_current = false where is_current;
insert into public.policy_versions (version, title, sections, is_current)
  values (9002, 'New test policy', '[{"heading": "h", "body": "b"}]', true);
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000008"}', true);
select is(public.my_gate(), 'consent', 'a new policy version asks for consent again');
reset role;

-- Deactivated accounts have no gate and no role.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000006"}', true);
select is(public.my_gate(), null, 'a deactivated account has no gate');
reset role;

-- Who reads consents: SuperAdmin yes, Admin not yet (Unit 10).
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000001"}', true);
select isnt_empty(
  $$ select 1 from public.consents where student_id = '10000000-0000-4000-8000-000000000005' $$,
  'SuperAdmin reads consents'
);
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002"}', true);
select is_empty($$ select 1 from public.consents $$, 'Admin reads no consents yet');
reset role;

select * from finish();
rollback;
