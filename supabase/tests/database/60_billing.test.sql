-- Plans, billing and plan states (unit M2a).
begin;
-- These helpers are not callable through the API (20261225170400); the
-- tests below call them directly to check their logic.
grant execute on function public.batch_starts_on(uuid), public.can_change_lecture(uuid, uuid),
  public.can_edit_content(uuid, uuid, uuid, uuid), public.can_mark_attendance(uuid, uuid),
  public.can_post_content(uuid, uuid, uuid), public.can_read_audit_row(text, uuid),
  public.can_see_library(uuid), public.can_upload_file(text, uuid), public.centre_policy(text),
  public.has_level(text, integer), public.my_platform_role(), public.plan_feature_enabled(text),
  public.require_fees_adjust(uuid), public.set_admin_permissions(uuid, text[]),
  public.staff_level(text, uuid) to authenticated;
create extension if not exists pgtap with schema extensions;
select plan(32);

insert into public.centres (id, code, name, status, plan, trial_ends_at, billing_state) values
  ('c6000000-0000-4000-8000-00000000000a', 'bill-alpha', 'Bill Alpha', 'trial', 'trial', now() + interval '3 days', 'Maharashtra'),
  ('c6000000-0000-4000-8000-00000000000b', 'bill-beta', 'Bill Beta', 'active', 'starter', null, 'Karnataka');
update public.centres set current_period_end = now() + interval '20 days'
where id = 'c6000000-0000-4000-8000-00000000000b';

