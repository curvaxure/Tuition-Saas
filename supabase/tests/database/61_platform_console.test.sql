-- Platform owner console (unit M2a): only the company's team, by role;
-- support needs the Centre head's grant.
begin;
create extension if not exists pgtap with schema extensions;
select plan(36);

insert into public.centres (id, code, name, status, plan, trial_ends_at) values
  ('c7000000-0000-4000-8000-00000000000a', 'cons-alpha', 'Cons Alpha', 'trial', 'trial', now() + interval '2 days'),
  ('c7000000-0000-4000-8000-00000000000b', 'cons-beta', 'Cons Beta', 'active', 'growth', null);
insert into auth.users (id, aud, role, email) values
  ('7a000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'head@cons-alpha.test'),
  ('7f000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'owner@platform.test'),
  ('7f000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'support@platform.test'),
  ('7f000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'sales@platform.test');
insert into public.branches (id, centre_id, code, name) values
  ('7c000000-0000-4000-8000-00000000000a', 'c7000000-0000-4000-8000-00000000000a', 'MAIN', 'Alpha Main');
insert into public.profiles (id, centre_id, role, username, full_name, must_change_password, contact_phone) values
  ('7a000000-0000-4000-8000-000000000001', 'c7000000-0000-4000-8000-00000000000a', 'super_admin', 'head', 'Asha Head', false, '+91 90000 00001');
insert into public.platform_staff (user_id, role, full_name) values
  ('7f000000-0000-4000-8000-000000000001', 'owner', 'Pat Owner'),
  ('7f000000-0000-4000-8000-000000000002', 'support', 'Anil Support'),
  ('7f000000-0000-4000-8000-000000000003', 'sales', 'Sam Sales');

set local role authenticated;

-- A Centre head is not the company
select set_config('request.jwt.claims', '{"sub":"7a000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select throws_ok($$ select public.platform_overview() $$, '42501', null, 'a Centre head cannot open the console');
select is(public.platform_me(), null, 'and is not platform staff');
select throws_ok($$ update public.plans set name = 'Mine' where code = 'starter' $$, '42501', null,
  'a Centre head cannot change plans directly');
select throws_ok($$ update public.platform_settings set value = '1' where key = 'paused_data_days' $$, '42501', null,
  'or platform settings');
select throws_ok($$ insert into public.coupons (code, kind, value) values ('FREE', 'percent', 100) $$, '42501', null,
  'or add a coupon');
select throws_ok($$ select public.platform_save_coupon(null, 'FREE', 'percent', 100, null, null, null) $$, '42501', null,
  'or save one through the console');
select lives_ok($$ select public.raise_ticket('Fee import is wrong', 'Three students show zero due.') $$,
  'a Centre head raises a ticket');

-- The owner
select set_config('request.jwt.claims', '{"sub":"7f000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select is(public.platform_me() ->> 'role', 'owner', 'platform_me names the role');
select cmp_ok((public.platform_overview() ->> 'trials')::int, '>=', 1, 'the overview counts trials');
select ok(exists (select 1 from public.platform_centres() where code = 'cons-alpha'), 'the owner lists every centre');
select is((select count(*)::int from public.platform_centres('trial', 'cons-')), 1, 'filtered by state and searched');
select is(public.platform_centre('c7000000-0000-4000-8000-00000000000a') -> 'owner' ->> 'phone', '+91 90000 00001',
  'centre detail shows the owner''s contact');
select is((public.platform_centre('c7000000-0000-4000-8000-00000000000a') -> 'usage' ->> 'branches')::int, 1,
  'and usage counts');
select ok(public.platform_extend_trial('c7000000-0000-4000-8000-00000000000a', 7) > now() + interval '8 days',
  'the trial is extended by 7 days');
select lives_ok($$ select public.platform_change_plan('c7000000-0000-4000-8000-00000000000b', 'pro', 'yearly') $$,
  'the plan is changed');
select is(public.platform_centre('c7000000-0000-4000-8000-00000000000b') ->> 'plan', 'pro', 'to Pro');
select is(public.platform_set_paused('c7000000-0000-4000-8000-00000000000b', true), 'paused', 'a centre is paused');
select is(public.platform_set_paused('c7000000-0000-4000-8000-00000000000b', false), 'active', 'and resumed');
select throws_ok($$ select public.platform_schedule_delete('c7000000-0000-4000-8000-00000000000b', 'wrong') $$,
  '23514', null, 'deleting needs the web address typed');
select ok(public.platform_schedule_delete('c7000000-0000-4000-8000-00000000000b', 'cons-beta') > now() + interval '29 days',
  'then the centre closes, deleted after 30 days');
select lives_ok($$ select public.platform_cancel_delete('c7000000-0000-4000-8000-00000000000b') $$,
  'deleting can be undone');
select lives_ok($$ select public.platform_save_note('c7000000-0000-4000-8000-00000000000a', 'Prefers calls after 4 PM') $$,
  'a private note is saved');
select is(public.platform_save_plan(null, 'Starter Plus', 'For small centres', 49900, 499000, 100, 1, 5, 10,
  array['attendance', 'fees'], true), 'starter_plus', 'the owner adds a plan');
select throws_ok($$ select public.platform_delete_plan('pro') $$, '23514', null, 'a plan in use cannot be deleted');
select lives_ok($$ select public.platform_delete_plan('starter_plus') $$, 'an unused plan can');
select isnt(public.platform_save_coupon(null, 'launch20', 'percent', 20, '{}', null, 100), null, 'a coupon is made');
select is((select code from public.platform_coupons() limit 1), 'LAUNCH20', 'codes are upper case');

-- Support: tickets yes, plans no, sign in only with the centre's grant
select set_config('request.jwt.claims', '{"sub":"7f000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
select is((select count(*)::int from public.platform_tickets() where centre_name = 'Cons Alpha'), 1, 'support sees tickets');
select lives_ok($$ select public.platform_reply_ticket((select id from public.platform_tickets() limit 1),
  'Could you send the sheet?') $$, 'support replies');
select throws_ok($$ select public.platform_save_plan('pro', 'Pro', '', null, null, 1, 1, 1, 1, '{}', true) $$,
  '42501', null, 'support cannot edit plans');
select throws_ok($$ select public.platform_start_support('c7000000-0000-4000-8000-00000000000a', 'Fee import help', 30) $$,
  '42501', null, 'support cannot sign in without the centre''s grant');

select set_config('request.jwt.claims', '{"sub":"7a000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select isnt(public.grant_support_access(60, 'Fee import'), null, 'the Centre head grants an hour');
select is((select count(*)::int from public.ticket_messages where not from_centre), 1,
  'the Centre head reads the company''s reply');

select set_config('request.jwt.claims', '{"sub":"7f000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
select set_config('test.session', public.platform_start_support(
  'c7000000-0000-4000-8000-00000000000a', 'Fee import help', 30) ->> 'id', true);
select is((public.platform_support_view(current_setting('test.session')::uuid) ->> 'branches')::int, 1,
  'with the grant, support sees the centre''s numbers');

-- Sales cannot see revenue
select set_config('request.jwt.claims', '{"sub":"7f000000-0000-4000-8000-000000000003","role":"authenticated"}', true);
select throws_ok($$ select public.platform_revenue() $$, '42501', null, 'sales cannot see revenue');

select set_config('request.jwt.claims', '{"sub":"7a000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select is(jsonb_array_length(public.support_access_status() -> 'visits'), 1, 'the Centre head sees the visit');

select * from finish();
rollback;
