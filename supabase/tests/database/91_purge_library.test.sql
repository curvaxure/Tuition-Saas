-- Closed-centre purge and the teacher library (20261226000100).
begin;
create extension if not exists pgtap with schema extensions;
select plan(19);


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


-- Unit 23 fixtures. Admin A: Fees and Announcements switches (branch A);
-- Admin B: no switches. Today in branch A: lecture 1 (marked: Test
-- Student present), lecture 2 (not marked). A fee plan for Test Student:
-- installment 1 (1,000.00) ten days overdue, installment 2 later; 300.00
-- paid today. One leave request and one post waiting.
insert into public.admin_permissions (user_id, permission) values
  ('10000000-0000-4000-8000-000000000002', 'announcements');
alter table public.lectures disable trigger user;
alter table public.attendance disable trigger user;
alter table public.fee_plans disable trigger user;
alter table public.fee_installments disable trigger user;
alter table public.payments disable trigger user;
alter table public.leave_requests disable trigger user;
alter table public.announcements disable trigger user;
insert into public.lectures (id, batch_id, subject_id, teacher_id, branch_id, academic_year_id, starts_at, ends_at) values
  ('47000000-0000-4000-8000-000000000001', '46000000-0000-4000-8000-00000000000a',
   '45000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000004',
   '20000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000001',
   public.today_ist()::timestamp at time zone 'Asia/Kolkata',
   (public.today_ist()::timestamp at time zone 'Asia/Kolkata') + interval '1 hour'),
  ('47000000-0000-4000-8000-000000000002', '46000000-0000-4000-8000-0000000000a2',
   '45000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000004',
   '20000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000001',
   (public.today_ist()::timestamp at time zone 'Asia/Kolkata') + interval '1 hour',
   (public.today_ist()::timestamp at time zone 'Asia/Kolkata') + interval '2 hours');
insert into public.attendance (lecture_id, student_id, batch_id, branch_id, academic_year_id, status) values
  ('47000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000005',
   '46000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-00000000000a',
   '40000000-0000-4000-8000-000000000001', 'present');
insert into public.fee_plans (id, student_id, batch_id, branch_id, academic_year_id) values
  ('48000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000005',
   '46000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-00000000000a',
   (select id from public.academic_years where label = '2089-90'));
insert into public.fee_installments (plan_id, student_id, branch_id, academic_year_id, seq, amount_paise, due_on)
  select '48000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000005',
         '20000000-0000-4000-8000-00000000000a', y.id, v.seq, v.amount, v.due
  from public.academic_years y,
       (values (1::smallint, 100000::bigint, public.today_ist() - 10),
               (2::smallint, 50000::bigint, public.today_ist() + 30)) v(seq, amount, due)
  where y.label = '2089-90';
insert into public.payments (plan_id, student_id, branch_id, academic_year_id, amount_paise, mode, paid_on)
  select '48000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000005',
         '20000000-0000-4000-8000-00000000000a', y.id, 30000, 'cash', public.today_ist()
  from public.academic_years y where y.label = '2089-90';
alter table public.lectures enable trigger user;
alter table public.attendance enable trigger user;
alter table public.fee_plans enable trigger user;
alter table public.fee_installments enable trigger user;
alter table public.payments enable trigger user;
alter table public.leave_requests enable trigger user;
alter table public.announcements enable trigger user;

select set_config('test.centre', (select id::text from public.centres where code = 'demo'), true);

-- Library: a current-year batch in branch A that Test Teacher does not
-- teach, with one note; Teacher Two teaches it.
insert into public.batches (id, branch_id, academic_year_id, class_id, board_id, medium_id, shift, name) values
  ('46000000-0000-4000-8000-0000000000c1', '20000000-0000-4000-8000-00000000000a',
   (select id from public.academic_years where is_current), '44000000-0000-4000-8000-00000000000a',
   '41000000-0000-4000-8000-000000000001', '42000000-0000-4000-8000-000000000001', 'morning', 'Batch Lib');
insert into public.batch_subjects (batch_id, subject_id) values
  ('46000000-0000-4000-8000-0000000000c1', '45000000-0000-4000-8000-00000000000a');
insert into public.teacher_assignments (teacher_id, batch_id, subject_id, starts_on) values
  ('10000000-0000-4000-8000-000000000007', '46000000-0000-4000-8000-0000000000c1',
   '45000000-0000-4000-8000-00000000000a', public.today_ist());
insert into public.files (id, branch_id, area, object_key, mime_type, size_bytes, original_name, status, created_by) values
  ('4a000000-0000-4000-8000-0000000000c1', '20000000-0000-4000-8000-00000000000a', 'content',
   'purge-test/lib.pdf', 'application/pdf', 1000, 'Lib.pdf', 'ready', '10000000-0000-4000-8000-000000000007');
