-- Centre sign up and sign-in lookups (unit S03).
begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

insert into auth.users (id, aud, role, email) values
  ('9a000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'asha@example.com'),
  ('9a000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'second@example.com');

select ok(public.centre_code_available('asha-classes'), 'a new code is free');
select ok(not public.centre_code_available('www'), 'reserved codes are refused');
select ok(not public.centre_code_available('ab'), 'codes need 3 characters');
select ok(not public.centre_code_available('bad--code'), 'no double dashes');

select isnt(
  public.create_centre('9a000000-0000-4000-8000-000000000001', 'asha-classes', 'Asha Classes',
                       'solo', 'Asha Patil', 'Pune'),
  null, 'create_centre makes a centre'
);
select is((select status from public.centres where code = 'asha-classes'), 'trial', 'it starts on the trial');
select is(
  (select role || '/' || username || '/' || must_change_password::text from public.profiles
   where id = '9a000000-0000-4000-8000-000000000001'),
  'super_admin/owner/true', 'the owner is its Centre head and sets a password next'
);
select is(
  (select count(*)::int from public.academic_years y join public.centres c on c.id = y.centre_id
   where c.code = 'asha-classes' and y.is_current),
  1, 'it has a current academic year'
);
select throws_ok(
  $$ select public.create_centre('9a000000-0000-4000-8000-000000000002', 'asha-classes', 'Copy',
                                 'institute', 'Someone') $$,
  '23505', null, 'a taken code is refused'
);
select throws_ok(
  $$ select public.create_centre('9a000000-0000-4000-8000-000000000001', 'other-place', 'Again',
                                 'institute', 'Asha') $$,
  '23505', null, 'one login makes one centre'
);
select is((select name from public.centre_public('ASHA-Classes')), 'Asha Classes',
  'the sign-in lookup ignores case');

set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"9a000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
select throws_ok(
  $$ select public.create_centre('9a000000-0000-4000-8000-000000000002', 'from-app', 'X', 'solo', 'Y') $$,
  '42501', null, 'only the backend makes centres'
);
reset role;

select * from finish();
rollback;