insert into auth.users (id, aud, role, email) values
  ('6a000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'head@bill-alpha.test'),
  ('6a000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'staff@bill-alpha.test'),
  ('6b000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'head@bill-beta.test'),
  ('6b000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'teach@bill-beta.test'),
  ('6b000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'teach2@bill-beta.test');
insert into public.branches (id, centre_id, code, name) values
  ('6c000000-0000-4000-8000-00000000000a', 'c6000000-0000-4000-8000-00000000000a', 'MAIN', 'Alpha Main'),
  ('6c000000-0000-4000-8000-00000000000b', 'c6000000-0000-4000-8000-00000000000b', 'MAIN', 'Beta Main');
insert into public.profiles (id, centre_id, role, username, full_name, must_change_password) values
  ('6a000000-0000-4000-8000-000000000001', 'c6000000-0000-4000-8000-00000000000a', 'super_admin', 'head', 'Alpha Head', false),
  ('6a000000-0000-4000-8000-000000000002', 'c6000000-0000-4000-8000-00000000000a', 'admin', 'staff', 'Alpha Staff', false),
  ('6b000000-0000-4000-8000-000000000001', 'c6000000-0000-4000-8000-00000000000b', 'super_admin', 'head', 'Beta Head', false);

-- States from the dates
select is(internal.centre_state_of('c6000000-0000-4000-8000-00000000000a'), 'trial', 'a running trial is a trial');
update public.centres set trial_ends_at = now() - interval '1 minute' where code = 'bill-alpha';
select is(internal.centre_state_of('c6000000-0000-4000-8000-00000000000a'), 'paused', 'an ended trial is paused at once');
update public.centres set cancel_at = now() + interval '5 days' where code = 'bill-beta';
select is(internal.centre_state_of('c6000000-0000-4000-8000-00000000000b'), 'cancelled', 'a cancelled plan runs until its end');
update public.centres set cancel_at = now() - interval '1 minute' where code = 'bill-beta';
select is(internal.centre_state_of('c6000000-0000-4000-8000-00000000000b'), 'paused', 'then it is paused');
update public.centres set cancel_at = null, status = 'past_due', past_due_since = now() - interval '2 days' where code = 'bill-beta';
select is(internal.centre_state_of('c6000000-0000-4000-8000-00000000000b'), 'past_due', 'a failed renewal keeps working for a while');
update public.centres set past_due_since = now() - interval '8 days' where code = 'bill-beta';
select is(internal.centre_state_of('c6000000-0000-4000-8000-00000000000b'), 'paused', 'then it is paused');

-- billing_tick writes the status
select cmp_ok(public.billing_tick(), '>=', 2, 'billing_tick pauses both centres');
select is((select status || '/' || paused_reason from public.centres where code = 'bill-alpha'),
  'paused/trial_ended', 'with the reason');
insert into public.centres (id, code, name, status, plan, closed_at, delete_after) values
  ('c6000000-0000-4000-8000-00000000000c', 'bill-gone', 'Bill Gone', 'closed', 'starter', now() - interval '31 days',
   now() - interval '1 day');
select public.billing_tick();
select public.billing_tick();
select is((select count(*)::int from public.centre_events
           where centre_id = 'c6000000-0000-4000-8000-00000000000c' and kind = 'delete_due'), 1,
  'a closed centre past its delete date is logged as due once');
select is((select count(*)::int from public.centres where code = 'bill-gone'), 1, 'and nothing is hard-deleted');

-- The paused gate
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"6a000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
select is(public.my_gate(), 'paused', 'office staff of a paused centre stop at the paused gate');
select is(public.my_role(), null, 'and act as nobody');
select is((select count(*)::int from public.branches), 0, 'so they see no data');
select is((select state from public.my_centre_state()), 'paused', 'they can read that the centre is paused');
select set_config('request.jwt.claims', '{"sub":"6a000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select is(public.my_billing() ->> 'state', 'paused', 'the Centre head still reads billing while paused');
reset role;
select set_config('request.jwt.claims', '', true);

-- Back to active: the Beta centre pays (webhook)
select isnt(public.record_billing_payment('c6000000-0000-4000-8000-00000000000b', 'pay_TEST1', 118000,
  'starter', 'monthly', current_date, (current_date + 30), 'UPI autopay'), null, 'a payment makes an invoice');
select is((select status from public.centres where code = 'bill-beta'), 'active', 'and the centre is active again');
select is((select igst_paise || '/' || cgst_paise || '/' || taxable_paise || '/' || total_paise
           from public.invoices where razorpay_payment_id = 'pay_TEST1'),
  '18000/0/100000/118000', 'another state pays IGST 18%');
select is(public.record_billing_payment('c6000000-0000-4000-8000-00000000000b', 'pay_TEST1', 118000,
  'starter', 'monthly', current_date, (current_date + 30), 'UPI autopay'),
  (select id from public.invoices where razorpay_payment_id = 'pay_TEST1'), 'a repeated payment returns the first invoice');
update public.centres set billing_state = 'Maharashtra' where code = 'bill-beta';
select public.record_billing_payment('c6000000-0000-4000-8000-00000000000b', 'pay_TEST2', 59000,
  'starter', 'monthly', current_date, (current_date + 30), 'Card');
select is((select cgst_paise || '/' || sgst_paise || '/' || igst_paise from public.invoices where razorpay_payment_id = 'pay_TEST2'),
  '4500/4500/0', 'the same state pays CGST and SGST');
select ok((select split_part(b.number, '-', 3)::int = split_part(a.number, '-', 3)::int + 1
           from public.invoices a, public.invoices b
           where a.razorpay_payment_id = 'pay_TEST1' and b.razorpay_payment_id = 'pay_TEST2'),
  'invoice numbers follow each other');

-- Features and limits (Beta is on Solo: 50 students, 1 branch, 2 staff)
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"6b000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select ok(public.plan_feature_enabled('chat'), 'Solo includes chat');
select ok(not public.plan_feature_enabled('exams'), 'Solo does not include exams');
select is(public.my_plan() -> 'next_plan' ->> 'name', 'Institute', 'the next plan up is named');
select is(public.my_plan() -> 'feature_plans' ->> 'exams', 'Institute', 'and the plan that unlocks exams');
select throws_ok($$ insert into public.branches (code, name) values ('SEC', 'Second') $$,
  '23514', null, 'a second branch is over the Solo limit');
select is(public.billing_quote('growth', 'monthly') ->> 'kind', 'new', 'with no subscription a change is a new subscription');
select ok((public.billing_quote('growth', 'monthly') ->> 'fits')::boolean, 'the centre fits Institute');
select lives_ok($$ select public.save_billing_details('Bill Beta Pvt Ltd', 'MG Road, Pune', 'Maharashtra', '27aaaaa0000a1z5') $$,
  'the Centre head saves invoice details');
select is((select count(*)::int from public.invoices), 2, 'the Centre head reads their invoices');
reset role;
select set_config('request.jwt.claims', '', true);

-- Office staff cannot read billing
update public.centres set status = 'trial', trial_ends_at = now() + interval '5 days', paused_at = null where code = 'bill-alpha';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"6a000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
select throws_ok($$ select public.my_billing() $$, '42501', null, 'office staff cannot read billing');
select is((select count(*)::int from public.invoices), 0, 'or invoices');
reset role;
select set_config('request.jwt.claims', '', true);

select * from finish();
rollback;
