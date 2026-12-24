-- Unit 20a: notes, recordings and class notes (who posts, who reads, files).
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


-- Unit 20 fixtures. Test Teacher teaches Maths A to Batch A; Teacher Two
-- teaches Maths B to Batch B. Lectures (Batch A, Maths A, Test Teacher):
--   LC1 started an hour ago, LC2 tomorrow. Content files (ready, not
--   attached): F1, F2, F4 by Test Teacher (branch A), F3 by Teacher Two
--   (branch B), F5 by Admin A (branch A).
alter table public.teacher_assignments disable trigger user;
insert into public.teacher_assignments (teacher_id, batch_id, subject_id, branch_id, academic_year_id, starts_on) values
  ('10000000-0000-4000-8000-000000000004', '46000000-0000-4000-8000-00000000000a', '45000000-0000-4000-8000-00000000000a',
   '20000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000001', '2088-06-01'),
  ('10000000-0000-4000-8000-000000000007', '46000000-0000-4000-8000-00000000000b', '45000000-0000-4000-8000-00000000000b',
   '20000000-0000-4000-8000-00000000000b', '40000000-0000-4000-8000-000000000001', '2088-06-01');
alter table public.teacher_assignments enable trigger user;
alter table public.lectures disable trigger user;
insert into public.lectures (id, batch_id, branch_id, academic_year_id, subject_id, teacher_id, starts_at, ends_at, status) values
  ('48000000-0000-4000-8000-000000000021', '46000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-00000000000a',
   '40000000-0000-4000-8000-000000000001', '45000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000004',
   now() - interval '1 hour', now(), 'scheduled'),
  ('48000000-0000-4000-8000-000000000022', '46000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-00000000000a',
   '40000000-0000-4000-8000-000000000001', '45000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000004',
   now() + interval '1 day', now() + interval '1 day 1 hour', 'scheduled');
alter table public.lectures enable trigger user;
insert into public.files (id, branch_id, area, object_key, mime_type, size_bytes, original_name, status, created_by) values
  ('49000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-00000000000a', 'content', 't/c/1.pdf',
   'application/pdf', 1000, 'Chapter 1.pdf', 'ready', '10000000-0000-4000-8000-000000000004'),
  ('49000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-00000000000a', 'content', 't/c/2.pdf',
   'application/pdf', 1000, 'Chapter 1 v2.pdf', 'ready', '10000000-0000-4000-8000-000000000004'),
  ('49000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-00000000000b', 'content', 't/c/3.pdf',
   'application/pdf', 1000, 'Other.pdf', 'ready', '10000000-0000-4000-8000-000000000007'),
  ('49000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-00000000000a', 'content', 't/c/4.jpg',
   'image/jpeg', 1000, 'Board.jpg', 'ready', '10000000-0000-4000-8000-000000000004'),
  ('49000000-0000-4000-8000-000000000005', '20000000-0000-4000-8000-00000000000a', 'content', 't/c/5.pdf',
   'application/pdf', 1000, 'Old.pdf', 'ready', '10000000-0000-4000-8000-000000000002');

-- YouTube links
select is(
  array[public.youtube_id_of('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10'),
        public.youtube_id_of('https://youtu.be/dQw4w9WgXcQ?si=abc'),
        public.youtube_id_of('youtube.com/shorts/dQw4w9WgXcQ'),
        public.youtube_id_of('https://www.youtube.com/embed/dQw4w9WgXcQ'),
        public.youtube_id_of(' dQw4w9WgXcQ '),
        public.youtube_id_of('https://vimeo.com/12345678901'),
        public.youtube_id_of('https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ')],
  array['dQw4w9WgXcQ', 'dQw4w9WgXcQ', 'dQw4w9WgXcQ', 'dQw4w9WgXcQ', 'dQw4w9WgXcQ', null, null],
  'YouTube links give the video id; other links give nothing'
);

-- The teacher posts.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000004"}', true);

