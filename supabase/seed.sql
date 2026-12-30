-- Local and staging seed only. Never run against a client's production
-- database. Safe to run more than once.
-- For a full demo (3 branches, 3 admins, 5 teachers, 37 students with
-- addresses, timetable, attendance, fees, homework) run seed-demo.sql
-- after this file: npm run db:seed-demo.
--
-- Test sign-ins (all share the test password UJs8tPqxZOlWXuck; staging only):
--   demo.owner26       SuperAdmin
--   priya.kulkarni26   Admin of PUNE, all permission switches on
--   rahul.deshmukh26   Teacher in PUNE and KOTH
--   PUNE26001          Student (enrolment comes in Unit 10)
--   PUNE26002, PUNE26003  Students past the gates (siblings, Unit 06b)
-- Formats: students PUNE26001 (branch, admission year, serial); staff
-- firstname.surnameYY (year of joining). See architecture.md.
-- Internal login addresses are {username}@demo.login.tuition.test (centre code demo); the real
-- app domain is set per client in Unit 04.

-- The demo centre (SaaS tenancy, unit S02). Every row below inherits it.
-- Enterprise (no plan limits, M2) so all the seed data fits.
-- Setup wizard done (the column defaults to 'pending' for new sign-ups).
insert into public.centres (id, code, name, status, plan, kind, owner_name, onboarding_status)
values ('00000000-0000-4000-8000-0000000ce001', 'demo', 'Demo Tuition', 'active', 'enterprise', 'institute', 'Demo Owner', 'done')
on conflict (id) do nothing;

insert into public.org_branding (centre_id) values ('00000000-0000-4000-8000-0000000ce001')
on conflict (centre_id) do nothing;

insert into public.branches (id, code, name, address, phone)
values
  ('00000000-0000-4000-8000-00000000b001', 'PUNE', 'Pune Central', 'FC Road, Pune', '+91 20 1234 5678'),
  ('00000000-0000-4000-8000-00000000b002', 'KOTH', 'Kothrud', 'Karve Road, Pune', '+91 20 8765 4321')
on conflict (id) do nothing;

insert into public.academic_years (id, label, starts_on, ends_on, is_current)
values ('00000000-0000-4000-8000-00000000a001', '2026-27', '2026-06-01', '2027-05-31', true)
on conflict (id) do nothing;

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
)
select
  '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated',
  lower(u.username) || '@demo.login.tuition.test',
  extensions.crypt('UJs8tPqxZOlWXuck', extensions.gen_salt('bf')),
  now(), '{"provider":"email","providers":["email"]}', '{}', now(), now(),
  '', '', '', ''
from (values
  ('00000000-0000-4000-8000-00000000c001'::uuid, 'demo.owner26'),
  ('00000000-0000-4000-8000-00000000c002'::uuid, 'priya.kulkarni26'),
  ('00000000-0000-4000-8000-00000000c003'::uuid, 'rahul.deshmukh26'),
  ('00000000-0000-4000-8000-00000000c004'::uuid, 'PUNE26001')
) as u (id, username)
on conflict (id) do nothing;

insert into auth.identities (
  id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at
)
select
  gen_random_uuid(), u.id, u.id::text, 'email',
  jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
  now(), now(), now()
from auth.users u
where u.id in (
  '00000000-0000-4000-8000-00000000c001', '00000000-0000-4000-8000-00000000c002',
  '00000000-0000-4000-8000-00000000c003', '00000000-0000-4000-8000-00000000c004'
)
on conflict (provider_id, provider) do nothing;

insert into public.profiles (id, role, username, full_name, must_change_password)
values
  ('00000000-0000-4000-8000-00000000c001', 'super_admin', 'demo.owner26', 'Demo Owner', false),
  ('00000000-0000-4000-8000-00000000c002', 'admin', 'priya.kulkarni26', 'Priya Kulkarni', false),
  ('00000000-0000-4000-8000-00000000c003', 'teacher', 'rahul.deshmukh26', 'Rahul Deshmukh', false),
  ('00000000-0000-4000-8000-00000000c004', 'student', 'PUNE26001', 'Aarav Shah', true)
on conflict (id) do nothing;

insert into public.staff_branches (user_id, branch_id)
values
  ('00000000-0000-4000-8000-00000000c002', '00000000-0000-4000-8000-00000000b001'),
  ('00000000-0000-4000-8000-00000000c003', '00000000-0000-4000-8000-00000000b001'),
  ('00000000-0000-4000-8000-00000000c003', '00000000-0000-4000-8000-00000000b002')
on conflict do nothing;

insert into public.admin_permissions (user_id, permission)
select '00000000-0000-4000-8000-00000000c002', p
from unnest(array[
  'fees', 'teacher_pay', 'accounts', 'academics', 'enquiries', 'reports', 'announcements'
]) as p
on conflict do nothing;

insert into public.app_settings (key, value)
values
  ('min_app_version', '"0.0.0"'),
  ('features', '{"quizzes": true, "doubtForum": true, "enquiries": true, "teacherPay": true, "selfAbsence": true, "offlineAttendance": false}')
