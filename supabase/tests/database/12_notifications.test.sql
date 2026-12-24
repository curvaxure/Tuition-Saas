-- Unit 12a: inbox, outbox, push tokens, settings (notify, claim, finish).
begin;
create extension if not exists pgtap with schema extensions;
select plan(24);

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

-- Admin A has a contact email; the student has a parent email.
update public.profiles set contact_email = 'admin.a@example.test'
  where id = '10000000-0000-4000-8000-000000000002';
insert into public.students (id, branch_id, admission_no, parent_name, parent_email) values
  ('10000000-0000-4000-8000-000000000005', '20000000-0000-4000-8000-00000000000a', 'TSTA88900',
   'Test Parent', 'parent@example.test');
insert into auth.users (id, aud, role, email) values
  ('10000000-0000-4000-8000-000000000008', 'authenticated', 'authenticated', 'tsta88901@login.tuition.test')
  on conflict do nothing;
insert into public.profiles (id, role, username, full_name, is_active, must_change_password) values
  ('10000000-0000-4000-8000-000000000008', 'student', 'TSTA88901', 'Sibling Student', true, false);
insert into public.students (id, branch_id, admission_no, parent_name) values
  ('10000000-0000-4000-8000-000000000008', '20000000-0000-4000-8000-00000000000a', 'TSTA88901', 'Test Parent');
insert into public.consents (student_id, policy_version_id, method, given_by_name, relation)
  (select '10000000-0000-4000-8000-000000000008', v.id, 'app', 'Test Parent', 'mother'
   from public.policy_versions v where v.is_current);

select is(public.email_of('10000000-0000-4000-8000-000000000005'), 'parent@example.test',
  'A student''s email is the parent email');
select is(public.email_of('10000000-0000-4000-8000-000000000003'), null,
  'Admin B has no email');

-- notify(): inbox plus email (no device yet)
select isnt(public.notify('10000000-0000-4000-8000-000000000002', 'general', 'Hello', 'First'), null,
  'notify returns the notification id');
select is((select count(*)::int from public.notification_outbox o
           join public.notifications n on n.id = o.notification_id where n.body = 'First'),
  1, 'Only an email row without a device');
select is(public.notify('10000000-0000-4000-8000-000000000006', 'general', 'Hello', 'Inactive'), null,
  'Nobody is told who cannot sign in');

-- Admin A registers a device; then push rows too.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002"}', true);
select lives_ok($$select public.register_push_token('ExponentPushToken[aaa]', 'android', 'Pixel')$$,
  'A person registers their device');
select lives_ok($$select public.register_push_token('ExponentPushToken[aaa]', 'android', 'Pixel 9')$$,
  'Registering again just refreshes it');
select lives_ok(
  $$insert into public.notification_settings (user_id, mute_announcements)
    values ('10000000-0000-4000-8000-000000000002', true)$$,
  'A person mutes announcements');
select throws_ok(
  $$select public.notify('10000000-0000-4000-8000-000000000003', 'general', 'Spam', 'Spam')$$,
  '42501', null, 'Signed-in people cannot send notifications');
select throws_ok($$select count(*) from public.notification_outbox$$,
  '42501', null, 'The outbox is not readable by people');
reset role;

select is((select count(*)::int from public.push_tokens where user_id = '10000000-0000-4000-8000-000000000002'),
  1, 'One row per person and device');
  select public.notify('10000000-0000-4000-8000-000000000002', 'leave_decision', 'Leave', 'Second');
select results_eq(
  $$select o.channel from public.notification_outbox o
    join public.notifications n on n.id = o.notification_id where n.body = 'Second' order by 1$$,
  $$values ('email'::text), ('push'::text)$$,
  'Email and push once there is a device');
  select public.notify('10000000-0000-4000-8000-000000000002', 'announcement', 'News', 'Third');
select is((select count(*)::int from public.notification_outbox o
           join public.notifications n on n.id = o.notification_id where n.body = 'Third'),
  0, 'A muted announcement is not sent, only kept in the inbox');

-- Each person sees and marks read only their own.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002"}', true);
select is((select count(*)::int from public.notifications), 3, 'Admin A sees their three');
select lives_ok($$update public.notifications set read_at = now() where body = 'First'$$,
  'Marking one read');
select throws_ok($$update public.notifications set title = 'Changed'$$,
  '42501', null, 'Nothing else can change');
select lives_ok($$select public.mark_all_read()$$, 'Mark all read');
select is((select count(*)::int from public.notifications where read_at is null), 0,
  'All read');
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000003"}', true);
select is((select count(*)::int from public.notifications), 0, 'Admin B sees none of them');
reset role;

-- The dispatcher: claim, retry, give up, send.
select is((select count(*)::int from public.claim_outbox(50) c where c.email = 'admin.a@example.test' or c.tokens = array['ExponentPushToken[aaa]']),
  3, 'Claim returns the due rows with their email or tokens');
select is((select count(*)::int from public.claim_outbox(50)), 0, 'Claimed rows are not taken twice');
  select public.finish_outbox(o.id, false, 'Resend 500') from public.notification_outbox o
   join public.notifications n on n.id = o.notification_id where n.body = 'First';
select ok((select status = 'pending' and next_attempt_at between now() + interval '50 seconds' and now() + interval '70 seconds'
           from public.notification_outbox o join public.notifications n on n.id = o.notification_id where n.body = 'First'),
  'A failed try is retried a minute later');
  update public.notification_outbox set attempts = 5, status = 'sending'
   where notification_id = (select id from public.notifications where body = 'First');
  select public.finish_outbox(o.id, false, 'Resend 500') from public.notification_outbox o
   join public.notifications n on n.id = o.notification_id where n.body = 'First';
  select public.finish_outbox(o.id, true) from public.notification_outbox o
   join public.notifications n on n.id = o.notification_id where n.body = 'Second';
select results_eq(
  $$select n.body, o.status from public.notification_outbox o
    join public.notifications n on n.id = o.notification_id
     where n.body in ('First', 'Second') order by n.body, o.channel$$,
  $$values ('First'::text, 'failed'::text), ('Second', 'sent'), ('Second', 'sent')$$,
  'Failed after five tries; sent when done');

-- Siblings on one phone each register the same token.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000005"}', true);
  select public.register_push_token('ExponentPushToken[shared]', 'android', null);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000008"}', true);
  select public.register_push_token('ExponentPushToken[shared]', 'android', null);
  select public.remove_push_token('ExponentPushToken[shared]');
reset role;
select results_eq(
  $$select user_id::text from public.push_tokens where token = 'ExponentPushToken[shared]'$$,
  $$values ('10000000-0000-4000-8000-000000000005'::text)$$,
  'Signing one child out keeps the sibling''s alerts on that phone'
);

select * from finish();
rollback;
