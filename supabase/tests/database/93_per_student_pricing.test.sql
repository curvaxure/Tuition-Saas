-- Pricing per student (20261230000100): the price is per student, times
-- the centre's active students (at least 1); paid plans don't cap students.
begin;
create extension if not exists pgtap with schema extensions;
select plan(16);

update public.plans set monthly_price_paise = 4000, yearly_price_paise = 40000,
  razorpay_plan_monthly = 'plan_TestMonthly', razorpay_plan_yearly = 'plan_TestYearly'
where code = 'starter';

insert into public.centres (id, code, name, status, plan, billing_cycle, current_period_end) values
  ('c9300000-0000-4000-8000-00000000000a', 'per-student', 'Per Student', 'active', 'starter', 'monthly',
   now() + interval '20 days');
insert into auth.users (id, aud, role, email) values
  ('93000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'head@per-student.test');
insert into public.branches (id, centre_id, code, name) values
  ('93c00000-0000-4000-8000-00000000000a', 'c9300000-0000-4000-8000-00000000000a', 'MAIN', 'Main');
insert into public.profiles (id, centre_id, role, username, full_name, must_change_password) values
  ('93000000-0000-4000-8000-000000000001', 'c9300000-0000-4000-8000-00000000000a', 'super_admin', 'head', 'Per Head', false);

select is((select count(*)::int from public.plans where not is_internal and not is_custom and student_limit is not null),
  0, 'paid plans have no student cap');
select is(internal.billed_students('c9300000-0000-4000-8000-00000000000a'), 1,
  'a centre with no students is billed for one');

-- 60 students: more than the old Solo cap of 50.
insert into auth.users (id, aud, role, email)
select ('93a00000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid, 'authenticated', 'authenticated',
       's' || n || '@per-student.test'
from generate_series(1, 60) n;
select lives_ok($$
  insert into public.profiles (id, centre_id, role, username, full_name, must_change_password)
  select ('93a00000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid,
         'c9300000-0000-4000-8000-00000000000a', 'student', 'PERS26' || lpad(n::text, 3, '0'), 'Student ' || n, false
  from generate_series(1, 60) n $$, 'the paid plan takes more students than the old cap');
select is(internal.billed_students('c9300000-0000-4000-8000-00000000000a'), 60, 'and bills for each of them');
select is(internal.monthly_value(c), 240000, 'the console counts 60 students at 40 rupees')
from public.centres c where c.id = 'c9300000-0000-4000-8000-00000000000a';
select is((public.billing_checkout_context('c9300000-0000-4000-8000-00000000000a', 'starter', 'monthly') ->> 'quantity')::int,
  60, 'checkout asks Razorpay for 60 students');

-- Nightly quantity sync: the next charge counts today's students.
update public.centres set razorpay_subscription_id = 'sub_PerStudent'
where id = 'c9300000-0000-4000-8000-00000000000a';
select results_eq($$
  select subscription_id, quantity, pending_plan_id from public.billing_quantity_drift()
  where centre_id = 'c9300000-0000-4000-8000-00000000000a' $$,
  $$ values ('sub_PerStudent'::text, 60, null::text) $$,
  'the nightly sync lists a subscription Razorpay would bill for another count');
select public.billing_note_quantity('c9300000-0000-4000-8000-00000000000a', 60);
select is((select count(*)::int from public.billing_quantity_drift()
  where centre_id = 'c9300000-0000-4000-8000-00000000000a'), 0,
  'once Razorpay holds 60 it is left alone');
update public.centres set billed_quantity = 50, pending_plan = 'starter', pending_cycle = 'yearly'
where id = 'c9300000-0000-4000-8000-00000000000a';
select is((select pending_plan_id from public.billing_quantity_drift()
  where centre_id = 'c9300000-0000-4000-8000-00000000000a'), 'plan_TestYearly',
  'a downgrade waiting for renewal keeps its Razorpay plan');
update public.centres set cancel_at = now() + interval '20 days'
where id = 'c9300000-0000-4000-8000-00000000000a';
select is((select count(*)::int from public.billing_quantity_drift()
  where centre_id = 'c9300000-0000-4000-8000-00000000000a'), 0,
  'a cancelled plan has no next charge to change');
update public.centres set cancel_at = null, pending_plan = null, pending_cycle = null
where id = 'c9300000-0000-4000-8000-00000000000a';
select is((select count(*)::int from public.billing_quantity_drift('ffffffff-ffff-4fff-bfff-ffffffffffff')), 0,
  'the sync pages through centres in order');
select ok(exists (select 1 from cron.job where jobname = 'billing-quantity-sync'
  and schedule = '15 20 * * *'), 'the sync runs every night before the charges');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"93000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select is((select public.billing_quote('starter', 'yearly') ->> 'price_paise')::int, 2400000,
  'the yearly quote is the price per student times the students');
select is((public.my_billing() ->> 'next_amount_paise')::int, 240000, 'the billing page shows the next bill for them');
select throws_ok($$ select public.billing_quantity_of('c9300000-0000-4000-8000-00000000000a') $$, '42501', null,
  'only the webhook reads the quantity');
select throws_ok($$ select * from public.billing_quantity_drift() $$, '42501', null,
  'only the nightly sync lists other centres');

select * from finish();
rollback;