on conflict (centre_id, key) do nothing;

-- Organisation setup (Unit 07): sample boards, mediums, rooms, classes,
-- subjects, batches, holidays, fees and branding for 2026-27.
insert into public.boards (id, name)
values
  ('00000000-0000-4000-8000-00000000d001', 'CBSE'),
  ('00000000-0000-4000-8000-00000000d002', 'Maharashtra State Board')
on conflict (id) do nothing;

insert into public.mediums (id, name)
values
  ('00000000-0000-4000-8000-00000000d101', 'English'),
  ('00000000-0000-4000-8000-00000000d102', 'Semi-English'),
  ('00000000-0000-4000-8000-00000000d103', 'Marathi')
on conflict (id) do nothing;

insert into public.rooms (id, branch_id, name, capacity)
values
  ('00000000-0000-4000-8000-00000000d201', '00000000-0000-4000-8000-00000000b001', 'Room 1', 40),
  ('00000000-0000-4000-8000-00000000d202', '00000000-0000-4000-8000-00000000b001', 'Room 2', 25),
  ('00000000-0000-4000-8000-00000000d203', '00000000-0000-4000-8000-00000000b002', 'Hall', 60)
on conflict (id) do nothing;

insert into public.classes (id, branch_id, name, sort_order)
values
  ('00000000-0000-4000-8000-00000000d301', '00000000-0000-4000-8000-00000000b001', 'Class 9', 9),
  ('00000000-0000-4000-8000-00000000d302', '00000000-0000-4000-8000-00000000b001', 'Class 10', 10),
  ('00000000-0000-4000-8000-00000000d303', '00000000-0000-4000-8000-00000000b002', 'Class 10', 10)
on conflict (id) do nothing;

insert into public.subjects (id, branch_id, name)
values
  ('00000000-0000-4000-8000-00000000d401', '00000000-0000-4000-8000-00000000b001', 'Mathematics'),
  ('00000000-0000-4000-8000-00000000d402', '00000000-0000-4000-8000-00000000b001', 'Science'),
  ('00000000-0000-4000-8000-00000000d403', '00000000-0000-4000-8000-00000000b001', 'English'),
  ('00000000-0000-4000-8000-00000000d404', '00000000-0000-4000-8000-00000000b002', 'Mathematics')
on conflict (id) do nothing;

insert into public.batches (id, branch_id, academic_year_id, class_id, board_id, medium_id, shift, name)
values
  ('00000000-0000-4000-8000-00000000d501', '00000000-0000-4000-8000-00000000b001',
   '00000000-0000-4000-8000-00000000a001', '00000000-0000-4000-8000-00000000d302',
   '00000000-0000-4000-8000-00000000d001', '00000000-0000-4000-8000-00000000d101',
   'morning', '10 CBSE Morning'),
  ('00000000-0000-4000-8000-00000000d502', '00000000-0000-4000-8000-00000000b001',
   '00000000-0000-4000-8000-00000000a001', '00000000-0000-4000-8000-00000000d301',
   '00000000-0000-4000-8000-00000000d002', '00000000-0000-4000-8000-00000000d102',
   'evening', '9 State Evening'),
  ('00000000-0000-4000-8000-00000000d503', '00000000-0000-4000-8000-00000000b002',
   '00000000-0000-4000-8000-00000000a001', '00000000-0000-4000-8000-00000000d303',
   '00000000-0000-4000-8000-00000000d001', '00000000-0000-4000-8000-00000000d101',
   'evening', '10 CBSE Evening')
on conflict (id) do nothing;

insert into public.batch_subjects (batch_id, subject_id)
values
  ('00000000-0000-4000-8000-00000000d501', '00000000-0000-4000-8000-00000000d401'),
  ('00000000-0000-4000-8000-00000000d501', '00000000-0000-4000-8000-00000000d402'),
  ('00000000-0000-4000-8000-00000000d501', '00000000-0000-4000-8000-00000000d403'),
  ('00000000-0000-4000-8000-00000000d502', '00000000-0000-4000-8000-00000000d401'),
  ('00000000-0000-4000-8000-00000000d502', '00000000-0000-4000-8000-00000000d402'),
  ('00000000-0000-4000-8000-00000000d503', '00000000-0000-4000-8000-00000000d404')
on conflict do nothing;

-- Class 9 gets the long Diwali break, Class 10 a short one.
insert into public.batch_holidays (batch_id, starts_on, ends_on, reason)
values
  ('00000000-0000-4000-8000-00000000d501', '2026-11-08', '2026-11-10', 'Diwali break'),
  ('00000000-0000-4000-8000-00000000d502', '2026-11-02', '2026-11-15', 'Diwali break')
on conflict do nothing;

