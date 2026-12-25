-- Pre-request gate (check_request) lets the company's team through, and
-- still stops a person who has no profile and is not platform staff.
begin;
create extension if not exists pgtap with schema extensions;
select plan(4);

insert into auth.users (id, aud, role, email) values
  ('9f000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'owner@gate.test'),
  ('9f000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'gone@gate.test'),
  ('9f000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'nobody@gate.test');
insert into public.platform_staff (user_id, role, full_name, is_active) values
  ('9f000000-0000-4000-8000-000000000001', 'owner', 'Gate Owner', true),
  ('9f000000-0000-4000-8000-000000000002', 'support', 'Gone Support', false);

set local role authenticated;
select set_config('request.path', '/rest/v1/rpc/platform_me', true);
select set_config('request.method', 'POST', true);

select set_config('request.jwt.claims', '{"sub":"9f000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select lives_ok($$ select public.check_request() $$, 'active platform staff pass the request gate');
select is(public.is_platform_staff(), true, 'and count as platform staff');

select set_config('request.jwt.claims', '{"sub":"9f000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
select throws_ok($$ select public.check_request() $$, '42501', null, 'deactivated platform staff are stopped');

select set_config('request.jwt.claims', '{"sub":"9f000000-0000-4000-8000-000000000003","role":"authenticated"}', true);
select throws_ok($$ select public.check_request() $$, '42501', null, 'a login with no profile is stopped');

select * from finish();
rollback;
