-- Unit 33a: doubt forum (ask, answer, follow up, hide, delete, who sees what).
begin;
create extension if not exists pgtap with schema extensions;
select plan(31);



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

-- These tests pin the rules from before centre policies (SaaS M5b):
-- teachers mark their own lectures for 48 hours, change their own
-- lectures, students ask for absence, classmates' doubts show names.
insert into public.centre_policies (attendance_marking, attendance_window_hours, student_self_absence,
                                    teacher_lecture_changes, doubts_without_names)
values ('teacher_window', 48, 'approval', 'allowed', 'off');

-- Unit 07 fixtures: Admin A also has the Academics switch (Admin B has no
-- switches); a past year; setup rows in both branches.
insert into public.admin_permissions (user_id, permission) values
  ('10000000-0000-4000-8000-000000000002', 'academics');
insert into public.academic_years (id, label, starts_on, ends_on) values
  ('40000000-0000-4000-8000-000000000001', '2088-89', '2088-06-01', '2089-05-31'),
  ('40000000-0000-4000-8000-000000000002', '2000-01', '2000-06-01', '2001-05-31');
insert into public.boards (id, name) values ('41000000-0000-4000-8000-000000000001', 'Test Board');
insert into public.mediums (id, name) values ('42000000-0000-4000-8000-000000000001', 'Test Medium');
insert into public.rooms (id, branch_id, name, capacity) values
  ('43000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-00000000000a', 'Room A1', 30),
  ('43000000-0000-4000-8000-00000000000b', '20000000-0000-4000-8000-00000000000b', 'Room B1', 30);
insert into public.classes (id, branch_id, name) values
  ('44000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-00000000000a', 'Class A'),
  ('44000000-0000-4000-8000-00000000000b', '20000000-0000-4000-8000-00000000000b', 'Class B');
insert into public.subjects (id, branch_id, name) values
  ('45000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-00000000000a', 'Maths A'),
  ('45000000-0000-4000-8000-00000000000b', '20000000-0000-4000-8000-00000000000b', 'Maths B');
insert into public.batches (id, branch_id, academic_year_id, class_id, board_id, medium_id, shift, name) values
  ('46000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-00000000000a',
   '40000000-0000-4000-8000-000000000001', '44000000-0000-4000-8000-00000000000a',
   '41000000-0000-4000-8000-000000000001', '42000000-0000-4000-8000-000000000001', 'morning', 'Batch A'),
  ('46000000-0000-4000-8000-0000000000a0', '20000000-0000-4000-8000-00000000000a',
   '40000000-0000-4000-8000-000000000002', '44000000-0000-4000-8000-00000000000a',
   '41000000-0000-4000-8000-000000000001', '42000000-0000-4000-8000-000000000001', 'morning', 'Old Batch A'),
  ('46000000-0000-4000-8000-00000000000b', '20000000-0000-4000-8000-00000000000b',
   '40000000-0000-4000-8000-000000000001', '44000000-0000-4000-8000-00000000000b',
   '41000000-0000-4000-8000-000000000001', '42000000-0000-4000-8000-000000000001', 'evening', 'Batch B');
-- end Unit 07 fixtures
insert into public.batches (id, branch_id, academic_year_id, class_id, board_id, medium_id, shift, name) values
  ('46000000-0000-4000-8000-0000000000a2', '20000000-0000-4000-8000-00000000000a',
   '40000000-0000-4000-8000-000000000001', '44000000-0000-4000-8000-00000000000a',
   '41000000-0000-4000-8000-000000000001', '42000000-0000-4000-8000-000000000001', 'evening', 'Batch A2');

-- Unit 10 fixtures: Admin A has the Accounts switch (Admin B none). A
-- teacher in both branches; a student in each branch; fresh logins for
-- create_account_rows (Supabase Auth would make these).
insert into public.admin_permissions (user_id, permission) values
  ('10000000-0000-4000-8000-000000000002', 'accounts');
insert into auth.users (id, aud, role, email, created_at) values
  ('10000000-0000-4000-8000-000000000007', 'authenticated', 'authenticated', 't-two@login.tuition.test', now()),
  ('10000000-0000-4000-8000-000000000008', 'authenticated', 'authenticated', 'tstb89001@login.tuition.test', now()),
  ('10000000-0000-4000-8000-000000000021', 'authenticated', 'authenticated', 'new.admin@login.tuition.test', now()),
  ('10000000-0000-4000-8000-000000000022', 'authenticated', 'authenticated', 'sneaky.admin@login.tuition.test', now()),
  ('10000000-0000-4000-8000-000000000023', 'authenticated', 'authenticated', 'riya.s@login.tuition.test', now()),
  ('10000000-0000-4000-8000-000000000024', 'authenticated', 'authenticated', 'kabir.m@login.tuition.test', now()),
  ('10000000-0000-4000-8000-000000000025', 'authenticated', 'authenticated', 'new.teacher@login.tuition.test', now()),
  ('10000000-0000-4000-8000-000000000026', 'authenticated', 'authenticated', 'other.name@login.tuition.test', now()),
  ('10000000-0000-4000-8000-000000000027', 'authenticated', 'authenticated', 'stu.b@login.tuition.test', now()),
  ('10000000-0000-4000-8000-000000000028', 'authenticated', 'authenticated', 'tch.b@login.tuition.test', now());
