-- Support access, contact support, close centre and delete my account
-- (SaaS unit M5c-d).
begin;
create extension if not exists pgtap with schema extensions;
select plan(28);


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

insert into auth.users (id, aud, role, email) values
  ('9b000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'anil@platform.test'),
  ('9b000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'sales@platform.test');
insert into public.platform_staff (user_id, role, full_name) values
  ('9b000000-0000-4000-8000-000000000001', 'support', 'Anil Support'),
  ('9b000000-0000-4000-8000-000000000002', 'sales', 'Sam Sales');

select set_config('test.centre', (select id::text from public.centres order by created_at limit 1), true);

-- Support cannot open a centre that has not let them in.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"9b000000-0000-4000-8000-000000000001"}', true);
select throws_ok(
  $$ select public.support_start_visit(current_setting('test.centre')::uuid, 'Fee column wrong', 30) $$,
  '42501', null, 'support needs the Centre head''s permission first'
);
reset role;

-- Office staff cannot let support in; the Centre head can, for 1 to 24 hours.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002"}', true);
select throws_ok($$ select public.grant_support_access(2) $$, '42501', null,
  'office staff cannot let support in');
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000001"}', true);
select throws_ok($$ select public.grant_support_access(25) $$, '23514', null, 'at most 24 hours');
select isnt(public.grant_support_access(2, 'Import problem'), null, 'the Centre head lets support in for 2 hours');
select is(public.support_access() -> 'grant' ->> 'note', 'Import problem', 'the grant shows on their screen');
reset role;

-- Sales cannot open centres; support can, with a reason and a length.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"9b000000-0000-4000-8000-000000000002"}', true);
select throws_ok($$ select * from public.support_centres() $$, '42501', null, 'sales has no support access');
select set_config('request.jwt.claims', '{"sub":"9b000000-0000-4000-8000-000000000001"}', true);
select is((select count(*)::int from public.support_centres()), 1, 'support sees the centre that let them in');
select throws_ok(
  $$ select public.support_start_visit(current_setting('test.centre')::uuid, 'x', 30) $$,
  '23514', null, 'a reason is needed'
);
select throws_ok(
  $$ select public.support_start_visit(current_setting('test.centre')::uuid, 'Fee column wrong', 45) $$,
  '23514', null, 'sessions are 15, 30 or 60 minutes'
);
select isnt(set_config('test.visit', public.support_start_visit(current_setting('test.centre')::uuid, 'Fee column wrong', 30)::text, true), null,
  'support starts a 30-minute session');
select ok(
  (public.support_centre_overview(current_setting('test.visit')::uuid) -> 'office_staff')::int >= 2,
  'support sees the centre''s counts during the session'
);
reset role;

select is(
  (select count(*)::int from public.notifications
   where user_id = '10000000-0000-4000-8000-000000000001' and kind = 'support_visit'),
  1, 'the Centre head is told when support signs in'
);

-- The Centre head sees the visit and ends access; the session ends too.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000001"}', true);
select is(jsonb_array_length(public.support_access() -> 'visits'), 1, 'the visit is in the Centre head''s log');
select lives_ok($$ select public.end_support_access() $$, 'the Centre head ends support access');
select set_config('request.jwt.claims', '{"sub":"9b000000-0000-4000-8000-000000000001"}', true);
select throws_ok(
  $$ select public.support_centre_overview(current_setting('test.visit')::uuid) $$,
  '42501', null, 'support loses access at once'
);
reset role;

-- Contact support: office staff write, support answers, notes stay private.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002"}', true);
select isnt(public.open_support_ticket('Fees show zero', 'Three students show no due after import.', 'problem'),
  null, 'office staff contact support');
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000004"}', true);
select throws_ok($$ select public.open_support_ticket('Hi', 'Help', 'question') $$, '42501', null,
  'teachers do not contact the platform');
select set_config('request.jwt.claims', '{"sub":"9b000000-0000-4000-8000-000000000001"}', true);
select lives_ok(
  $$ select public.support_reply_ticket((select l.id from public.support_ticket_list() l limit 1), 'Send the sheet please.') $$,
  'support replies'
);
select lives_ok(
  $$ select public.support_reply_ticket((select l.id from public.support_ticket_list() l limit 1), 'Looks like column E.', true) $$,
  'support adds a private note'
);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002"}', true);
select is((select count(*)::int from public.support_ticket_messages), 2,
  'the centre sees its message and the reply, not the private note');
reset role;

-- Delete my account and close the centre. Test SuperAdmin is the only
-- Centre head here.
update public.profiles set is_active = false
where role = 'super_admin' and id <> '10000000-0000-4000-8000-000000000001';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000001"}', true);
select throws_ok($$ select public.delete_my_account() $$, '23514', null,
  'the only Centre head closes the centre instead');
select throws_ok($$ select public.close_centre('wrong-code') $$, '23514', null,
  'closing needs the centre code');
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000003"}', true);
select is(public.delete_my_account('Leaving'), 'delete', 'office staff may delete their own account');
reset role;
set local role service_role;
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
select lives_ok($$ select public.finish_account_deletion('10000000-0000-4000-8000-000000000003') $$,
  'the Edge Function finishes the deletion');
reset role;
select isnt((select deleted_at from public.profiles where id = '10000000-0000-4000-8000-000000000003'), null,
  'the account is hidden');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000001"}', true);
select isnt(public.close_centre((select code from public.centres where id = public.my_centre()), 'Moving away'),
  null, 'the Centre head closes the centre');
reset role;
set local role service_role;
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
select lives_ok($$ select public.finish_centre_close(current_setting('test.centre')::uuid) $$,
  'the Edge Function switches off the last login');
reset role;
select is((select count(*)::int from public.profiles where centre_id = current_setting('test.centre')::uuid and is_active),
  0, 'no login of the closed centre works');

select * from finish();
rollback;