select lives_ok(
  $$select public.save_note(null, '46000000-0000-4000-8000-00000000000a', '45000000-0000-4000-8000-00000000000a',
      ' Chapter 1 ', 'Read before Monday', '49000000-0000-4000-8000-000000000001')$$,
  'An assigned teacher adds a note'
);
select is((select title from public.notes), 'Chapter 1', 'The title is trimmed');
select throws_ok(
  $$select public.save_note(null, '46000000-0000-4000-8000-00000000000a', '45000000-0000-4000-8000-0000000000ac',
      'Science', null, '49000000-0000-4000-8000-000000000002')$$,
  '42501', null, 'Not for a subject they do not teach'
);
select throws_ok(
  $$select public.save_note(null, '46000000-0000-4000-8000-00000000000b', '45000000-0000-4000-8000-00000000000b',
      'Other branch', null, '49000000-0000-4000-8000-000000000002')$$,
  '42501', null, 'Not for another batch'
);
select throws_ok(
  $$select public.save_note(null, '46000000-0000-4000-8000-00000000000a', '45000000-0000-4000-8000-00000000000a',
      'Again', null, '49000000-0000-4000-8000-000000000001')$$,
  '23514', null, 'A file is attached once'
);
select throws_ok(
  $$select public.save_note(null, '46000000-0000-4000-8000-00000000000a', '45000000-0000-4000-8000-00000000000a',
      'Not mine', null, '49000000-0000-4000-8000-000000000003')$$,
  '23514', null, 'Only their own uploads'
);
select lives_ok(
  $$select public.save_recording(null, '46000000-0000-4000-8000-00000000000a', '45000000-0000-4000-8000-00000000000a',
      '48000000-0000-4000-8000-000000000021', 'Lecture 1', 'https://youtu.be/dQw4w9WgXcQ?t=5')$$,
  'The teacher adds a recording from a YouTube link'
);
select is((select youtube_id from public.recordings), 'dQw4w9WgXcQ', 'Only the video id is stored');
select throws_ok(
  $$select public.save_recording(null, '46000000-0000-4000-8000-00000000000a', '45000000-0000-4000-8000-00000000000a',
      null, 'Bad', 'https://drive.google.com/file/d/abc')$$,
  '23514', null, 'Other links are refused'
);
select throws_ok(
  $$select public.save_recording(null, '46000000-0000-4000-8000-00000000000a', '45000000-0000-4000-8000-00000000000a',
      '48000000-0000-4000-8000-000000000011', 'Wrong lecture', 'dQw4w9WgXcQ')$$,
  '23514', null, 'The lecture must be of the same batch and subject'
);
select throws_ok(
  $$select public.save_class_note('48000000-0000-4000-8000-000000000022', 'Tomorrow', null)$$,
  '23514', null, 'No class note before the lecture starts'
);
select throws_ok(
  $$select public.save_class_note('48000000-0000-4000-8000-000000000021', '  ', null)$$,
  '23514', null, 'A class note needs text or a file'
);
select lives_ok(
  $$select public.save_class_note('48000000-0000-4000-8000-000000000021', 'Covered 1.1 to 1.3', null)$$,
  'The teacher writes the class note'
);
select lives_ok(
  $$select public.save_class_note('48000000-0000-4000-8000-000000000021', 'Covered 1.1 to 1.4',
      '49000000-0000-4000-8000-000000000004')$$,
  'and changes it, adding a photo'
);
select is(
  (select count(*)::int from public.class_notes where body = 'Covered 1.1 to 1.4' and file_id is not null),
  1, 'One class note per lecture'
);
select results_eq(
  $$select subject_name, notes, recordings, class_notes, can_post from public.content_subjects()$$,
  $$values ('Maths A'::text, 1, 1, 1, true)$$,
  'The teacher sees their batch and subject with counts'
);
select is((select count(*)::int from public.content_list('46000000-0000-4000-8000-00000000000a', '45000000-0000-4000-8000-00000000000a') where can_edit), 3,
  'The teacher may change all three');
select is(
  (select count(*)::int from public.files where id = '49000000-0000-4000-8000-000000000002'),
  1, 'The teacher sees their own unattached upload'
);

