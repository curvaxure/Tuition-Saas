-- Unit 13: timetable (assignments, weekly lectures, clashes, holidays, access).
begin;
create extension if not exists pgtap with schema extensions;
select plan(41);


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

-- Admin A (Academics switch): assignments
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002"}', true);
select lives_ok(
  $$ insert into public.teacher_assignments (teacher_id, batch_id, subject_id, starts_on) values
     ('10000000-0000-4000-8000-000000000004', '46000000-0000-4000-8000-00000000000a',
      '45000000-0000-4000-8000-00000000000a', '2088-06-01'),
     ('10000000-0000-4000-8000-000000000007', '46000000-0000-4000-8000-0000000000a2',
      '45000000-0000-4000-8000-00000000000a', '2088-06-01') $$,
  'Admin A assigns teachers to batches of the branch'
);
select results_eq(
  $$ select branch_id, academic_year_id from public.teacher_assignments
     where batch_id = '46000000-0000-4000-8000-00000000000a' $$,
  $$ values ('20000000-0000-4000-8000-00000000000a'::uuid, '40000000-0000-4000-8000-000000000001'::uuid) $$,
  'An assignment copies the batch''s branch and year'
);
select throws_ok(
  $$ insert into public.teacher_assignments (teacher_id, batch_id, subject_id, starts_on) values
     ('10000000-0000-4000-8000-000000000004', '46000000-0000-4000-8000-0000000000a2',
      '45000000-0000-4000-8000-0000000000ac', '2088-06-01') $$,
  '23514', 'The subject is not taught in this batch',
  'The subject must be one of the batch''s'
);
select throws_ok(
  $$ insert into public.teacher_assignments (teacher_id, batch_id, subject_id, starts_on) values
     ('10000000-0000-4000-8000-000000000004', '46000000-0000-4000-8000-00000000000a',
      '45000000-0000-4000-8000-0000000000ac', '2088-06-01') $$,
  '23514', 'The teacher does not teach this subject',
  'The teacher must teach the subject'
);
select throws_ok(
  $$ insert into public.teacher_assignments (teacher_id, batch_id, subject_id, starts_on, ends_on) values
     ('10000000-0000-4000-8000-000000000004', '46000000-0000-4000-8000-00000000000a',
      '45000000-0000-4000-8000-00000000000a', '2088-09-01', '2088-10-01') $$,
  '23P01', null,
  'The same teacher, batch and subject may not overlap'
);
select throws_ok(
  $$ insert into public.teacher_assignments (teacher_id, batch_id, subject_id, starts_on) values
     ('10000000-0000-4000-8000-000000000007', '46000000-0000-4000-8000-0000000000a2',
      '45000000-0000-4000-8000-00000000000a', '2089-06-01') $$,
  '23514', 'The dates are outside the batch''s academic year',
  'Assignment dates lie inside the academic year'
);
select throws_ok(
  $$ insert into public.teacher_assignments (teacher_id, batch_id, subject_id, starts_on) values
     ('10000000-0000-4000-8000-000000000004', '46000000-0000-4000-8000-0000000000a0',
      '45000000-0000-4000-8000-00000000000a', '2000-06-01') $$,
  '23514', 'Past academic years are read-only',
  'Past academic years are read-only for an Admin'
);

-- Weekly lecture: Batch A, Maths, Test Teacher, Room A1, Mondays 9-10 in June.
  select public.save_series(null, '46000000-0000-4000-8000-00000000000a',
    '45000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000004',
    '43000000-0000-4000-8000-00000000000a', 1::smallint, '09:00', '10:00',
    'https://meet.google.com/abc-defg-hij', '2088-06-01', '2088-06-30');
select results_eq(
  $$ select starts_at, ends_at from public.lectures
     where batch_id = '46000000-0000-4000-8000-00000000000a' order by starts_at $$,
  $$ values ('2088-06-07 09:00+05:30'::timestamptz, '2088-06-07 10:00+05:30'::timestamptz),
            ('2088-06-14 09:00+05:30', '2088-06-14 10:00+05:30'),
            ('2088-06-21 09:00+05:30', '2088-06-21 10:00+05:30'),
            ('2088-06-28 09:00+05:30', '2088-06-28 10:00+05:30') $$,
  'A weekly lecture writes one lecture per Monday, at 9:00 IST'
);
select is(
  (select count(*)::int from public.lectures where meet_link = 'https://meet.google.com/abc-defg-hij'),
  4, 'Each lecture carries the Meet link'
);

