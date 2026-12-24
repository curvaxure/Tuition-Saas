-- Website leads, sign up limits and the onboarding wizard (unit M1).
begin;
create extension if not exists pgtap with schema extensions;
select plan(43);

insert into auth.users (id, aud, role, email) values
  ('9b000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'owner1@example.com'),
  ('9b000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'owner2@example.com'),
  ('9b000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'staff1@example.com'),
  ('9b000000-0000-4000-8000-000000000004', 'authenticated', 'authenticated', 'pending@example.com');

select public.create_centre('9b000000-0000-4000-8000-000000000001', 'onb-one', 'Onb One',
                            'solo', 'Owner One', 'Pune');
select public.create_centre('9b000000-0000-4000-8000-000000000002', 'onb-two', 'Onb Two',
                            'institute', 'Owner Two', 'Mumbai');
-- Both owners have set their password (past the first-login gate).
update public.profiles set must_change_password = false
where id in ('9b000000-0000-4000-8000-000000000001', '9b000000-0000-4000-8000-000000000002');

-- Sign up helpers (service role / backend) --------------------------------
select is(public.signup_email_state('owner1@example.com'), 'in_use', 'an owner email is in use');
select is(public.signup_email_state('PENDING@example.com'), 'pending', 'a login without a centre is pending');
select is(public.signup_email_state('new@example.com'), 'new', 'an unknown email is new');
select ok(public.reserve_signup('a@example.com'), 'a first sign up start is allowed');
select ok((select bool_and(public.reserve_signup('a@example.com')) from generate_series(1, 4)),
  'up to 5 starts an hour');
select ok(not public.reserve_signup('A@example.com'), 'the sixth start in an hour is refused');
select is(public.suggest_centre_code('Onb One!'), 'onbone', 'codes come from the name');
insert into public.centres (code, name) values ('onbtwo', 'Taken');
select is(public.suggest_centre_code('Onb Two'), 'onbtwo2', 'a taken code gets a number');
select is(public.suggest_centre_code('A'), 'acentre', 'short names are padded');

-- Website leads (anyone) ---------------------------------------------------
set local role anon;
select lives_ok(
  $$ select public.submit_site_lead('demo', 'Ravi', '+91 98765 43210', null, 'Ravi Classes',
                                    'institute', 'up_to_300', 'morning') $$,
  'anyone books a demo');
select throws_ok(
  $$ select public.submit_site_lead('demo', 'Ravi', null, 'r@example.com') $$,
  '23514', null, 'a demo needs a phone');
select throws_ok(
  $$ select public.submit_site_lead('contact', 'Ravi', null, 'r@example.com', null, null, null,
                                    null, 'plans', ' ') $$,
  '23514', null, 'a contact message is needed');
select lives_ok(
  $$ select public.submit_site_lead('contact', 'Bot', '+91 90000 00000', null, null, null, null,
                                    null, 'other', 'hi', 'http://spam') $$,
  'a bot filling the hidden field is accepted');
select throws_ok($$ select * from public.site_leads $$, '42501', null, 'anon cannot read leads');
reset role;
select is((select count(*)::int from public.site_leads where name = 'Bot'), 0, 'the bot lead is dropped');
select lives_ok(
  $$ select public.submit_site_lead('contact', 'Ravi', '+91 98765 43210', null, null, null, null,
                                    null, 'plans', 'Price?') from generate_series(1, 4) $$,
  'up to 5 leads a day per phone');
select throws_ok(
  $$ select public.submit_site_lead('contact', 'Ravi', '+91 98765 43210', null, null, null, null,
                                    null, 'plans', 'Again') $$,
  'P0429', null, 'the sixth lead a day is refused');

-- Wizard as owner one ------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"9b000000-0000-4000-8000-000000000001","role":"authenticated"}', true);

select is(public.my_centre_setup() ->> 'onboarding_status', 'pending', 'a new centre starts the wizard');
select is(public.my_centre_setup() ->> 'code_locked', 'false', 'the owner alone may change the address');
select lives_ok(
  $$ select public.save_centre_profile('Onb One Classes', 'institute', 'Pune', '27abcde1234f1z5') $$,
  'step 1 saves');
select is((select gstin || '/' || branch_limit from public.centres where code = 'onb-one'),
  '27ABCDE1234F1Z5/3', 'GSTIN in capitals; an institute gets 3 branches in the trial');
select throws_ok(
  $$ select public.save_centre_profile('X', 'institute', null, 'BADGSTIN') $$,
  '23514', null, 'a wrong GSTIN is refused');
select throws_ok(
  $$ select public.save_centre_brand('#2F4FD8', 'onb-two') $$,
  '23505', null, 'a taken address is refused');
select lives_ok($$ select public.save_centre_brand('#2f4fd8', 'onb-first') $$, 'step 2 saves');
select is((select brand_primary from public.centres where code = 'onb-first'), '#2F4FD8',
  'colour and new address saved');

select lives_ok(
  $$ select public.save_onboarding_branches('[{"name":"Andheri","address":"Link Road"},{"name":"Bandra"}]') $$,
  'step 3 adds branches');
select is((select string_agg(code, ',' order by code) from public.branches where is_active), 'ANDH,BAND',
  'branch codes come from the names; only this centre is seen');
select throws_ok(
  $$ select public.save_onboarding_branches('[{"name":"A"},{"name":"B"},{"name":"C"},{"name":"D"}]') $$,
  '23514', null, 'the branch limit holds');

select lives_ok(
  $$ select public.save_onboarding_academics('CBSE', array['English','Hindi'], array['Class 9','JEE']) $$,
  'step 4 saves');
select is((select count(*)::int from public.classes), 4, 'the classes are in both branches');
select is(
  (select string_agg(name, ',' order by name) from public.subjects
   where branch_id = (select id from public.branches where code = 'ANDH')),
  'Chemistry,English,Hindi,Mathematics,Physics,Science,Social Science',
  'the usual subjects are made once per branch');

-- A branch added after step 4 gets the classes too; removing an unused one works.
select lives_ok(
  $$ select public.save_onboarding_branches(
       (select jsonb_agg(jsonb_build_object('id', id, 'name', name)) from public.branches where code = 'ANDH')
       || '[{"name":"Thane"}]'::jsonb) $$,
  'rename the list: Bandra out, Thane in');
select is((select string_agg(code, ',' order by code) from public.branches where is_active), 'ANDH,THAN',
  'the unused branch is switched off');
select is((select count(*)::int from public.classes
           where branch_id = (select id from public.branches where code = 'THAN')), 2,
  'the new branch has the chosen classes');

select isnt(
  public.save_onboarding_batch('9 Morning', 'Class 9', array[1,2,3,4,5,6]::smallint[], '07:00', '09:00', 'Room 1'),
  null, 'step 5 makes the first batch');
select is(
  (select b.shift || '/' || r.name || '/' || array_to_string(b.usual_days, '')
   from public.batches b join public.rooms r on r.id = b.usual_room_id),
  'morning/Room 1/123456', 'shift, room and usual days are kept');
select is((select count(*)::int from public.batch_subjects), 5, 'the batch gets the class subjects');
select throws_ok(
  $$ select public.save_onboarding_branches(
       '[{"name":"Thane"}]'::jsonb) $$,
  '23503', null, 'a branch in use is not removed');
select lives_ok($$ select public.mark_onboarding_step('staff') $$, 'step 6 is marked');
select lives_ok($$ select public.finish_onboarding() $$, 'the wizard finishes');
select is(public.my_centre_setup() -> 'onboarding_steps',
  '["academics", "batch", "branches", "brand", "institute", "staff"]'::jsonb, 'saved steps listed');

-- Someone else ------------------------------------------------------------
reset role;
select set_config('request.jwt.claims', '', true);
insert into public.profiles (id, centre_id, role, username, full_name, must_change_password)
values ('9b000000-0000-4000-8000-000000000003',
        (select id from public.centres where code = 'onb-two'), 'admin', 'kavita', 'Kavita', false);
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"9b000000-0000-4000-8000-000000000003","role":"authenticated"}', true);
select throws_ok($$ select public.save_centre_profile('Mine', 'solo') $$, '42501', null,
  'an admin cannot run the wizard');

select set_config('request.jwt.claims',
  '{"sub":"9b000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
select throws_ok($$ select public.save_centre_brand('#FFDA08', 'onb-two-new') $$, '23514', null,
  'the address is fixed once someone else has a login');
reset role;

select * from finish();
rollback;