insert into public.profiles (id, role, username, full_name, is_active, must_change_password) values
  ('10000000-0000-4000-8000-000000000007', 'teacher', 't-two', 'Test Teacher Two Branches', true, false),
  ('10000000-0000-4000-8000-000000000008', 'student', 'TSTB89001', 'Test Student B', true, false);
insert into public.staff_branches (user_id, branch_id) values
  ('10000000-0000-4000-8000-000000000007', '20000000-0000-4000-8000-00000000000a'),
  ('10000000-0000-4000-8000-000000000007', '20000000-0000-4000-8000-00000000000b');
insert into public.students (id, branch_id, admission_no, parent_name) values
  ('10000000-0000-4000-8000-000000000005', '20000000-0000-4000-8000-00000000000a', 'TSTA88900', 'Test Parent'),
  ('10000000-0000-4000-8000-000000000008', '20000000-0000-4000-8000-00000000000b', 'TSTB88900', 'Test Parent B');
insert into public.enrolments (student_id, batch_id) values
  ('10000000-0000-4000-8000-000000000005', '46000000-0000-4000-8000-00000000000a'),
  ('10000000-0000-4000-8000-000000000008', '46000000-0000-4000-8000-00000000000b');
-- end Unit 10 fixtures

-- Unit 13 fixtures. Branch A: Maths A and Science A; Batch A studies
-- both, Batch A2 Maths A. Test Teacher teaches Maths A; Teacher Two
-- teaches Maths A (branch A) and Maths B (branch B). Batch B studies
-- Maths B. The old (past-year) batch studies Maths A.
insert into public.subjects (id, branch_id, name) values
  ('45000000-0000-4000-8000-0000000000ac', '20000000-0000-4000-8000-00000000000a', 'Science A');
insert into public.batch_subjects (batch_id, subject_id) values
  ('46000000-0000-4000-8000-00000000000a', '45000000-0000-4000-8000-00000000000a'),
  ('46000000-0000-4000-8000-00000000000a', '45000000-0000-4000-8000-0000000000ac'),
  ('46000000-0000-4000-8000-0000000000a2', '45000000-0000-4000-8000-00000000000a'),
  ('46000000-0000-4000-8000-00000000000b', '45000000-0000-4000-8000-00000000000b'),
  ('46000000-0000-4000-8000-0000000000a0', '45000000-0000-4000-8000-00000000000a');
insert into public.teachers (id) values
  ('10000000-0000-4000-8000-000000000004'), ('10000000-0000-4000-8000-000000000007');
insert into public.teacher_subjects (teacher_id, subject_id) values
  ('10000000-0000-4000-8000-000000000004', '45000000-0000-4000-8000-00000000000a'),
  ('10000000-0000-4000-8000-000000000007', '45000000-0000-4000-8000-00000000000a'),
  ('10000000-0000-4000-8000-000000000007', '45000000-0000-4000-8000-00000000000b');
-- Admin B has the Academics switch for branch B.
insert into public.admin_permissions (user_id, permission) values
  ('10000000-0000-4000-8000-000000000003', 'academics');
insert into public.rooms (id, branch_id, name, capacity) values
  ('43000000-0000-4000-8000-0000000000a2', '20000000-0000-4000-8000-00000000000a', 'Room A2', 20);


-- Unit 21 fixtures. Test Teacher teaches Maths A to Batch A; Teacher Two
-- teaches Maths B to Batch B. Aarav is a second student in Batch A.
-- Files: W1 worksheet (content) by Test Teacher; S1-S3 answers by Test
-- Student; S4 an answer by Aarav.
alter table public.teacher_assignments disable trigger user;
insert into public.teacher_assignments (teacher_id, batch_id, subject_id, branch_id, academic_year_id, starts_on) values
  ('10000000-0000-4000-8000-000000000004', '46000000-0000-4000-8000-00000000000a', '45000000-0000-4000-8000-00000000000a',
   '20000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000001', '2088-06-01'),
  ('10000000-0000-4000-8000-000000000007', '46000000-0000-4000-8000-00000000000b', '45000000-0000-4000-8000-00000000000b',
   '20000000-0000-4000-8000-00000000000b', '40000000-0000-4000-8000-000000000001', '2088-06-01');