-- Clashes: Batch A2 (Teacher Two) wants Room A1 on Mondays 9:30-10:30.
select results_eq(
  $$ select kind, count(*)::int, min(batch_name) from public.series_clashes(null,
       '46000000-0000-4000-8000-0000000000a2', '10000000-0000-4000-8000-000000000007',
       '43000000-0000-4000-8000-00000000000a', 1::smallint, '09:30', '10:30', '2088-06-01', '2088-06-30')
     group by kind $$,
  $$ values ('room'::text, 4, 'Batch A'::text) $$,
  'series_clashes finds the room clash on each Monday and names the batch'
);
select throws_ok(
  $$ select public.save_series(null, '46000000-0000-4000-8000-0000000000a2',
       '45000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000007',
       '43000000-0000-4000-8000-00000000000a', 1::smallint, '09:30', '10:30', null, '2088-06-01', '2088-06-30') $$,
  '23P01', null,
  'A room clash is refused'
);
select lives_ok(
  $$ select public.save_series(null, '46000000-0000-4000-8000-0000000000a2',
       '45000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000007',
       '43000000-0000-4000-8000-00000000000a', 1::smallint, '10:00', '11:00', null, '2088-06-01', '2088-06-30') $$,
  'Back to back in the same room is fine'
);
select results_eq(
  $$ select kind from public.lecture_clashes('46000000-0000-4000-8000-00000000000a',
       '10000000-0000-4000-8000-000000000007', null,
       array[tstzrange('2088-06-07 09:30+05:30', '2088-06-07 10:30+05:30')]) order by kind $$,
  $$ values ('batch'::text), ('teacher'::text) $$,
  'lecture_clashes tells a batch clash from a teacher clash'
);
select throws_ok(
  $$ select public.save_lecture(null, '46000000-0000-4000-8000-00000000000a',
       '45000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000007',
       null, '2088-06-08 09:00+05:30', '2088-06-08 10:00+05:30', null) $$,
  '23514', 'The teacher is not assigned to this batch and subject on 2088-06-08',
  'A lecture''s teacher must be assigned to the batch and subject'
);
select throws_ok(
  $$ select public.save_lecture(null, '46000000-0000-4000-8000-00000000000a',
       '45000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000004',
       null, '2088-06-08 09:00+05:30', '2088-06-08 10:00+05:30', 'http://example.com/x') $$,
  '23514', null,
  'Only https links are accepted'
);
select throws_ok(
  $$ select public.save_lecture(null, '46000000-0000-4000-8000-00000000000a',
       '45000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000004',
       null, '2088-06-08 09:00+05:30', '2088-06-08 09:10+05:30', null) $$,
  '23514', null,
  'A lecture lasts at least 15 minutes'
);
select throws_ok(
  $$ select public.save_lecture(null, '46000000-0000-4000-8000-00000000000a',
       '45000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000004',
       '43000000-0000-4000-8000-00000000000b', '2088-06-08 09:00+05:30', '2088-06-08 10:00+05:30', null) $$,
  '23514', 'The room is not an active room of this branch',
  'The room must be a room of the branch'
);

-- Move the 14 June lecture to Tuesday 15 June, Room A2 (it becomes custom).
  select public.save_lecture(l.id, l.batch_id, l.subject_id, l.teacher_id,
    '43000000-0000-4000-8000-0000000000a2', '2088-06-15 09:00+05:30', '2088-06-15 10:00+05:30', l.meet_link)
  from public.lectures l where l.batch_id = '46000000-0000-4000-8000-00000000000a' and l.series_date = '2088-06-14';
select results_eq(
  $$ select l.is_custom, c.kinds, c.changed_by from public.lectures l
     join public.lecture_changes c on c.lecture_id = l.id
     where l.batch_id = '46000000-0000-4000-8000-00000000000a' and l.series_date = '2088-06-14' $$,
  $$ values (true, array['time', 'room']::text[], '10000000-0000-4000-8000-000000000002'::uuid) $$,
  'Changing one lecture marks it custom and logs what changed and who'
);