-- A student of the batch reads.
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000005"}', true);
select is(
  (select array_agg(kind order by kind) from public.content_list('46000000-0000-4000-8000-00000000000a', '45000000-0000-4000-8000-00000000000a') where not can_edit),
  array['class_note', 'note', 'recording'], 'The student reads everything, changes nothing'
);
select is(
  (select author_name from public.content_list('46000000-0000-4000-8000-00000000000a', '45000000-0000-4000-8000-00000000000a') where kind = 'note'),
  'Test Teacher', 'with the teacher''s name'
);
select is((select count(*)::int from public.notes), 1, 'The student reads the note row');
select is(
  (select count(*)::int from public.files where id in ('49000000-0000-4000-8000-000000000001', '49000000-0000-4000-8000-000000000004')),
  2, 'and its files'
);
select is(
  (select count(*)::int from public.files where id = '49000000-0000-4000-8000-000000000002'),
  0, 'but not an unattached upload'
);
select results_eq(
  $$select subject_name, can_post from public.content_subjects()$$,
  $$values ('Maths A'::text, false), ('Science A'::text, false)$$,
  'The student sees the subjects of their batch'
);
select throws_ok(
  $$select public.save_recording(null, '46000000-0000-4000-8000-00000000000a', '45000000-0000-4000-8000-00000000000a',
      null, 'Mine', 'dQw4w9WgXcQ')$$,
  '42501', null, 'Students cannot post'
);
select throws_ok(
  $$select public.delete_content('note', (select id from public.notes))$$,
  '42501', null, 'or delete'
);

-- Another branch's student and an unassigned teacher see nothing.
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000008"}', true);
select is(
  (select count(*)::int from public.content_list('46000000-0000-4000-8000-00000000000a', '45000000-0000-4000-8000-00000000000a'))
  + (select count(*)::int from public.notes) + (select count(*)::int from public.recordings)
  + (select count(*)::int from public.files where id = '49000000-0000-4000-8000-000000000001'),
  0, 'A student of another batch sees nothing'
);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000007"}', true);
select is(
  (select count(*)::int from public.notes) + (select count(*)::int from public.class_notes),
  0, 'A teacher not assigned to the batch sees nothing'
);
select throws_ok(
  $$select public.delete_content('recording', (select id from public.recordings limit 1))$$,
  '42501', null, 'and cannot delete'
);

-- Admins.
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000003"}', true);
select is(
  (select count(*)::int from public.content_subjects('20000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000001')),
  0, 'An Admin of another branch sees no subjects there'
);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002"}', true);
select results_eq(
  $$select batch_name, subject_name, can_post from public.content_subjects('20000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000001')$$,
  $$values ('Batch A'::text, 'Maths A'::text, true), ('Batch A'::text, 'Science A'::text, true), ('Batch A2'::text, 'Maths A'::text, true)$$,
  'An Academics Admin sees every batch and subject of the branch'
);
select lives_ok(
  $$select public.save_note((select id from public.notes), null, null, 'Chapter 1 (corrected)', null, '49000000-0000-4000-8000-000000000001')$$,
  'and may correct a teacher''s note'
);
select throws_ok(
  $$select public.save_note(null, '46000000-0000-4000-8000-0000000000a0', '45000000-0000-4000-8000-00000000000a',
      'Old', null, '49000000-0000-4000-8000-000000000005')$$,
  '23514', null, 'Past years are read-only'
);

-- The teacher replaces the file and deletes the recording.
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000004"}', true);
select lives_ok(
  $$select public.save_note((select id from public.notes), null, null, 'Chapter 1', null, '49000000-0000-4000-8000-000000000002')$$,
  'The teacher replaces the file'
);
select lives_ok(
  $$select public.delete_content('recording', (select id from public.recordings))$$,
  'and deletes the recording'
);
reset role;
select is(
  (select array_agg(deleted_at is not null order by id) from public.files
   where id in ('49000000-0000-4000-8000-000000000001', '49000000-0000-4000-8000-000000000002')),
  array[true, false], 'The replaced file is deleted'
);
select is((select count(*)::int from public.recordings where deleted_at is not null), 1, 'Deleting is soft');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000005"}', true);
select is(
  (select array_agg(kind order by kind) from public.content_list('46000000-0000-4000-8000-00000000000a', '45000000-0000-4000-8000-00000000000a')),
  array['class_note', 'note'], 'The student no longer sees the recording'
);
select is(
  (select count(*)::int from public.files where id = '49000000-0000-4000-8000-000000000001'),
  0, 'nor the replaced file'
);
reset role;
select is(
  (select count(*)::int from public.audit_log where table_name in ('notes', 'recordings', 'class_notes')
     and actor_id = '10000000-0000-4000-8000-000000000004'),
  6, 'Changes are audited'
);

select * from finish();
rollback;