alter table public.teacher_assignments enable trigger user;
insert into auth.users (id, aud, role, email, created_at) values
  ('10000000-0000-4000-8000-000000000031', 'authenticated', 'authenticated', 'tsta88901@login.tuition.test', now());
insert into public.profiles (id, role, username, full_name, is_active, must_change_password) values
  ('10000000-0000-4000-8000-000000000031', 'student', 'TSTA88901', 'Aarav Test', true, false);
insert into public.students (id, branch_id, admission_no, parent_name) values
  ('10000000-0000-4000-8000-000000000031', '20000000-0000-4000-8000-00000000000a', 'TSTA88901', 'Aarav Parent');
insert into public.enrolments (student_id, batch_id) values
  ('10000000-0000-4000-8000-000000000031', '46000000-0000-4000-8000-00000000000a');
insert into public.consents (student_id, policy_version_id, method, given_by_name, relation)
  (select '10000000-0000-4000-8000-000000000031', v.id, 'app', 'Aarav Parent', 'father'
   from public.policy_versions v where v.is_current);
-- end fixtures

-- Files of area 'doubt': Test Student's photo, the teacher's, Aarav's.
insert into public.files (id, branch_id, area, object_key, mime_type, size_bytes, original_name, status, created_by) values
  ('4a000000-0000-4000-8000-0000000000d1', '20000000-0000-4000-8000-00000000000a', 'doubt', 't/a/d1.jpg',
   'image/jpeg', 1000, 'Sum.jpg', 'ready', '10000000-0000-4000-8000-000000000005'),
  ('4a000000-0000-4000-8000-0000000000d2', '20000000-0000-4000-8000-00000000000a', 'doubt', 't/a/d2.jpg',
   'image/jpeg', 1000, 'Working.jpg', 'ready', '10000000-0000-4000-8000-000000000004');
update public.app_settings set value = value || '{"doubtForum": false}' where key = 'features';

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000005"}', true);
select throws_ok(
  $$select public.ask_doubt('46000000-0000-4000-8000-00000000000a', '45000000-0000-4000-8000-00000000000a', 'Why?')$$,
  '42501', null, 'Nothing works with the doubt forum switched off'
);
reset role;
update public.app_settings set value = value || '{"doubtForum": true}' where key = 'features';
set local role authenticated;

-- A student asks.
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000005"}', true);
select set_config('t.d', public.ask_doubt('46000000-0000-4000-8000-00000000000a',
  '45000000-0000-4000-8000-00000000000a', '  How do I factorise x² − 5x + 6?  ',
  '4a000000-0000-4000-8000-0000000000d1')::text, true);
select is(
  (select body from public.doubts where id = current_setting('t.d')::uuid),
  'How do I factorise x² − 5x + 6?', 'A student asks a doubt with a photo'
);
select throws_ok(
  $$select public.ask_doubt('46000000-0000-4000-8000-00000000000a', '45000000-0000-4000-8000-00000000000a', '   ')$$,
  '23514', null, 'A doubt needs some text'
);
select throws_ok(
  $$select public.ask_doubt('46000000-0000-4000-8000-00000000000a', '45000000-0000-4000-8000-00000000000a', 'Again', '4a000000-0000-4000-8000-0000000000d1')$$,
  '23514', null, 'A file goes with one doubt only'
);
select throws_ok(
  $$select public.ask_doubt('46000000-0000-4000-8000-00000000000b', '45000000-0000-4000-8000-00000000000b', 'Not my batch')$$,
  '42501', null, 'Only in their own batch'
);
select throws_ok(
  $$select public.ask_doubt('46000000-0000-4000-8000-00000000000a', '45000000-0000-4000-8000-00000000000b', 'Not a subject of the batch')$$,
  '42501', null, 'Only for a subject of the batch'
);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000004"}', true);
select throws_ok(
  $$select public.ask_doubt('46000000-0000-4000-8000-00000000000a', '45000000-0000-4000-8000-00000000000a', 'Teachers do not ask')$$,
  '42501', null, 'Teachers do not ask doubts'
);
select is(
  (select count(*) from public.notifications
   where user_id = '10000000-0000-4000-8000-000000000004' and kind = 'doubt_new'),
  1::bigint, 'The subject''s teacher is told of the new doubt'
);