insert into public.notes (batch_id, subject_id, branch_id, academic_year_id, title, file_id, created_by) values
  ('46000000-0000-4000-8000-0000000000c1', '45000000-0000-4000-8000-00000000000a',
   '20000000-0000-4000-8000-00000000000a', (select id from public.academic_years where is_current),
   'Library note', '4a000000-0000-4000-8000-0000000000c1', '10000000-0000-4000-8000-000000000007');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000004"}', true);
select results_eq(
  $$ select batch_name, subject_name, notes, recordings from public.library_subjects() $$,
  $$ values ('Batch Lib'::text, 'Maths A'::text, 1, 0) $$,
  'a teacher sees the other batches of their branch, with their notes and recordings'
);
select is((select count(*)::int from public.content_list(
  '46000000-0000-4000-8000-0000000000c1', '45000000-0000-4000-8000-00000000000a') where not can_edit),
  1, 'and reads them without edit rights');
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000007"}', true);
select is((select count(*)::int from public.library_subjects() where batch_name = 'Batch Lib'), 0,
  'a batch they teach is not in their library list');
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000005"}', true);
select is((select count(*)::int from public.library_subjects()), 0, 'students have no library list');
reset role;
insert into public.centre_policies (teacher_content_library) values ('own_subjects');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000004"}', true);
select is((select count(*)::int from public.library_subjects()), 0,
  'with the library limited to own subjects the list is empty');
reset role;
select set_config('request.jwt.claims', '', true);

-- Purge: a second centre that must stay untouched.
insert into public.centres (id, code, name) values
  ('c0000000-0000-4000-8000-0000000000c9', 'stay-classes', 'Stay Classes');
insert into auth.users (id, aud, role, email) values
  ('1c000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'head@stay-classes.login.tuition.test');
insert into public.branches (id, centre_id, code, name) values
  ('2c000000-0000-4000-8000-00000000000c', 'c0000000-0000-4000-8000-0000000000c9', 'MAIN', 'Stay Main');
insert into public.profiles (id, centre_id, role, username, full_name, is_active, must_change_password) values
  ('1c000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-0000000000c9', 'super_admin', 'head', 'Stay Head', true, false);

select throws_ok(
  $$ delete from public.payments where plan_id = '48000000-0000-4000-8000-000000000001' $$,
  '23514', null, 'payments still cannot be deleted outside a purge'
);
select throws_ok($$ select public.purge_centre(current_setting('test.centre')::uuid) $$,
  '23514', null, 'an open centre is not purged');
update public.centres set status = 'closed', delete_after = now() + interval '1 day'
where id = current_setting('test.centre')::uuid;
select throws_ok($$ select public.purge_centre(current_setting('test.centre')::uuid) $$,
  '23514', null, 'nor a closed one before its delete date');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000001"}', true);
select throws_ok($$ select public.purge_due_centres() $$, '42501', null,
  'a signed-in user cannot run the purge');
reset role;
select set_config('request.jwt.claims', '', true);

update public.centres set delete_after = now() - interval '1 minute'
where id = current_setting('test.centre')::uuid;
select is(public.purge_due_centres(), 1, 'the daily job purges the centre past its delete date');

select is(
  (with t as materialized (
     select c.relname::text as name
     from pg_class c
     join pg_attribute a on a.attrelid = c.oid and a.attname = 'centre_id' and not a.attisdropped
     where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
       and c.relname not in ('centres', 'invoices', 'centre_events', 'centre_notes', 'coupon_redemptions'))
   select coalesce(array_agg(t.name order by t.name), '{}')
   from t
   where (xpath('/row/n/text()', query_to_xml(format(
           'select count(*) as n from public.%I where centre_id = %L', t.name,
           current_setting('test.centre')), false, true, '')))[1]::text::int > 0),
  '{}'::text[], 'no row of the centre is left in any table'
);
select is((select count(*)::int from auth.users
           where id in ('10000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000005',
                        '10000000-0000-4000-8000-000000000007')),
  0, 'its sign-ins are gone');
select isnt((select purged_at from public.centres where id = current_setting('test.centre')::uuid), null,
  'the centre row stays, marked purged');
select ok(exists (select 1 from internal.purge_files where object_key = 'purge-test/lib.pdf'),
  'its files wait for R2 deletion');
select is((select count(*)::int from public.profiles where centre_id = 'c0000000-0000-4000-8000-0000000000c9'), 1,
  'the other centre keeps its rows');
select is((select count(*)::int from auth.users where id = '1c000000-0000-4000-8000-000000000001'), 1,
  'and its sign-ins');
select is(public.purge_due_centres(), 0, 'a purged centre is not purged again');

set local role service_role;
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
select cmp_ok(public.finish_purge_files(array(select public.claim_purge_files(500))), '>=', 1,
  'purge-files claims the keys and clears what R2 deleted');
reset role;
select is((select count(*)::int from internal.purge_files), 0, 'nothing is left to delete in R2');

select * from finish();
rollback;
