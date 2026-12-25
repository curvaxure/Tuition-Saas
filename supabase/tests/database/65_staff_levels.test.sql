-- Office staff permission levels and presets (SaaS unit M5a).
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

-- Before any levels are saved, Admin A's old Fees switch reads as Full on
-- both money permissions.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002"}', true);
select is(public.staff_level('fees_adjust'), 3::smallint, 'an old switch counts as Full until levels are saved');
select ok(not public.has_perm('students'), 'and nothing it did not cover');

-- Admin A cannot set anyone's levels, their own least of all.
select throws_ok(
  $$ select public.set_staff_levels('10000000-0000-4000-8000-000000000003', '{"fees_record": 3}') $$,
  '42501', null, 'office staff cannot set permissions'
);
reset role;

-- The Centre head gives Admin A the Front desk preset.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000001"}', true);
select throws_ok(
  $$ select public.set_staff_levels('10000000-0000-4000-8000-000000000001', '{}') $$,
  '42501', null, 'nobody changes their own permissions'
);
select throws_ok(
  $$ select public.set_staff_levels('10000000-0000-4000-8000-000000000004', '{}') $$,
  '23514', null, 'teachers have no permission levels'
);
select throws_ok(
  $$ select public.set_staff_levels('10000000-0000-4000-8000-000000000002', '{"payroll": 3}') $$,
  '23514', null, 'an unknown permission is refused'
);
select throws_ok(
  $$ select public.set_staff_levels('10000000-0000-4000-8000-000000000002', '{"fees_record": 4}') $$,
  '23514', null, 'levels stop at Full'
);
select lives_ok(
  $$ select public.set_staff_levels('10000000-0000-4000-8000-000000000002',
       '{"enquiries": 3, "students": 2, "teachers": 1, "attendance": 2, "timetable": 1,
         "content": 1, "leave": 3, "announcements": 3, "fees_record": 2, "fees_adjust": 1,
         "teacher_pay": 1, "reports": 0, "setup": 0}') $$,
  'the Centre head saves the Front desk preset'
);
select is(
  (public.staff_levels('10000000-0000-4000-8000-000000000002') ->> 'fees_adjust')::int, 1,
  'the grid reads the saved levels back'
);
reset role;

select set_eq(
  $$ select permission from public.admin_permissions where user_id = '10000000-0000-4000-8000-000000000002' $$,
  array['fees', 'accounts', 'academics', 'enquiries', 'announcements'],
  'the old switches follow the levels'
);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002"}', true);
select ok(public.has_perm('fees_record'), 'Front desk records payments');
select ok(not public.has_perm('fees_adjust'), 'but cannot refund, reverse or waive');
select ok(public.has_perm('fees_adjust:view'), 'and can see refunds');
select ok(public.has_perm('fees:view'), 'an old switch name with :view reads any covered permission');
select ok(not public.has_perm('timetable'), 'View on the timetable does not allow changes');
select throws_ok(
  $$ select public.require_fees_adjust('20000000-0000-4000-8000-00000000000a') $$,
  '42501', null, 'money corrections are refused without fees_adjust'
);
select is(public.staff_levels('10000000-0000-4000-8000-000000000003'), null,
  'office staff cannot read another person''s levels');
reset role;

-- The Centre head always has everything.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000001"}', true);
select ok(public.has_perm('fees_adjust:full'), 'the Centre head can never be weakened');
reset role;

select * from finish();
rollback;
