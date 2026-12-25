-- Username check used by student import from Excel (unit M1).
begin;
create extension if not exists pgtap with schema extensions;
select plan(4);

insert into auth.users (id, aud, role, email) values
  ('9c000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'imp1@example.com'),
  ('9c000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'imp2@example.com');

select public.create_centre('9c000000-0000-4000-8000-000000000001', 'imp-one', 'Imp One',
                            'solo', 'Owner One', 'Pune');
select public.create_centre('9c000000-0000-4000-8000-000000000002', 'imp-two', 'Imp Two',
                            'solo', 'Owner Two', 'Pune');
update public.profiles set must_change_password = false
where id in ('9c000000-0000-4000-8000-000000000001', '9c000000-0000-4000-8000-000000000002');

set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"9c000000-0000-4000-8000-000000000001","role":"authenticated"}', true);

select is(public.usernames_taken(array['OWNER', 'ravi']), array['owner'],
  'a name already used in the centre is reported, whatever its case');
select is(public.usernames_taken(array['ravi', 'priya']), '{}'::text[],
  'free names are not reported');
select is(public.usernames_taken(null), '{}'::text[], 'no names gives an empty list');

reset role;
select set_config('request.jwt.claims', '', true);
set local role anon;
select throws_ok($$ select public.usernames_taken(array['owner']) $$, '42501', null,
  'anyone signed out cannot check names');

select * from finish();
rollback;