-- Move the weekly lecture to 11:00-12:00: the custom one stays.
  select public.save_series(s.id, s.batch_id, s.subject_id, s.teacher_id, s.room_id, 1::smallint,
    '11:00', '12:00', s.meet_link, s.starts_on, s.ends_on)
  from public.lecture_series s where s.batch_id = '46000000-0000-4000-8000-00000000000a';
select results_eq(
  $$ select series_date, starts_at from public.lectures
     where batch_id = '46000000-0000-4000-8000-00000000000a' order by series_date $$,
  $$ values ('2088-06-07'::date, '2088-06-07 11:00+05:30'::timestamptz),
            ('2088-06-14', '2088-06-15 09:00+05:30'),
            ('2088-06-21', '2088-06-21 11:00+05:30'),
            ('2088-06-28', '2088-06-28 11:00+05:30') $$,
  'Editing the weekly lecture moves the others and keeps the custom one'
);

-- Holidays: Batch A is off 20-22 June.
  insert into public.batch_holidays (batch_id, starts_on, ends_on, reason)
  values ('46000000-0000-4000-8000-00000000000a', '2088-06-20', '2088-06-22', 'Test break');
select results_eq(
  $$ select (starts_at at time zone 'Asia/Kolkata')::date, on_holiday, holiday_reason
     from public.timetable('2088-06-01', '2088-06-30', '46000000-0000-4000-8000-00000000000a') $$,
  $$ values ('2088-06-07'::date, false, null::text), ('2088-06-15', false, null),
            ('2088-06-21', true, 'Test break'), ('2088-06-28', false, null) $$,
  'A lecture inside a batch holiday is marked as on holiday'
);
  delete from public.batch_holidays where batch_id = '46000000-0000-4000-8000-00000000000a';
select is(
  (select count(*)::int from public.timetable('2088-06-01', '2088-06-30', '46000000-0000-4000-8000-00000000000a')
   where on_holiday),
  0, 'Removing the holiday brings the lecture back'
);
select results_eq(
  $$ select batch_name, subject_name, teacher_name, room_name
     from public.timetable('2088-06-07', '2088-06-07') order by starts_at $$,
  $$ values ('Batch A2'::text, 'Maths A'::text, 'Test Teacher Two Branches'::text, 'Room A1'::text),
            ('Batch A', 'Maths A', 'Test Teacher', 'Room A1') $$,
  'timetable() names batch, subject, teacher and room'
);
select throws_ok(
  $$ select * from public.timetable('2088-06-01', '2088-09-01') $$,
  '23514', 'Choose at most 62 days',
  'timetable() reads at most 62 days'
);
select throws_ok(
  $$ insert into public.lectures (batch_id, subject_id, teacher_id, starts_at, ends_at) values
     ('46000000-0000-4000-8000-00000000000a', '45000000-0000-4000-8000-00000000000a',
      '10000000-0000-4000-8000-000000000004', '2088-07-01 09:00+05:30', '2088-07-01 10:00+05:30') $$,
  '42501', null,
  'Lectures are written only through the functions'
);
select throws_ok(
  $$ delete from public.teacher_assignments where batch_id = '46000000-0000-4000-8000-00000000000a' $$,
  '23514', 'Lectures still to come need this assignment',
  'An assignment with lectures to come cannot be removed'
);

-- Teacher Two in branch B too: a Batch B lecture at 10:30 clashes with
-- Teacher Two's 10-11 lecture in branch A.
reset role;
  insert into public.teacher_assignments (teacher_id, batch_id, subject_id, starts_on) values
    ('10000000-0000-4000-8000-000000000007', '46000000-0000-4000-8000-00000000000b',
     '45000000-0000-4000-8000-00000000000b', '2088-06-01');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000001"}', true);
