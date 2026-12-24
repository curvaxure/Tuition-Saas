-- M4 chat: who may message whom, direct chats, sending, read ticks,
-- unread counts, clear/delete/block/mute, groups and approvals, group
-- admins, reports, files, push rows, other centres.
begin;
create extension if not exists pgtap with schema extensions;
select plan(87);

-- A centre of its own (C) and another centre (X).
insert into public.centres (id, code, name) values
  ('c4000000-0000-4000-8000-00000000000c', 'chat-centre', 'Chat Centre'),
  ('c4000000-0000-4000-8000-0000000000ff', 'other-centre', 'Other Centre');

insert into auth.users (id, aud, role, email) values
  ('14000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'head@chat.test'),
  ('14000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'ada@chat.test'),
  ('14000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'adb@chat.test'),
  ('14000000-0000-4000-8000-000000000004', 'authenticated', 'authenticated', 'tch@chat.test'),
  ('14000000-0000-4000-8000-000000000005', 'authenticated', 'authenticated', 'tchb@chat.test'),
  ('14000000-0000-4000-8000-000000000006', 'authenticated', 'authenticated', 's1@chat.test'),
  ('14000000-0000-4000-8000-000000000007', 'authenticated', 'authenticated', 's2@chat.test'),
  ('14000000-0000-4000-8000-000000000008', 'authenticated', 'authenticated', 's3@chat.test'),
  ('14000000-0000-4000-8000-0000000000f1', 'authenticated', 'authenticated', 'head@other.test');

insert into public.branches (id, centre_id, code, name) values
  ('24000000-0000-4000-8000-00000000000a', 'c4000000-0000-4000-8000-00000000000c', 'CHTA', 'Chat A'),
  ('24000000-0000-4000-8000-00000000000b', 'c4000000-0000-4000-8000-00000000000c', 'CHTB', 'Chat B'),
  ('24000000-0000-4000-8000-0000000000ff', 'c4000000-0000-4000-8000-0000000000ff', 'OTHR', 'Other');

insert into public.profiles (id, centre_id, role, username, full_name, is_active, must_change_password) values
  ('14000000-0000-4000-8000-000000000001', 'c4000000-0000-4000-8000-00000000000c', 'super_admin', 'head', 'Anand Head', true, false),
  ('14000000-0000-4000-8000-000000000002', 'c4000000-0000-4000-8000-00000000000c', 'admin', 'ada', 'Priya AdminA', true, false),
  ('14000000-0000-4000-8000-000000000003', 'c4000000-0000-4000-8000-00000000000c', 'admin', 'adb', 'Rahul AdminB', true, false),
  ('14000000-0000-4000-8000-000000000004', 'c4000000-0000-4000-8000-00000000000c', 'teacher', 'tch', 'Mahesh Teacher', true, false),
  ('14000000-0000-4000-8000-000000000005', 'c4000000-0000-4000-8000-00000000000c', 'teacher', 'tchb', 'Imran TeacherB', true, false),
  ('14000000-0000-4000-8000-000000000006', 'c4000000-0000-4000-8000-00000000000c', 'student', 'stu1', 'Aarav StudentOne', true, false),
  ('14000000-0000-4000-8000-000000000007', 'c4000000-0000-4000-8000-00000000000c', 'student', 'stu2', 'Diya StudentTwo', true, false),
  ('14000000-0000-4000-8000-000000000008', 'c4000000-0000-4000-8000-00000000000c', 'student', 'stu3', 'Riya StudentThree', true, false),
  ('14000000-0000-4000-8000-0000000000f1', 'c4000000-0000-4000-8000-0000000000ff', 'super_admin', 'head', 'Other Head', true, false);

insert into public.staff_branches (user_id, branch_id) values
  ('14000000-0000-4000-8000-000000000002', '24000000-0000-4000-8000-00000000000a'),
  ('14000000-0000-4000-8000-000000000003', '24000000-0000-4000-8000-00000000000b'),
  ('14000000-0000-4000-8000-000000000004', '24000000-0000-4000-8000-00000000000a'),
  ('14000000-0000-4000-8000-000000000005', '24000000-0000-4000-8000-00000000000b');
insert into public.admin_permissions (user_id, permission) values
  ('14000000-0000-4000-8000-000000000002', 'announcements');

insert into public.consents (student_id, policy_version_id, method, given_by_name, relation)
  select s.id, v.id, 'app', 'Parent', 'mother'
  from public.policy_versions v,
       (values ('14000000-0000-4000-8000-000000000006'::uuid), ('14000000-0000-4000-8000-000000000007'),
               ('14000000-0000-4000-8000-000000000008')) s(id)
  where v.is_current;

insert into public.academic_years (id, centre_id, label, starts_on, ends_on, is_current) values
  ('34000000-0000-4000-8000-00000000000c', 'c4000000-0000-4000-8000-00000000000c', '2026-27', '2026-06-01', '2027-05-31', true);
insert into public.boards (id, centre_id, name) values ('44000000-0000-4000-8000-000000000001', 'c4000000-0000-4000-8000-00000000000c', 'Chat Board');
insert into public.mediums (id, centre_id, name) values ('44000000-0000-4000-8000-000000000002', 'c4000000-0000-4000-8000-00000000000c', 'Chat Medium');
insert into public.classes (id, branch_id, name) values
  ('44000000-0000-4000-8000-00000000000a', '24000000-0000-4000-8000-00000000000a', 'Class 9'),
  ('44000000-0000-4000-8000-00000000000b', '24000000-0000-4000-8000-00000000000b', 'Class 10');
insert into public.subjects (id, branch_id, name) values
  ('45000000-0000-4000-8000-00000000000a', '24000000-0000-4000-8000-00000000000a', 'Maths'),
  ('45000000-0000-4000-8000-00000000000b', '24000000-0000-4000-8000-00000000000b', 'Physics');
insert into public.batches (id, branch_id, academic_year_id, class_id, board_id, medium_id, shift, name) values
  ('46000000-0000-4000-8000-00000000000a', '24000000-0000-4000-8000-00000000000a', '34000000-0000-4000-8000-00000000000c',
   '44000000-0000-4000-8000-00000000000a', '44000000-0000-4000-8000-000000000001', '44000000-0000-4000-8000-000000000002', 'morning', '9A'),
  ('46000000-0000-4000-8000-00000000000b', '24000000-0000-4000-8000-00000000000b', '34000000-0000-4000-8000-00000000000c',
   '44000000-0000-4000-8000-00000000000b', '44000000-0000-4000-8000-000000000001', '44000000-0000-4000-8000-000000000002', 'evening', '10B');
insert into public.students (id, branch_id, admission_no, parent_name) values
  ('14000000-0000-4000-8000-000000000006', '24000000-0000-4000-8000-00000000000a', 'CHTA00001', 'P1'),
  ('14000000-0000-4000-8000-000000000007', '24000000-0000-4000-8000-00000000000a', 'CHTA00002', 'P2'),
  ('14000000-0000-4000-8000-000000000008', '24000000-0000-4000-8000-00000000000b', 'CHTB00001', 'P3');
insert into public.teachers (id) values
  ('14000000-0000-4000-8000-000000000004'), ('14000000-0000-4000-8000-000000000005');
alter table public.enrolments disable trigger user;
insert into public.enrolments (centre_id, student_id, batch_id, branch_id, academic_year_id, status, starts_on) values
  ('c4000000-0000-4000-8000-00000000000c', '14000000-0000-4000-8000-000000000006', '46000000-0000-4000-8000-00000000000a',
   '24000000-0000-4000-8000-00000000000a', '34000000-0000-4000-8000-00000000000c', 'active', '2026-06-01'),
  ('c4000000-0000-4000-8000-00000000000c', '14000000-0000-4000-8000-000000000007', '46000000-0000-4000-8000-00000000000a',
   '24000000-0000-4000-8000-00000000000a', '34000000-0000-4000-8000-00000000000c', 'active', '2026-06-01'),
  ('c4000000-0000-4000-8000-00000000000c', '14000000-0000-4000-8000-000000000008', '46000000-0000-4000-8000-00000000000b',
   '24000000-0000-4000-8000-00000000000b', '34000000-0000-4000-8000-00000000000c', 'active', '2026-06-01');
alter table public.enrolments enable trigger user;
alter table public.teacher_assignments disable trigger user;
insert into public.teacher_assignments (centre_id, teacher_id, batch_id, subject_id, branch_id, academic_year_id, starts_on) values
  ('c4000000-0000-4000-8000-00000000000c', '14000000-0000-4000-8000-000000000004', '46000000-0000-4000-8000-00000000000a',
   '45000000-0000-4000-8000-00000000000a', '24000000-0000-4000-8000-00000000000a', '34000000-0000-4000-8000-00000000000c', '2026-06-01'),
  ('c4000000-0000-4000-8000-00000000000c', '14000000-0000-4000-8000-000000000005', '46000000-0000-4000-8000-00000000000b',
   '45000000-0000-4000-8000-00000000000b', '24000000-0000-4000-8000-00000000000b', '34000000-0000-4000-8000-00000000000c', '2026-06-01');
alter table public.teacher_assignments enable trigger user;

-- Phones: Aarav (S1) and Priya (Admin A) have push.
insert into public.push_tokens (centre_id, user_id, token, platform) values
  ('c4000000-0000-4000-8000-00000000000c', '14000000-0000-4000-8000-000000000006', 'ExponentPushToken[s1]', 'android'),
  ('c4000000-0000-4000-8000-00000000000c', '14000000-0000-4000-8000-000000000002', 'ExponentPushToken[ada]', 'android');

-- Centre policies come from public.centre_policy (M5). A stand-in that
-- reads a setting, so this file tests the chat rules with or without M5.
create or replace function public.centre_policy(p_key text)
returns text language sql stable set search_path = ''
as $$ select nullif(current_setting('test.policies', true), '')::jsonb ->> p_key $$;
grant execute on function public.centre_policy(text) to public;

-- ---------------------------------------------------------------------
-- Who may message whom (backend view of the rule)
-- ---------------------------------------------------------------------
select ok(public.chat_can_message('14000000-0000-4000-8000-000000000001', '14000000-0000-4000-8000-000000000006'),
  'Centre head may message a student');
select ok(public.chat_can_message('14000000-0000-4000-8000-000000000002', '14000000-0000-4000-8000-000000000006'),
  'office staff may message a student of their branch');
select ok(not public.chat_can_message('14000000-0000-4000-8000-000000000003', '14000000-0000-4000-8000-000000000006'),
  'office staff may not message a student of another branch');
select ok(public.chat_can_message('14000000-0000-4000-8000-000000000003', '14000000-0000-4000-8000-000000000004'),
  'office staff may message any teacher');
select ok(public.chat_can_message('14000000-0000-4000-8000-000000000004', '14000000-0000-4000-8000-000000000006'),
  'a teacher may message a student they teach');
select ok(not public.chat_can_message('14000000-0000-4000-8000-000000000004', '14000000-0000-4000-8000-000000000008'),
  'a teacher may not message a student they do not teach');
select ok(public.chat_can_message('14000000-0000-4000-8000-000000000006', '14000000-0000-4000-8000-000000000004'),
  'a student may message their teacher');
select ok(not public.chat_can_message('14000000-0000-4000-8000-000000000006', '14000000-0000-4000-8000-000000000005'),
  'a student may not message a teacher who does not teach them');
select ok(not public.chat_can_message('14000000-0000-4000-8000-000000000006', '14000000-0000-4000-8000-000000000001'),
  'a student may not start a chat with the Centre head');
select ok(public.chat_pair_ok('14000000-0000-4000-8000-000000000006', '14000000-0000-4000-8000-000000000001'),
  'but may answer one the Centre head started');
select ok(public.chat_can_message('14000000-0000-4000-8000-000000000006', '14000000-0000-4000-8000-000000000002'),
  'a student may message office staff of their branch');
select ok(not public.chat_can_message('14000000-0000-4000-8000-000000000006', '14000000-0000-4000-8000-000000000007'),
  'students may not message students by default');
select set_config('test.policies', '{"students_message_students": "on"}', true);
select ok(public.chat_can_message('14000000-0000-4000-8000-000000000006', '14000000-0000-4000-8000-000000000007'),
  'with the policy on, a student may message a student of their branch');
select ok(not public.chat_can_message('14000000-0000-4000-8000-000000000006', '14000000-0000-4000-8000-000000000008'),
  'but not one of another branch');
select set_config('test.policies', '', true);
select ok(not public.chat_can_message('14000000-0000-4000-8000-000000000001', '14000000-0000-4000-8000-0000000000f1'),
  'nobody may message another centre');

-- ---------------------------------------------------------------------
-- Direct chats
-- ---------------------------------------------------------------------
set local role authenticated;

-- Aarav (student)
select set_config('request.jwt.claims', '{"sub":"14000000-0000-4000-8000-000000000006","role":"authenticated"}', true);
select throws_ok($$ select public.chat_open_direct('14000000-0000-4000-8000-000000000001') $$,
  '42501', null, 'a student cannot open a chat with the Centre head');
select is((select allowed from public.chat_people() where user_id = '14000000-0000-4000-8000-000000000001'), false,
  'the Centre head is a locked row in a student''s people list');
select is((select allowed from public.chat_people() where user_id = '14000000-0000-4000-8000-000000000004'), true,
  'their teacher can be picked');
select is((select count(*)::int from public.chat_people() where user_id = '14000000-0000-4000-8000-000000000003'), 0,
  'office staff of another branch are not listed');

-- Anand (Centre head) writes to Aarav.
select set_config('request.jwt.claims', '{"sub":"14000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
create temp table t_ids (k text primary key, v uuid) on commit drop;
grant all on t_ids to authenticated;
insert into t_ids values ('d1', public.chat_open_direct('14000000-0000-4000-8000-000000000006'));
select is(public.chat_open_direct('14000000-0000-4000-8000-000000000006'), (select v from t_ids where k = 'd1'),
  'a pair has one direct chat');
select is((select count(*)::int from public.chat_list()), 0, 'an empty direct chat is not listed');
insert into t_ids values ('m1', public.chat_send((select v from t_ids where k = 'd1'), 'text', 'Hi Aarav, class moves to 4 PM.',
  null, null, '99000000-0000-4000-8000-000000000001'));
select is(public.chat_send((select v from t_ids where k = 'd1'), 'text', 'Hi Aarav, class moves to 4 PM.',
  null, null, '99000000-0000-4000-8000-000000000001'), (select v from t_ids where k = 'm1'),
  'a retried send returns the same message');
select throws_ok($$ select public.chat_send((select v from t_ids where k = 'd1'), 'text', '   ') $$,
  '23514', null, 'an empty message is refused');
select is((select read_by_all from public.chat_messages_page((select v from t_ids where k = 'd1'))), false,
  'not read yet: grey ticks');

-- Aarav sees it unread, reads it, answers.
select set_config('request.jwt.claims', '{"sub":"14000000-0000-4000-8000-000000000006","role":"authenticated"}', true);
select is((select unread from public.chat_list() where id = (select v from t_ids where k = 'd1')), 1,
  'the student has 1 unread message');
select is(public.chat_unread_total(), 1, 'the tab badge counts the chat');
select is((select title from public.chat_list() where id = (select v from t_ids where k = 'd1')), 'Anand Head',
  'a direct chat is titled with the other person');
select lives_ok($$ select public.chat_mark_read((select v from t_ids where k = 'd1')) $$, 'mark read');
select is((select unread from public.chat_list() where id = (select v from t_ids where k = 'd1')), 0, 'nothing unread after reading');
select lives_ok($$ select public.chat_send((select v from t_ids where k = 'd1'), 'text', 'Okay, thank you.') $$,
  'the student can answer the Centre head');

select set_config('request.jwt.claims', '{"sub":"14000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select is((select read_by_all from public.chat_messages_page((select v from t_ids where k = 'd1'))
           where id = (select v from t_ids where k = 'm1')), true, 'read by the student: blue ticks');

-- Someone outside the chat.
select set_config('request.jwt.claims', '{"sub":"14000000-0000-4000-8000-000000000007","role":"authenticated"}', true);
select throws_ok($$ select * from public.chat_messages_page((select v from t_ids where k = 'd1')) $$,
  '42501', null, 'a non-member cannot read the chat');
select is((select count(*)::int from public.chat_messages), 0, 'nor see its rows through the API');

reset role;
select is((select count(*)::int from public.chat_push_outbox o join public.chat_messages z on z.id = o.message_id
           where z.conversation_id = (select v from t_ids where k = 'd1')), 1,
  'one push queued: to the student, not to the head who has no phone');
set local role authenticated;

-- Block, unblock.
select set_config('request.jwt.claims', '{"sub":"14000000-0000-4000-8000-000000000006","role":"authenticated"}', true);
select lives_ok($$ select public.chat_set_block((select v from t_ids where k = 'd1'), true) $$, 'the student blocks');
select set_config('request.jwt.claims', '{"sub":"14000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select throws_ok($$ select public.chat_send((select v from t_ids where k = 'd1'), 'text', 'Hello?') $$,
  '42501', null, 'nobody can send in a blocked chat');
select is((select can_send from public.chat_conversation((select v from t_ids where k = 'd1'))), false,
  'the chat shows it cannot send');
select set_config('request.jwt.claims', '{"sub":"14000000-0000-4000-8000-000000000006","role":"authenticated"}', true);
select lives_ok($$ select public.chat_set_block((select v from t_ids where k = 'd1'), false) $$, 'unblock');

-- Clear, delete, reappear; mute.
select lives_ok($$ select public.chat_clear((select v from t_ids where k = 'd1')) $$, 'clear chat');
select is((select count(*)::int from public.chat_messages_page((select v from t_ids where k = 'd1'))), 0,
  'cleared messages are gone for the student');
select lives_ok($$ select public.chat_hide((select v from t_ids where k = 'd1')) $$, 'delete chat');
select is((select count(*)::int from public.chat_list() where id = (select v from t_ids where k = 'd1')), 0,
  'a deleted chat leaves the list');
select lives_ok($$ select public.chat_set_flags((select v from t_ids where k = 'd1'), null, null, true) $$, 'mute');
select set_config('request.jwt.claims', '{"sub":"14000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select lives_ok($$ select public.chat_send((select v from t_ids where k = 'd1'), 'text', 'One more thing.') $$, 'head writes again');
select set_config('request.jwt.claims', '{"sub":"14000000-0000-4000-8000-000000000006","role":"authenticated"}', true);
select is((select unread from public.chat_list() where id = (select v from t_ids where k = 'd1')), 1,
  'a new message brings the chat back, with 1 unread');
reset role;
select is((select count(*)::int from public.chat_push_outbox o join public.chat_messages z on z.id = o.message_id
           where z.conversation_id = (select v from t_ids where k = 'd1')), 1, 'no push for a muted chat');
set local role authenticated;

-- ---------------------------------------------------------------------
-- Groups
-- ---------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"14000000-0000-4000-8000-000000000006","role":"authenticated"}', true);
select throws_ok($$ select * from public.chat_create_group('Study gang', array['14000000-0000-4000-8000-000000000004'::uuid]) $$,
  '42501', null, 'students cannot create groups by default');

select set_config('request.jwt.claims', '{"sub":"14000000-0000-4000-8000-000000000004","role":"authenticated"}', true);
select is((select row(can_create_group, group_needs_approval, can_approve)::text from public.chat_my_abilities()),
  '(t,t,f)', 'a teacher may create groups that need approval, and approves none');
select throws_ok($$ select * from public.chat_create_group('Mixed', array['14000000-0000-4000-8000-000000000008'::uuid]) $$,
  '42501', null, 'a teacher cannot add a student they do not teach');
insert into t_ids select 'g1', id from public.chat_create_group('Physics revision · 9A',
  array['14000000-0000-4000-8000-000000000006'::uuid, '14000000-0000-4000-8000-000000000007']);
select is((select status from public.chat_conversation((select v from t_ids where k = 'g1'))), 'pending',
  'a teacher''s group waits for approval');
select throws_ok($$ select public.chat_send((select v from t_ids where k = 'g1'), 'text', 'Hi all') $$,
  '42501', null, 'nobody can send before approval');
select is((select status from public.chat_group_requests() where id = (select v from t_ids where k = 'g1')), 'pending',
  'the teacher sees their request waiting');

select set_config('request.jwt.claims', '{"sub":"14000000-0000-4000-8000-000000000006","role":"authenticated"}', true);
select is((select count(*)::int from public.chat_list() where id = (select v from t_ids where k = 'g1')), 0,
  'members do not see a pending group');

select set_config('request.jwt.claims', '{"sub":"14000000-0000-4000-8000-000000000003","role":"authenticated"}', true);
select throws_ok($$ select public.chat_decide_group((select v from t_ids where k = 'g1'), true) $$,
  '42501', null, 'office staff of another branch cannot approve');

select set_config('request.jwt.claims', '{"sub":"14000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
select is((select can_approve from public.chat_my_abilities()), true,
  'office staff with Announcements approve groups');
select is((select can_decide from public.chat_group_requests() where id = (select v from t_ids where k = 'g1')), true,
  'office staff of the branch with Announcements can decide');
select lives_ok($$ select public.chat_decide_group((select v from t_ids where k = 'g1'), true) $$, 'approve');

select set_config('request.jwt.claims', '{"sub":"14000000-0000-4000-8000-000000000006","role":"authenticated"}', true);
select is((select title from public.chat_list() where id = (select v from t_ids where k = 'g1')), 'Physics revision · 9A',
  'the approved group is on the members'' lists');
select is((select array_agg(event order by created_at)
           from public.chat_messages_page((select v from t_ids where k = 'g1'))), array['created', 'approved'],
  'it opens with the created and approved lines');

reset role;
select is((select count(*)::int from public.notifications
           where user_id = '14000000-0000-4000-8000-000000000004' and kind = 'chat_group_decision'), 1,
  'the teacher is told');
select set_config('test.policies', '{"teacher_chat_groups": "off"}', true);
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"14000000-0000-4000-8000-000000000004","role":"authenticated"}', true);
select throws_ok($$ select * from public.chat_create_group('Off', array['14000000-0000-4000-8000-000000000006'::uuid]) $$,
  '42501', null, 'with the policy off, teachers cannot create groups');
reset role;
select set_config('test.policies', '{"teacher_chat_groups": "allowed"}', true);
set local role authenticated;
select is((select status from public.chat_create_group('Open', array['14000000-0000-4000-8000-000000000006'::uuid])), 'active',
  'with the policy on Allowed, a teacher''s group opens at once');

-- Group admin: add, remove, rename; members cannot.
select lives_ok($$ select public.chat_add_members((select v from t_ids where k = 'g1'),
  array['14000000-0000-4000-8000-000000000003'::uuid]) $$, 'the group admin adds office staff');
select lives_ok($$ select public.chat_remove_member((select v from t_ids where k = 'g1'),
  '14000000-0000-4000-8000-000000000007') $$, 'and removes a student');
select lives_ok($$ select public.chat_rename_group((select v from t_ids where k = 'g1'), 'Physics doubts · 9A') $$, 'and renames it');
select set_config('request.jwt.claims', '{"sub":"14000000-0000-4000-8000-000000000007","role":"authenticated"}', true);
select throws_ok($$ select public.chat_send((select v from t_ids where k = 'g1'), 'text', 'Still here?') $$,
  '42501', null, 'a removed member cannot send');
select set_config('request.jwt.claims', '{"sub":"14000000-0000-4000-8000-000000000006","role":"authenticated"}', true);
select throws_ok($$ select public.chat_rename_group((select v from t_ids where k = 'g1'), 'Mine now') $$,
  '42501', null, 'a member who is not admin cannot rename');
select set_config('request.jwt.claims', '{"sub":"14000000-0000-4000-8000-000000000004","role":"authenticated"}', true);
select lives_ok($$ select public.chat_leave((select v from t_ids where k = 'g1')) $$, 'the only admin leaves');
select ok((select count(*) from public.chat_messages_page((select v from t_ids where k = 'g1'))) > 0,
  'a member who left can still read the history');
reset role;
select is((select count(*)::int from public.chat_members m
           where m.conversation_id = (select v from t_ids where k = 'g1') and m.left_at is null and m.is_admin), 1,
  'the longest-standing member becomes admin');
set local role authenticated;

-- ---------------------------------------------------------------------
-- Report, files, other centre, push claim
-- ---------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"14000000-0000-4000-8000-000000000006","role":"authenticated"}', true);
select lives_ok($$ select public.chat_report((select v from t_ids where k = 'd1')) $$, 'the student reports a chat');
reset role;
select is((select count(*)::int from public.notifications where kind = 'chat_report'
           and user_id in ('14000000-0000-4000-8000-000000000001', '14000000-0000-4000-8000-000000000002')), 2,
  'the Centre head and the branch''s office staff are told');
select is((select count(*)::int from public.notifications where kind = 'chat_report'
           and user_id = '14000000-0000-4000-8000-000000000003'), 0, 'office staff of another branch are not');
select is((select data->>'screen' from public.notifications where kind = 'chat_report'
           and user_id = '14000000-0000-4000-8000-000000000001' limit 1),
  '/staff/chat-reports/' || (select id::text from public.chat_reports limit 1), 'the notification opens the report');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"14000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
select ok((select jsonb_array_length(messages) from public.chat_report_list('open')) between 1 and 5,
  'branch office staff see the report with the last messages');
select set_config('request.jwt.claims', '{"sub":"14000000-0000-4000-8000-000000000003","role":"authenticated"}', true);
select is((select count(*)::int from public.chat_report_list(null)) + (select count(*)::int from public.chat_reports), 0,
  'office staff of another branch cannot see it');
select throws_ok($$ select public.chat_set_report_status((select id from public.chat_report_list(null) limit 1), true) $$,
  '42501', null, 'nor close it');
select set_config('request.jwt.claims', '{"sub":"14000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select lives_ok($$ select public.chat_set_report_status((select id from public.chat_report_list('open') limit 1), true) $$,
  'the Centre head closes the report');
select is((select count(*)::int from public.chat_report_list('open')) * 10
          + (select count(*)::int from public.chat_report_list('closed') where closed_by_name = 'Anand Head'), 1,
  'it moves to closed, with who closed it');
select set_config('request.jwt.claims', '{"sub":"14000000-0000-4000-8000-000000000006","role":"authenticated"}', true);
select is((select count(*)::int from public.chat_report_list(null)), 0, 'a student cannot list reports');

select set_config('request.jwt.claims', '{"sub":"14000000-0000-4000-8000-000000000006","role":"authenticated"}', true);
insert into t_ids select 'f1', id from public.begin_upload('chat', null, 'image/png', 1200, 'working.png');
reset role;
update public.files set status = 'ready' where id = (select v from t_ids where k = 'f1');
set local role authenticated;
select lives_ok($$ select public.chat_send((select v from t_ids where k = 'd1'), 'image', 'My working for Q4',
  (select v from t_ids where k = 'f1')) $$, 'a photo is sent');
select throws_ok($$ select public.chat_send((select v from t_ids where k = 'g1'), 'image', null,
  (select v from t_ids where k = 'f1')) $$, '23514', null, 'a file goes in one message only');
select set_config('request.jwt.claims', '{"sub":"14000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select is((select count(*)::int from public.files where id = (select v from t_ids where k = 'f1')), 1,
  'the other member can see the photo');
select set_config('request.jwt.claims', '{"sub":"14000000-0000-4000-8000-000000000007","role":"authenticated"}', true);
select is((select count(*)::int from public.files where id = (select v from t_ids where k = 'f1')), 0,
  'someone outside the chat cannot');

select set_config('request.jwt.claims', '{"sub":"14000000-0000-4000-8000-0000000000f1","role":"authenticated"}', true);
select is((select count(*)::int from public.chat_list()) + (select count(*)::int from public.chat_conversations), 0,
  'another centre sees no chats');

reset role;
set local role service_role;
select is((select title from public.claim_chat_push(50) where user_id = '14000000-0000-4000-8000-000000000006' limit 1),
  null, 'messages the student already read or muted are not pushed');
reset role;
select ok(exists (select 1 from pg_policy where polrelid = 'realtime.messages'::regclass and polname = 'chat_topic_read'),
  'each person reads only their own realtime topic');

select * from finish();
rollback;
