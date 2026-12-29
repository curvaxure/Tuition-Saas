-- Deletes of a missing item answer 42501 (HTTP 403), never no_data_found
-- (which PostgREST answers with 500), so existence does not leak.
begin;
create extension if not exists pgtap with schema extensions;
select plan(6);

select is(
  (select coalesce(array_agg(p.proname::text order by p.proname), '{}')
   from pg_proc p
   where p.pronamespace = 'public'::regnamespace
     and p.proname ~ '^(delete_|remove_|unlink_|withdraw_|restore_|platform_delete_|platform_cancel_delete|cancel_payout)'
     and p.prosrc ~* 'no_data_found|P0002'),
  '{}'::text[], 'no delete, remove, withdraw or restore function raises no_data_found'
);
select is(
  (select coalesce(array_agg(p.proname::text order by p.proname), '{}')
   from pg_proc p
   where p.pronamespace = 'public'::regnamespace
     and p.proname ~ '^(delete_|remove_|unlink_|withdraw_|platform_delete_)'
     and p.proname not in ('delete_my_account', 'deleted_items')
     and has_function_privilege('authenticated', p.oid, 'execute')
     and p.prorettype <> 'void'::regtype),
  '{}'::text[], 'every delete the app calls returns nothing, so the API answers 204'
);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000c001"}', true);
select throws_ok($$ select public.remove_substitute('e0000000-0000-4000-8000-0000000000ff') $$,
  '42501', 'Not allowed', 'removing a substitute from a missing lecture is refused, not "not found"');
select throws_ok($$ select public.restore_item('note', 'e0000000-0000-4000-8000-0000000000ff') $$,
  '42501', 'Not allowed', 'restoring a missing item is refused, not "not found"');

select throws_ok($$ select public.platform_cancel_delete('e0000000-0000-4000-8000-0000000000ff') $$,
  '42501', null, 'company tools still refuse a signed-in centre user first');
reset role;
select ok(
  (select bool_and(pg_get_functiondef(p.oid) ~ v.hint)
   from (values ('remove_substitute', 'no_substitute'), ('platform_cancel_delete', 'nothing_to_undo')) v(fn, hint)
   join pg_proc p on p.proname = v.fn and p.pronamespace = 'public'::regnamespace),
  'nothing-to-do answers keep their own hint');

select * from finish();
rollback;
