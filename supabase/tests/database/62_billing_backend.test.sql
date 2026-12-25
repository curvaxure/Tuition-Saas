-- Backend side of plan checkout (unit M2b): service role only.
begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

insert into public.centres (id, code, name, status, plan, current_period_end) values
  ('c8000000-0000-4000-8000-00000000000a', 'back-alpha', 'Back Alpha', 'active', 'growth', now() + interval '10 days');
update public.plans set razorpay_plan_monthly = 'plan_GrowthM', razorpay_plan_yearly = 'plan_GrowthY'
where code = 'growth';
insert into auth.users (id, aud, role, email) values
  ('8a000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'head@back-alpha.test'),
  ('8a000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'staff@back-alpha.test');
insert into public.profiles (id, centre_id, role, username, full_name, must_change_password) values
  ('8a000000-0000-4000-8000-000000000001', 'c8000000-0000-4000-8000-00000000000a', 'super_admin', 'head', 'Head', false),
  ('8a000000-0000-4000-8000-000000000002', 'c8000000-0000-4000-8000-00000000000a', 'admin', 'staff', 'Staff', false);

select is(public.billing_checkout_context('c8000000-0000-4000-8000-00000000000a', 'growth', 'yearly') ->> 'razorpay_plan',
  'plan_GrowthY', 'checkout finds the Razorpay plan for the period');
select is((select code || '/' || cycle from public.billing_plan_of('plan_GrowthY')), 'growth/yearly',
  'a Razorpay plan id maps back to our plan and period');
select lives_ok($$ select public.billing_set_subscription('c8000000-0000-4000-8000-00000000000a', 'sub_TEST1') $$,
  'the subscription is saved');
select is(public.billing_centre_of('sub_TEST1'), 'c8000000-0000-4000-8000-00000000000a'::uuid,
  'and found again from its id');
select ok(public.billing_log_event('evt_1', 'subscription.charged', 'c8000000-0000-4000-8000-00000000000a', '{}'),
  'a new event is handled');
select ok(not public.billing_log_event('evt_1', 'subscription.charged', 'c8000000-0000-4000-8000-00000000000a', '{}'),
  'a repeated event is not');
select public.billing_subscription_event('c8000000-0000-4000-8000-00000000000a', 'pending', null, 'Card declined');
select is((select status from public.centres where code = 'back-alpha'), 'past_due', 'a failed renewal is past due');
select public.billing_set_cancel('c8000000-0000-4000-8000-00000000000a', now() + interval '10 days');
select is(internal.centre_state_of('c8000000-0000-4000-8000-00000000000a'), 'cancelled', 'a cancel shows as cancelled');
select public.record_billing_payment('c8000000-0000-4000-8000-00000000000a', 'pay_B1', 118000, 'growth', 'monthly',
  current_date, current_date + 30, 'Card');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"8a000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select is(public.invoice_for_pdf((select id from public.invoices where razorpay_payment_id = 'pay_B1')) ->> 'total_paise',
  '118000', 'the Centre head reads the invoice for the PDF');
select throws_ok($$ select public.billing_set_cancel('c8000000-0000-4000-8000-00000000000a', null) $$,
  '42501', null, 'the app cannot call the backend functions');
select set_config('request.jwt.claims', '{"sub":"8a000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
select throws_ok($$ select public.invoice_for_pdf(gen_random_uuid()) $$, '42501', null,
  'office staff cannot read invoices');
reset role;

select * from finish();
rollback;
