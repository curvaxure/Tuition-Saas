-- Unit 10 (part 1): accounts. Students, teachers, enrolments and data
-- requests; who may create, rename, deactivate, delete and restore whom;
-- admission numbers; anonymisation after 30 days.
begin;
create extension if not exists pgtap with schema extensions;
select plan(52);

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

-- Signed out
set local role anon;
select throws_ok(
  $$ select public.username_available('anyone') $$,
  '42501', null, 'anon cannot check usernames'
);
reset role;

-- SuperAdmin
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000001"}', true);
select is(public.username_available('T-ADA'), false, 'A taken username is taken ignoring case');
select is(public.username_available('fresh.name'), true, 'A free username is available');
select is(public.username_available('a'), false, 'A username in the wrong format is not available');
select is(
  public.create_account_rows(
    '10000000-0000-4000-8000-000000000021', 'admin', 'New.Admin', 'New Admin',
    array['20000000-0000-4000-8000-00000000000b']::uuid[], '{"permissions": ["fees", "accounts"]}'
  ) ->> 'user_id',
  '10000000-0000-4000-8000-000000000021', 'SuperAdmin creates an Admin'
);
select results_eq(
  $$ select p.username, p.must_change_password,
       (select count(*) from public.admin_permissions ap where ap.user_id = p.id),
       (select array_agg(sb.branch_id) from public.staff_branches sb where sb.user_id = p.id)
     from public.profiles p where p.id = '10000000-0000-4000-8000-000000000021' $$,
  $$ values ('New.Admin', true, 2::bigint, array['20000000-0000-4000-8000-00000000000b'::uuid]) $$,
  'The Admin keeps the typed username, must change the password, has two switches and branch B'
);
select is(
  public.can_manage_person('10000000-0000-4000-8000-000000000003', 'delete'), true,
  'SuperAdmin manages Admins'
);
select is(
  public.can_manage_person('10000000-0000-4000-8000-000000000001', 'edit'), false,
  'Nobody manages themselves here'
);
reset role;