-- Classmates read it; others do not.
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000031"}', true);
select results_eq(
  $$select student_name, has_file, replies, mine from public.doubt_list('46000000-0000-4000-8000-00000000000a', '45000000-0000-4000-8000-00000000000a')$$,
  $$values ('Test Student'::text, true, 0, false)$$,
  'A classmate sees the doubt'
);
select is(public.can_view_doubt_file('4a000000-0000-4000-8000-0000000000d1'), true, 'and its photo');
select throws_ok(
  format($f$select public.reply_doubt(%L, 'I think it is (x-2)(x-3)')$f$, current_setting('t.d')),
  '42501', null, 'but cannot reply to someone else''s doubt'
);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000008"}', true);
select is((select count(*) from public.doubts), 0::bigint, 'A student of another batch sees nothing');
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000007"}', true);
select is((select count(*) from public.doubts), 0::bigint, 'nor does a teacher not assigned to the subject');
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000003"}', true);
select is((select count(*) from public.doubts), 0::bigint, 'nor an Admin of another branch');

-- The teacher answers; the student follows up.
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000004"}', true);
select set_config('t.r1', public.reply_doubt(current_setting('t.d')::uuid,
  'Find two numbers that multiply to 6 and add to −5: −2 and −3.',
  '4a000000-0000-4000-8000-0000000000d2')::text, true);
select isnt(
  (select answered_at from public.doubts where id = current_setting('t.d')::uuid),
  null, 'The teacher''s reply answers the doubt'
);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000005"}', true);
select is(
  (select count(*) from public.notifications
   where user_id = '10000000-0000-4000-8000-000000000005' and kind = 'doubt_answer'),
  1::bigint, 'and the student is told'
);
select throws_ok(
  format('select public.delete_doubt(%L)', current_setting('t.d')),
  '23514', null, 'An answered doubt cannot be deleted'
);
select set_config('t.r2', public.reply_doubt(current_setting('t.d')::uuid, 'Thank you! What if the sign is +?')::text, true);
select isnt(current_setting('t.r2'), '', 'The student adds to their own doubt');
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000004"}', true);
select is(
  (select count(*) from public.notifications
   where user_id = '10000000-0000-4000-8000-000000000004' and kind = 'doubt_followup'),
  1::bigint, 'which tells the teacher who answered'
);
select is(
  (select (d ->> 'can_reply')::boolean and not (d ->> 'can_moderate')::boolean
   from public.doubt_detail(current_setting('t.d')::uuid) d),
  true, 'The teacher may reply but not hide'
);
select throws_ok(
  format($f$select public.hide_doubt(%L, 'Off topic')$f$, current_setting('t.d')),
  '42501', null, 'so a teacher cannot hide a doubt'
);

-- The Academics Admin hides a reply, then the doubt.
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002"}', true);
select throws_ok(
  format($f$select public.hide_doubt_reply(%L, 'x')$f$, current_setting('t.r2')),
  '23514', null, 'Hiding needs a reason'
);
select lives_ok(
  format($f$select public.hide_doubt_reply(%L, 'Shared a phone number')$f$, current_setting('t.r2')),
  'An Academics Admin hides a reply'
);
select is(
  jsonb_array_length(public.doubt_detail(current_setting('t.d')::uuid) -> 'replies'),
  2, 'Staff still see the hidden reply'
);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000031"}', true);
select is(
  jsonb_array_length(public.doubt_detail(current_setting('t.d')::uuid) -> 'replies'),
  1, 'students do not'
);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002"}', true);
select lives_ok(
  format($f$select public.hide_doubt(%L, 'Asked in the wrong subject')$f$, current_setting('t.d')),
  'An Academics Admin hides a doubt'
);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000031"}', true);
select is((select count(*) from public.doubts), 0::bigint, 'Classmates no longer see a hidden doubt');
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000005"}', true);
select is(
  (select d ->> 'hidden_reason' from public.doubt_detail(current_setting('t.d')::uuid) d),
  'Asked in the wrong subject', 'The student who asked sees it is hidden, and why'
);
select throws_ok(
  format($f$select public.reply_doubt(%L, 'But why?')$f$, current_setting('t.d')),
  '42501', null, 'and cannot add to it'
);

-- The student deletes an unanswered doubt.
select set_config('t.d2', public.ask_doubt('46000000-0000-4000-8000-00000000000a',
  '45000000-0000-4000-8000-0000000000ac', 'Typo, ignore')::text, true);
select lives_ok(
  format('select public.delete_doubt(%L)', current_setting('t.d2')),
  'The student deletes their unanswered doubt'
);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000031"}', true);
select throws_ok(
  format('select public.delete_doubt(%L)', current_setting('t.d')),
  '42501', null, 'Nobody else can delete it'
);

select * from finish();
rollback;