select throws_ok(
  $$ select public.save_lecture(null, '46000000-0000-4000-8000-00000000000b',
       '45000000-0000-4000-8000-00000000000b', '10000000-0000-4000-8000-000000000007',
       '43000000-0000-4000-8000-00000000000b', '2088-06-07 10:30+05:30', '2088-06-07 11:30+05:30', null) $$,
  '23P01', null,
  'A teacher clash counts across branches'
);

-- Admin B (branch B, Academics switch)
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000003"}', true);
select is(
  (select count(*)::int from public.timetable('2088-06-01', '2088-06-30')), 0,
  'Admin B sees no lectures of branch A'
);
select throws_ok(
  $$ select public.save_series(null, '46000000-0000-4000-8000-00000000000a',
       '45000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000004',
       null, 2::smallint, '09:00', '10:00', null, '2088-06-01', '2088-06-30') $$,
  '42501', 'Not allowed',
  'Admin B cannot change branch A''s timetable'
);
select results_eq(
  $$ select kind, batch_name from public.lecture_clashes('46000000-0000-4000-8000-00000000000b',
       '10000000-0000-4000-8000-000000000007', null,
       array[tstzrange('2088-06-07 10:30+05:30', '2088-06-07 11:30+05:30')]) $$,
  $$ values ('teacher'::text, null::text) $$,
  'A clash in another branch is shown without its batch name'
);

-- Test Teacher
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000004"}', true);
select is(
  (select count(*)::int from public.timetable('2088-06-01', '2088-06-30')), 4,
  'A teacher sees their own lectures, not Batch A2''s'
);
select results_eq(
  $$ select name from public.batches order by name $$,
  $$ values ('Batch A'::text) $$,
  'A teacher reads the batches they are assigned to'
);
select throws_ok(
  $$ select public.save_series(null, '46000000-0000-4000-8000-00000000000a',
       '45000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000004',
       null, 2::smallint, '09:00', '10:00', null, '2088-06-01', '2088-06-30') $$,
  '42501', 'Not allowed',
  'A teacher cannot change the timetable'
);
select is_empty(
  $$ select * from public.lecture_series $$,
  'Teachers do not read the weekly rules'
);

-- Test Student (Batch A)
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000005"}', true);
select results_eq(
  $$ select batch_name, count(*)::int from public.timetable('2088-06-01', '2088-06-30') group by batch_name $$,
  $$ values ('Batch A'::text, 4) $$,
  'A student sees only their batch''s lectures'
);
select results_eq(
  $$ select name from public.batches $$,
  $$ values ('Batch A'::text) $$,
  'A student reads their own batch'
);
select is(
  (select count(*)::int from public.lecture_changes), 1,
  'A student sees the change to their batch''s lecture'
);
select throws_ok(
  $$ select public.end_series((select series_id from public.lectures where series_id is not null limit 1)) $$,
  '42501', null,
  'A student cannot end a weekly lecture'
);

-- Test Student B (Batch B)
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000008"}', true);
select is(
  (select count(*)::int from public.timetable('2088-06-01', '2088-06-30')), 0,
  'A student of another branch sees none of these'
);

-- Admin A ends Batch A's weekly lecture after 14 June.
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002"}', true);
  select public.end_series(s.id, '2088-06-14') from public.lecture_series s
  where s.batch_id = '46000000-0000-4000-8000-00000000000a';
select results_eq(
  $$ select series_date, ends_on from public.lectures l join public.lecture_series s on s.id = l.series_id
     where l.batch_id = '46000000-0000-4000-8000-00000000000a' order by series_date $$,
  $$ values ('2088-06-07'::date, '2088-06-14'::date), ('2088-06-14', '2088-06-14') $$,
  'Ending a weekly lecture removes the later ones and keeps its end date'
);
  select public.end_series(s.id, '2088-06-01') from public.lecture_series s
  where s.batch_id = '46000000-0000-4000-8000-0000000000a2';
select is_empty(
  $$ select * from public.lecture_series where batch_id = '46000000-0000-4000-8000-0000000000a2' $$,
  'A weekly lecture left with no lectures is removed'
);
reset role;
select is(
  (select count(*)::int from public.audit_log where table_name = 'lectures'
     and branch_id in ('20000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-00000000000b')), 1,
  'Lectures written by a weekly rule are not audited one by one (only the one changed)'
);

select * from finish();
rollback;