insert into public.batch_fees (
  batch_id, installment_1_paise, installment_1_due_on, installment_2_paise, installment_2_due_on
)
values
  ('00000000-0000-4000-8000-00000000d501', 2500000, '2026-06-15', 2000000, '2026-11-15'),
  ('00000000-0000-4000-8000-00000000d502', 1800000, '2026-06-15', 1500000, '2026-11-15'),
  ('00000000-0000-4000-8000-00000000d503', 2400000, '2026-06-15', 1900000, '2026-11-15')
on conflict do nothing;

insert into public.branding (branch_id, receipt_footer)
values
  ('00000000-0000-4000-8000-00000000b001', 'Fees once paid are not refundable except as per the centre''s refund policy.'),
  ('00000000-0000-4000-8000-00000000b002', 'Fees once paid are not refundable except as per the centre''s refund policy.')
on conflict do nothing;

-- Sibling switch (Unit 06b): two more students, past both first-login
-- gates (password set, parent's in-app consent to the current policy), so
-- several children can be signed in on one device for testing.
--   PUNE26002  Diya Shah      PUNE26003  Ishaan Shah
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
)
select
  '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated',
  lower(u.username) || '@demo.login.tuition.test',
  extensions.crypt('UJs8tPqxZOlWXuck', extensions.gen_salt('bf')),
  now(), '{"provider":"email","providers":["email"]}', '{}', now(), now(),
  '', '', '', ''
from (values
  ('00000000-0000-4000-8000-00000000c005'::uuid, 'PUNE26002'),
  ('00000000-0000-4000-8000-00000000c006'::uuid, 'PUNE26003')
) as u (id, username)
on conflict (id) do nothing;

insert into auth.identities (
  id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at
)
select
  gen_random_uuid(), u.id, u.id::text, 'email',
  jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
  now(), now(), now()
from auth.users u
where u.id in ('00000000-0000-4000-8000-00000000c005', '00000000-0000-4000-8000-00000000c006')
on conflict (provider_id, provider) do nothing;

insert into public.profiles (id, role, username, full_name, must_change_password)
values
  ('00000000-0000-4000-8000-00000000c005', 'student', 'PUNE26002', 'Diya Shah', false),
  ('00000000-0000-4000-8000-00000000c006', 'student', 'PUNE26003', 'Ishaan Shah', false)
on conflict (id) do nothing;

insert into public.consents (student_id, policy_version_id, method, given_by_name, relation, device)
select s.id, v.id, 'app', 'Meera Shah', 'mother', 'seed'
from public.policy_versions v
cross join (values
  ('00000000-0000-4000-8000-00000000c005'::uuid),
  ('00000000-0000-4000-8000-00000000c006'::uuid)
) as s (id)
where v.is_current
on conflict do nothing;

-- Accounts (Unit 10): the seed students' records and enrolments in
-- Pune Central, 2026-27; the next admission there gets PUNE26004.
insert into public.students (id, branch_id, admission_no, parent_name, parent_phone, parent_email, school_name)
values
  ('00000000-0000-4000-8000-00000000c004', '00000000-0000-4000-8000-00000000b001', 'PUNE26001',
   'Neha Shah', '+91 98200 00001', 'neha.shah@example.com', 'Model School'),
  ('00000000-0000-4000-8000-00000000c005', '00000000-0000-4000-8000-00000000b001', 'PUNE26002',
   'Meera Shah', '+91 98200 00002', 'meera.shah@example.com', 'City School'),
  ('00000000-0000-4000-8000-00000000c006', '00000000-0000-4000-8000-00000000b001', 'PUNE26003',
   'Meera Shah', '+91 98200 00002', 'meera.shah@example.com', 'City School')
on conflict (id) do nothing;

insert into public.enrolments (student_id, batch_id, starts_on)
select s.id, s.batch_id, '2026-06-01'
from (values
  ('00000000-0000-4000-8000-00000000c004'::uuid, '00000000-0000-4000-8000-00000000d502'::uuid),
  ('00000000-0000-4000-8000-00000000c005'::uuid, '00000000-0000-4000-8000-00000000d501'::uuid),
  ('00000000-0000-4000-8000-00000000c006'::uuid, '00000000-0000-4000-8000-00000000d502'::uuid)
) as s (id, batch_id)
where not exists (select 1 from public.enrolments e where e.student_id = s.id and e.status = 'active');

insert into public.admission_counters (branch_id, year_2, last_serial)
values ('00000000-0000-4000-8000-00000000b001', 26, 3)
on conflict (branch_id, year_2) do update
  set last_serial = greatest(public.admission_counters.last_serial, excluded.last_serial);

-- Teacher pay and subjects for the seed teacher.
insert into public.teachers (id, pay_model, rate_paise)
values ('00000000-0000-4000-8000-00000000c003', 'per_lecture', 60000)
on conflict (id) do nothing;
insert into public.teacher_subjects (teacher_id, subject_id)
values
  ('00000000-0000-4000-8000-00000000c003', '00000000-0000-4000-8000-00000000d401'),
  ('00000000-0000-4000-8000-00000000c003', '00000000-0000-4000-8000-00000000d404')
on conflict do nothing;