-- Admin A (Accounts switch, branch A)
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002"}', true);
select throws_ok(
  $$ select public.create_account_rows('10000000-0000-4000-8000-000000000022', 'admin', 'sneaky.admin',
       'Sneaky', array['20000000-0000-4000-8000-00000000000a']::uuid[], '{}') $$,
  '42501', null, 'An Admin cannot create Admins'
);
select is(
  public.create_account_rows(
    '10000000-0000-4000-8000-000000000023', 'student', 'Riya.S', 'Riya Sharma',
    array['20000000-0000-4000-8000-00000000000a']::uuid[],
    '{"batch_id": "46000000-0000-4000-8000-00000000000a", "parent_name": "Meera Sharma",
      "parent_phone": "+91 98765 43210", "parent_email": "Meera@Example.com", "school_name": "City School",
      "paper_consent": {"given_by_name": "Meera Sharma", "relation": "mother", "form_no": "F-12"}}'
  ) ->> 'admission_no',
  'TSTA88001', 'Admin A admits a student; the admission number is branch code, year, serial'
);
select is(
  public.create_account_rows(
    '10000000-0000-4000-8000-000000000024', 'student', 'kabir.m', 'Kabir Mehta',
    array['20000000-0000-4000-8000-00000000000a']::uuid[],
    '{"batch_id": "46000000-0000-4000-8000-0000000000a2"}'
  ) ->> 'admission_no',
  'TSTA88002', 'The next admission in the branch and year gets the next serial'
);
select results_eq(
  $$ select s.branch_id, s.parent_email, e.batch_id, e.status
     from public.students s join public.enrolments e on e.student_id = s.id
     where s.id = '10000000-0000-4000-8000-000000000023' $$,
  $$ values ('20000000-0000-4000-8000-00000000000a'::uuid, 'meera@example.com',
             '46000000-0000-4000-8000-00000000000a'::uuid, 'active') $$,
  'The student is in branch A with an active enrolment in the batch'
);
reset role;
select results_eq(
  $$ select method, paper_form_no, recorded_by from public.consents
     where student_id = '10000000-0000-4000-8000-000000000023' $$,
  $$ values ('paper', 'F-12', '10000000-0000-4000-8000-000000000002'::uuid) $$,
  'Paper consent is recorded with the form number and the Admin'
);
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002"}', true);
select throws_ok(
  $$ select public.create_account_rows('10000000-0000-4000-8000-000000000027', 'student', 'stu.b', 'Student B',
       array['20000000-0000-4000-8000-00000000000b']::uuid[], '{"batch_id": "46000000-0000-4000-8000-00000000000b"}') $$,
  '42501', null, 'Admin A cannot admit a student to branch B'
);
select throws_ok(
  $$ select public.create_account_rows('10000000-0000-4000-8000-000000000027', 'student', 'stu.b', 'Student B',
       array['20000000-0000-4000-8000-00000000000a']::uuid[], '{"batch_id": "46000000-0000-4000-8000-00000000000b"}') $$,
  '23514', null, 'The batch must be in the student''s branch'
);
select is(
  public.create_account_rows(
    '10000000-0000-4000-8000-000000000025', 'teacher', 'new.teacher', 'New Teacher',
    array['20000000-0000-4000-8000-00000000000a']::uuid[],
    '{"pay_model": "per_hour", "rate_paise": 50000, "subject_ids": ["45000000-0000-4000-8000-00000000000a"],
      "contact_email": "teacher@example.com"}'
  ) ->> 'user_id',
  '10000000-0000-4000-8000-000000000025', 'Admin A creates a teacher in branch A'
);
select results_eq(
  $$ select t.pay_model, t.rate_paise, (select count(*) from public.teacher_subjects ts where ts.teacher_id = t.id)
     from public.teachers t where t.id = '10000000-0000-4000-8000-000000000025' $$,
  $$ values ('per_hour', 50000::bigint, 1::bigint) $$,
  'The teacher has the pay model, rate and subject'
);
select throws_ok(
  $$ select public.create_account_rows('10000000-0000-4000-8000-000000000028', 'teacher', 'tch.b', 'Teacher B',
       array['20000000-0000-4000-8000-00000000000a']::uuid[], '{"subject_ids": ["45000000-0000-4000-8000-00000000000b"]}') $$,
  '23514', null, 'A teacher''s subjects come from the teacher''s branches'
);
select throws_ok(
  $$ select public.create_account_rows('10000000-0000-4000-8000-000000000026', 'student', 'someone.else', 'X',
       array['20000000-0000-4000-8000-00000000000a']::uuid[], '{"batch_id": "46000000-0000-4000-8000-00000000000a"}') $$,
  'P0002', null, 'The login must have been made for this username'
);
select throws_ok(
  $$ select public.create_account_rows('10000000-0000-4000-8000-000000000023', 'student', 'riya.s', 'Again',
       array['20000000-0000-4000-8000-00000000000a']::uuid[], '{"batch_id": "46000000-0000-4000-8000-00000000000a"}') $$,
  'P0002', null, 'A login that already has a profile cannot be used again'
);
select is(public.username_available('riya.s'), false, 'The new username is now taken');
select is(
  public.can_manage_person('10000000-0000-4000-8000-000000000007', 'reset'), true,
  'Admin A can reset the password of a teacher who also works in branch A'
);
select is(
  public.can_manage_person('10000000-0000-4000-8000-000000000007', 'edit'), false,
  'but cannot rename, change or deactivate them: they also work in another branch'
);
select is(
  public.can_manage_person('10000000-0000-4000-8000-000000000003', 'edit'), false,
  'Admin A cannot manage another Admin'
);
select is(
  public.can_manage_person('10000000-0000-4000-8000-000000000008', 'edit'), false,
  'Admin A cannot manage a student of branch B'
);
select throws_ok(
  $$ select public.delete_person('10000000-0000-4000-8000-000000000007') $$,
  '42501', null, 'delete_person refuses a teacher of two branches'
);
select lives_ok(
  $$ select public.delete_person('10000000-0000-4000-8000-000000000023') $$,
  'Admin A deletes a student of the branch'
);
select is(
  (select count(*) from public.profiles where id = '10000000-0000-4000-8000-000000000023' and deleted_at is not null),
  1::bigint, 'With the Accounts switch the deleted student stays visible for undo'
);
select lives_ok(
  $$ select public.restore_person('10000000-0000-4000-8000-000000000023') $$,
  'Admin A restores the student within 30 days'
);
select lives_ok(
  $$ select public.set_person_active('10000000-0000-4000-8000-000000000023', false) $$,
  'Admin A deactivates the student'
);
select lives_ok(
  $$ select public.require_password_change('10000000-0000-4000-8000-000000000023') $$,
  'Admin A can make the student change the password'
);
select lives_ok(
  $$ select public.rename_person('10000000-0000-4000-8000-000000000023', 'riya.k') $$,
  'Admin A changes the username'
);
select throws_ok(
  $$ select public.rename_person('10000000-0000-4000-8000-000000000023', 'T-ADA') $$,
  '23505', null, 'A username taken ignoring case is refused'
);
select results_eq(
  $$ select username, is_active, must_change_password from public.profiles
     where id = '10000000-0000-4000-8000-000000000023' $$,
  $$ values ('riya.k', false, true) $$,
  'Rename, deactivate and password change are stored'
);
select lives_ok(
  $$ update public.students set parent_phone = '+91 90000 00000'
     where id = '10000000-0000-4000-8000-000000000023' $$,
  'Admin A edits a student''s details'
);
select throws_ok(
  $$ update public.students set admission_no = 'TSTA88999'
     where id = '10000000-0000-4000-8000-000000000023' $$,
  '42501', null, 'Nobody edits an admission number'
);
select is(
  (select count(*) from public.students where id = '10000000-0000-4000-8000-000000000008'),
  0::bigint, 'Admin A does not see students of branch B'
);
insert into public.data_requests (student_id, kind, requested_by)
  values ('10000000-0000-4000-8000-000000000023', 'export', 'Meera Sharma');
