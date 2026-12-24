-- Unit 23a: dashboards (today per branch, monthly snapshots, trends).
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
insert into public.leave_requests (student_id, batch_id, branch_id, academic_year_id, from_date, to_date, reason) values
  ('10000000-0000-4000-8000-000000000005', '46000000-0000-4000-8000-00000000000a',
   '20000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000001',
   public.today_ist() + 1, public.today_ist() + 1, 'Family function');
insert into public.announcements (branch_id, batch_id, audience_role, academic_year_id, title, body, status, created_by) values
  ('20000000-0000-4000-8000-00000000000a', '46000000-0000-4000-8000-00000000000a', 'students',
   '40000000-0000-4000-8000-000000000001', 'Waiting', 'Body', 'pending',
   '10000000-0000-4000-8000-000000000004');
-- end Unit 23 fixtures

-- Snapshots run as the database (pg_cron).
select ok(public.snapshot_month(public.today_ist()) >= 2, 'a snapshot writes a row per branch');
select results_eq(
  $$ select students, attendance_pct, collected_paise, pending_paise from public.monthly_stats
     where branch_id = '20000000-0000-4000-8000-00000000000a'
       and month = date_trunc('month', public.today_ist())::date $$,
  $$ values (1, 100.0::numeric, 30000::bigint, 70000::bigint) $$,
  'this month: students, attendance, collected and dues'
);
insert into public.monthly_stats (branch_id, month, students, collected_paise, pending_paise) values
  ('20000000-0000-4000-8000-00000000000a', (date_trunc('month', public.today_ist()) - interval '3 months')::date, 9, 999, 5);
do $$ begin perform public.snapshot_month((date_trunc('month', public.today_ist()) - interval '3 months')::date); end $$;
select results_eq(
  $$ select collected_paise, pending_paise from public.monthly_stats
     where branch_id = '20000000-0000-4000-8000-00000000000a'
       and month = (date_trunc('month', public.today_ist()) - interval '3 months')::date $$,
  $$ values (0::bigint, 5::bigint) $$,
  'an old month is recomputed but keeps the dues it had'
);
select is(public.snapshot_month((date_trunc('month', public.today_ist()) + interval '1 month')::date), 0,
  'a month that has not started is not written');
select ok(exists (select 1 from cron.job where jobname = 'snapshot-monthly-stats'), 'the nightly job is scheduled');

-- Admin A (Fees and Announcements switches).
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002"}', true);
select results_eq(
  $$ select branch_id, students, lectures_today, lectures_marked, attendance_today from public.dashboard_overview() $$,
  $$ values ('20000000-0000-4000-8000-00000000000a'::uuid, 1, 2, 1, 100.0::numeric) $$,
  'an Admin sees their own branch only, with students, lectures and attendance today'
);
select results_eq(
  $$ select lectures_unmarked from public.dashboard_overview() $$,
  $$ select case when now() > (public.today_ist()::timestamp at time zone 'Asia/Kolkata') + interval '2 hours'
                 then 1 else 0 end $$,
  'lectures that ended without attendance are counted'
);
select results_eq(
  $$ select collected_month_paise, dues_paise, overdue_students, open_leave, posts_waiting
     from public.dashboard_overview() $$,
  $$ values (30000::bigint, 70000::bigint, 1, 1, 1) $$,
  'with the switches: collected this month, dues, overdue students, leave and posts waiting'
);
select is_empty(
  $$ select 1 from public.dashboard_overview('20000000-0000-4000-8000-00000000000b') $$,
  'an Admin cannot ask for another branch'
);
select results_eq(
  $$ select collected_paise, pending_paise from public.dashboard_trend(null, 'month')
     where period_start = date_trunc('month', public.today_ist())::date $$,
  $$ values (30000::bigint, 70000::bigint) $$,
  'month trend: this month from the snapshot'
);
select ok(
  (select count(*) from public.dashboard_trend(null, 'month')) between 1 and 7,
  'month trend: at most the last 7 months'
);
select ok(
  (select count(*) from public.dashboard_trend(null, 'year')
   where collected_paise >= 30000) >= 1,
  'year trend: the academic year with this month'
);
select throws_ok($$ select * from public.dashboard_trend(null, 'week') $$, '22023', null,
  'only month and year trends');
select throws_ok($$ select public.stat_pending('20000000-0000-4000-8000-00000000000a') $$, '42501', null,
  'the building blocks are not callable from the app');
select throws_ok($$ select * from public.monthly_stats $$, '42501', null,
  'the snapshot table is not readable directly');
select throws_ok($$ select public.snapshot_stats() $$, '42501', null,
  'snapshots cannot be run from the app');

-- Admin B (no switches).
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000003"}', true);
select results_eq(
  $$ select branch_id, collected_month_paise, dues_paise, overdue_students, posts_waiting
     from public.dashboard_overview() $$,
  $$ values ('20000000-0000-4000-8000-00000000000b'::uuid, null::bigint, null::bigint, null::int, null::int) $$,
  'without the switches: no fee numbers and no posts waiting'
);
select results_eq(
  $$ select count(*)::int from public.dashboard_trend(null, 'month') where collected_paise is not null $$,
  $$ values (0) $$,
  'without the Fees switch the trend has no money'
);

-- SuperAdmin: every branch.
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000001"}', true);
select results_eq(
  $$ select branch_id, dues_paise from public.dashboard_overview()
     where branch_id in ('20000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-00000000000b')
     order by branch_name $$,
  $$ values ('20000000-0000-4000-8000-00000000000a'::uuid, 70000::bigint),
            ('20000000-0000-4000-8000-00000000000b'::uuid, 0::bigint) $$,
  'the SuperAdmin sees every branch with fee numbers'
);
select results_eq(
  $$ select count(*)::int from public.dashboard_overview('20000000-0000-4000-8000-00000000000b') $$,
  $$ values (1) $$,
  'the SuperAdmin can ask for one branch'
);
select ok(
  (select count(distinct branch_id) from public.dashboard_trend(null, 'month')
   where branch_id in ('20000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-00000000000b')) = 2,
  'the SuperAdmin trend has every branch'
);

-- Teacher and student.
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000004"}', true);
select throws_ok($$ select * from public.dashboard_overview() $$, '42501', null, 'teachers have no dashboard');
select throws_ok($$ select * from public.dashboard_trend() $$, '42501', null, 'teachers have no trends');
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000005"}', true);
select throws_ok($$ select * from public.dashboard_overview() $$, '42501', null, 'students have no dashboard');
reset role;

select * from finish();
rollback;
