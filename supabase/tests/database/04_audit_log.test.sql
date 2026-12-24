-- The audit trigger records changes, and nobody can alter the log.
begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

-- fixtures (same block in every test file)
insert into auth.users (id, aud, role, email) values
  ('10000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 't-sa@login.tuition.test'),
  ('10000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 't-ada@login.tuition.test');
insert into public.branches (id, code, name) values
  ('20000000-0000-4000-8000-00000000000a', 'TSTA', 'Test A');
insert into public.profiles (id, role, username, full_name, must_change_password) values
  ('10000000-0000-4000-8000-000000000001', 'super_admin', 't-sa', 'Test SuperAdmin', false),
  ('10000000-0000-4000-8000-000000000002', 'admin', 't-ada', 'Test Admin A', false);
insert into public.staff_branches (user_id, branch_id) values
  ('10000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-00000000000a');
-- end fixtures

select results_eq(
  $$ select action, branch_id, after ->> 'code' from public.audit_log
     where table_name = 'branches' and row_id = '20000000-0000-4000-8000-00000000000a' $$,
  $$ values ('insert', '20000000-0000-4000-8000-00000000000a'::uuid, 'TSTA') $$,
  'inserting a branch writes an audit row with the branch id'
);

select results_eq(
  $$ select branch_id from public.audit_log
     where table_name = 'staff_branches' and row_id = '10000000-0000-4000-8000-000000000002' $$,
  $$ values ('20000000-0000-4000-8000-00000000000a'::uuid) $$,
  'staff links are audited against their branch'
);

-- A change made by a signed-in SuperAdmin records who made it.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000001"}', true);
update public.branches set name = 'Test A renamed' where code = 'TSTA';

select results_eq(
  $$ select actor_id, before ->> 'name', after ->> 'name' from public.audit_log
     where table_name = 'branches' and action = 'update'
       and row_id = '20000000-0000-4000-8000-00000000000a' $$,
  $$ values ('10000000-0000-4000-8000-000000000001'::uuid, 'Test A', 'Test A renamed') $$,
  'an update records the actor and the before and after values'
);

select throws_ok(
  $$ insert into public.audit_log (table_name, action) values ('x', 'insert') $$,
  '42501', null, 'SuperAdmin cannot write to the audit log'
);
select throws_ok(
  $$ update public.audit_log set table_name = 'x' $$,
  '42501', null, 'SuperAdmin cannot edit the audit log'
);
select throws_ok(
  $$ delete from public.audit_log $$,
  '42501', null, 'SuperAdmin cannot delete from the audit log'
);
reset role;

set local role service_role;
select throws_ok(
  $$ update public.audit_log set table_name = 'x' $$,
  '42501', null, 'the service role cannot edit the audit log'
);
select throws_ok(
  $$ delete from public.audit_log $$,
  '42501', null, 'the service role cannot delete from the audit log'
);
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002"}', true);
select is_empty($$ select 1 from public.audit_log $$, 'Admin cannot read the audit log');
reset role;

select * from finish();
rollback;
