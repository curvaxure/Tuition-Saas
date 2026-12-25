-- Gates fail closed: a gated account gets false or "not allowed", never null.
begin;
-- These helpers are not callable through the API (20261225170400); the
-- tests below call them directly to check their logic.
grant execute on function public.batch_starts_on(uuid), public.can_change_lecture(uuid, uuid),
  public.can_edit_content(uuid, uuid, uuid, uuid), public.can_mark_attendance(uuid, uuid),
  public.can_post_content(uuid, uuid, uuid), public.can_read_audit_row(text, uuid),
  public.can_see_library(uuid), public.can_upload_file(text, uuid), public.centre_policy(text),
  public.has_level(text, integer), public.my_platform_role(), public.plan_feature_enabled(text),
  public.require_fees_adjust(uuid), public.set_admin_permissions(uuid, text[]),
  public.staff_level(text, uuid) to authenticated;
create extension if not exists pgtap with schema extensions;
select plan(18);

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


-- The API check is installed.
select ok(exists (
  select 1 from pg_db_role_setting s join pg_roles r on r.oid = s.setrole
  where r.rolname = 'authenticator' and 'pgrst.db_pre_request=public.check_request' = any (s.setconfig)
), 'PostgREST runs check_request before each call');

-- A published announcement to delete later.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000001"}', true);
create temp table t_ann on commit drop as
  select public.save_announcement(null, null, null, null, 'everyone', 'Test gate post', 'Body', null, 'publish', null) as id;

-- Gated teacher (must change password).
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000009"}', true);
select set_config('request.method', 'POST', true);
select set_config('request.path', '/rpc/save_announcement', true);
select throws_ok($$ select public.check_request() $$, '42501', null, 'API: a gated account cannot call other functions');
select set_config('request.path', '/rest/v1/rpc/give_consent', true);
select lives_ok($$ select public.check_request() $$, 'API: give_consent is allowed');
select set_config('request.path', '/rpc/my_gate', true);
select lives_ok($$ select public.check_request() $$, 'API: my_gate is allowed');
select set_config('request.path', '/profiles', true);
select throws_ok($$ select public.check_request() $$, '42501', null, 'API: no writes to profiles');
select set_config('request.method', 'GET', true);
select lives_ok($$ select public.check_request() $$, 'API: reading its profile is allowed');
select set_config('request.path', '/students', true);
select throws_ok($$ select public.check_request() $$, '42501', null, 'API: no other tables');

select throws_ok($$ select public.save_announcement(null, null, null, null, 'everyone', 'x', 'y', null, 'publish', null) $$,
  '42501', null, 'a gated account cannot publish an announcement');
select throws_ok($$ select public.delete_announcement((select id from t_ann)) $$,
  '42501', null, 'a gated account cannot delete an announcement');
select is(public.can_act('accounts', '20000000-0000-4000-8000-00000000000a'), false, 'can_act is false, not null');
select is(public.can_upload_file('content', '20000000-0000-4000-8000-00000000000a'), false, 'can_upload_file is false, not null');
select throws_ok($$ select public.username_available('someone') $$, '42501', null, 'no username lookup');
select throws_ok($$ select public.find_teacher('t-tnew') $$, '42501', null, 'no teacher lookup');

-- Gated student (no consent) reading another student's attendance.
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000008"}', true);
select throws_ok($$ select * from public.student_attendance('10000000-0000-4000-8000-000000000005', current_date - 7, current_date) $$,
  '42501', null, 'a gated student cannot read another student''s attendance');

-- Accounts past the gate, and anon, pass the API check.
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000005"}', true);
select set_config('request.path', '/students', true);
select lives_ok($$ select public.check_request() $$, 'API: an account past its gate passes');
select is(public.can_act('accounts', '20000000-0000-4000-8000-00000000000a'), false, 'a student still cannot act');
reset role;
set local role anon;
select lives_ok($$ select public.check_request() $$, 'API: signed-out calls pass to their own checks');
reset role;
set local role service_role;
select lives_ok($$ select public.check_request() $$, 'API: service-role calls pass');
reset role;

select * from finish();
rollback;