select is(
  (select branch_id from public.data_requests where student_id = '10000000-0000-4000-8000-000000000023'),
  '20000000-0000-4000-8000-00000000000a'::uuid, 'A data request takes the student''s branch'
);
select throws_ok(
  $$ insert into public.enrolments (student_id, batch_id)
     values ('10000000-0000-4000-8000-000000000024', '46000000-0000-4000-8000-00000000000a') $$,
  '23505', null, 'A student has one active enrolment at a time'
);
reset role;

-- Admin B (branch B, no switches)
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000003"}', true);
select throws_ok(
  $$ select public.username_available('anyone') $$,
  '42501', null, 'Without the Accounts switch an Admin cannot check usernames'
);
select is(
  public.can_manage_person('10000000-0000-4000-8000-000000000008', 'edit'), false,
  'Without the Accounts switch an Admin manages nobody'
);
select is(
  (select count(*) from public.students where branch_id = '20000000-0000-4000-8000-00000000000a'),
  0::bigint, 'Admin B sees no students of branch A'
);
select is(
  (select count(*) from public.data_requests), 0::bigint,
  'Without the Accounts switch an Admin sees no data requests'
);
reset role;

-- Teacher (branch A)
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000004"}', true);
select is((select count(*) from public.students), 0::bigint, 'Teachers do not read student records');
select ok(
  (select count(*) from public.enrolments where branch_id = '20000000-0000-4000-8000-00000000000a') > 0,
  'Teachers see the enrolments of their branch'
);
select throws_ok(
  $$ select public.create_account_rows('10000000-0000-4000-8000-000000000027', 'student', 'stu.b', 'Student B',
       array['20000000-0000-4000-8000-00000000000a']::uuid[], '{"batch_id": "46000000-0000-4000-8000-00000000000a"}') $$,
  '42501', null, 'Teachers cannot create accounts'
);
reset role;

-- Student (branch A, past the gates)
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000005"}', true);
select results_eq(
  $$ select id from public.students $$,
  $$ values ('10000000-0000-4000-8000-000000000005'::uuid) $$,
  'A student reads only their own student record'
);
select is((select count(*) from public.enrolments), 1::bigint, 'A student sees only their own enrolment');
reset role;

-- Anonymisation (scheduled job, no signed-in user)
update public.profiles set deleted_at = now() - interval '31 days'
  where id = '10000000-0000-4000-8000-000000000024';
select is(public.anonymise_due(), 1, 'People deleted over 30 days ago are anonymised');
select results_eq(
  $$ select p.full_name ~ '^Former student #[0-9]{4}$', p.username ~ '^former-', s.parent_name, s.admission_no,
            (select u.email ~ '^former-' from auth.users u where u.id = p.id)
     from public.profiles p join public.students s on s.id = p.id
     where p.id = '10000000-0000-4000-8000-000000000024' $$,
  $$ values (true, true, null::text, 'TSTA88002', true) $$,
  'Name, username, contacts and login address are replaced; the admission number stays'
);
select is(public.anonymise_due(), 0, 'Anonymising twice changes nothing');
select is(
  (select count(*) from cron.job where jobname = 'anonymise-deleted-people'), 1::bigint,
  'The daily anonymise job is scheduled'
);

select * from finish();
rollback;
