-- SaaS tenancy (unit S02): every centre sees only its own rows, through
-- the API and through SECURITY DEFINER functions.
begin;
create extension if not exists pgtap with schema extensions;
select plan(26);

-- Two centres. The seed's demo centre exists too, so every row names its centre.
insert into public.centres (id, code, name) values
  ('c0000000-0000-4000-8000-00000000000a', 'alpha-classes', 'Alpha Classes'),
  ('c0000000-0000-4000-8000-00000000000b', 'beta-academy', 'Beta Academy');

insert into auth.users (id, aud, role, email) values
  ('1a000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'head@alpha-classes.login.tuition.test'),
  ('1b000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'head@beta-academy.login.tuition.test'),
  ('1b000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'stu@beta-academy.login.tuition.test'),
  ('1f000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'owner@platform.test');

-- Same branch code and same username in both centres: allowed.
insert into public.branches (id, centre_id, code, name) values
  ('2a000000-0000-4000-8000-00000000000a', 'c0000000-0000-4000-8000-00000000000a', 'MAIN', 'Alpha Main'),
  ('2b000000-0000-4000-8000-00000000000b', 'c0000000-0000-4000-8000-00000000000b', 'MAIN', 'Beta Main');
insert into public.academic_years (id, centre_id, label, starts_on, ends_on, is_current) values
  ('3a000000-0000-4000-8000-00000000000a', 'c0000000-0000-4000-8000-00000000000a', '2026-27', '2026-06-01', '2027-05-31', true),
  ('3b000000-0000-4000-8000-00000000000b', 'c0000000-0000-4000-8000-00000000000b', '2026-27', '2026-06-01', '2027-05-31', true);
insert into public.profiles (id, centre_id, role, username, full_name, is_active, must_change_password) values
  ('1a000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-00000000000a', 'super_admin', 'head', 'Alpha Head', true, false),
  ('1b000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-00000000000b', 'super_admin', 'head', 'Beta Head', true, false),
  ('1b000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-00000000000b', 'student', 'stu', 'Beta Student', true, false);
insert into public.platform_staff (user_id, role, full_name) values
  ('1f000000-0000-4000-8000-000000000001', 'owner', 'Platform Owner');

-- A child row inherits its centre from its branch.
insert into public.rooms (id, branch_id, name, capacity) values
  ('4b000000-0000-4000-8000-00000000000b', '2b000000-0000-4000-8000-00000000000b', 'Room 1', 20);

select is(
  (select centre_id from public.rooms where id = '4b000000-0000-4000-8000-00000000000b'),
  'c0000000-0000-4000-8000-00000000000b'::uuid,
  'a room takes the centre of its branch'
);
select throws_ok(
  $$ insert into public.rooms (centre_id, branch_id, name, capacity)
     values ('c0000000-0000-4000-8000-00000000000a', '2b000000-0000-4000-8000-00000000000b', 'Bad', 5) $$,
  '42501', null, 'a row cannot name another centre than its branch'
);
select throws_ok(
  $$ insert into public.branches (id, centre_id, code, name)
     values (gen_random_uuid(), 'c0000000-0000-4000-8000-00000000000a', 'MAIN', 'Dup') $$,
  '23505', null, 'branch codes are unique within a centre'
);
select throws_ok(
  $$ insert into public.academic_years (centre_id, label, starts_on, ends_on, is_current)
     values ('c0000000-0000-4000-8000-00000000000a', '2027-28', '2027-06-01', '2028-05-31', true) $$,
  '23505', null, 'one current year per centre'
);

select ok(public.is_backend(), 'no JWT counts as backend work');

-- Alpha's Centre head.
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"1a000000-0000-4000-8000-000000000001","role":"authenticated"}', true);

select ok(not public.is_backend(), 'a signed-in user is not backend work');
select is(public.my_centre(), 'c0000000-0000-4000-8000-00000000000a'::uuid, 'my_centre is Alpha');
select is(public.my_branches(), array['2a000000-0000-4000-8000-00000000000a'::uuid],
  'a Centre head acts only in their own centre''s branches');
select is((select count(*)::int from public.branches), 1, 'Alpha sees only its branch');
select is((select count(*)::int from public.profiles), 1, 'Alpha sees only its people');
select is((select count(*)::int from public.academic_years), 1, 'Alpha sees only its years');
select is((select count(*)::int from public.rooms), 0, 'Alpha does not see Beta''s room');
select is((select count(*)::int from public.centres), 1, 'Alpha sees only its own centre row');
select is((select count(*)::int from public.platform_staff), 0,
  'centres cannot read the platform team');
select is((select count(*)::int from public.dashboard_overview()), 1,
  'a definer function (dashboard) lists only Alpha''s branch');
select is((select count(*)::int from public.problem_list()), 0, 'problem list has no Beta rows');

-- A branch made by Alpha's head lands in Alpha.
insert into public.branches (code, name) values ('SECO', 'Alpha Second');
reset role;
select is(
  (select centre_id from public.branches where code = 'SECO'),
  'c0000000-0000-4000-8000-00000000000a'::uuid,
  'a branch made by a Centre head belongs to their centre'
);
set local role authenticated;

select throws_ok(
  $$ insert into public.branches (centre_id, code, name)
     values ('c0000000-0000-4000-8000-00000000000b', 'HACK', 'Into Beta') $$,
  '42501', null, 'a Centre head cannot add a branch to another centre'
);
select is_empty(
  $$ update public.branches set name = 'Taken' where id = '2b000000-0000-4000-8000-00000000000b' returning id $$,
  'a Centre head cannot change another centre''s branch'
);

-- Beta's student.
select set_config('request.jwt.claims',
  '{"sub":"1b000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
select is(public.my_centre(), 'c0000000-0000-4000-8000-00000000000b'::uuid, 'my_centre is Beta for its student');
select is((select count(*)::int from public.branches), 0, 'a student sees no branches of Alpha');

-- A platform staff login has no centre and sees no centre rows.
select set_config('request.jwt.claims',
  '{"sub":"1f000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select is(public.my_centre(), null::uuid, 'platform staff have no centre');
select is((select count(*)::int from public.profiles), 0, 'platform staff see no profiles through the API');

reset role;
select set_config('request.jwt.claims', '', true);
select cmp_ok(
  (select count(*)::int from pg_proc p
   where p.pronamespace = 'public'::regnamespace and p.prosecdef
     and p.proowner = 'postgres'::regrole
     and p.oid not in (select pg_catalog.to_regprocedure(c.fn)::oid from internal.cross_centre_functions c)),
  '=', 0, 'every other definer function is owned by app_definer'
);
select cmp_ok(
  (select count(*)::int from pg_proc p
   where p.pronamespace = 'internal'::regnamespace and p.prosecdef
     and p.proowner = 'postgres'::regrole
     and p.oid not in (select pg_catalog.to_regprocedure(c.fn)::oid from internal.cross_centre_functions c)),
  '=', 0, 'every postgres-owned definer function in internal is listed with a reason'
);
-- Every table with centre_id has RLS on and the restrictive centre policy.
select is(
  (select coalesce(array_agg(c.relname::text order by c.relname), '{}')
   from pg_class c
   join pg_attribute a on a.attrelid = c.oid and a.attname = 'centre_id' and not a.attisdropped
   where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
     and (not c.relrowsecurity or not exists (
       select 1 from pg_policy pol
       where pol.polrelid = c.oid and pol.polname = 'centre_isolation' and not pol.polpermissive))),
  '{}'::text[], 'every table with centre_id has RLS and the restrictive centre_isolation policy'
);

select * from finish();
rollback;
