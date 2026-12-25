-- Supabase security advisor fixes: API reach of definer functions,
-- pg_net outside public, no reg* columns.
begin;
select plan(10);

select is(
  (select extnamespace::regnamespace::text from pg_extension where extname = 'pg_net'),
  'extensions', 'pg_net is installed in the extensions schema'
);
select ok(to_regprocedure('net.http_post(text, jsonb, jsonb, jsonb, integer)') is not null,
  'net.http_post is still there for the dispatchers');

select is(
  (select count(*)::int from information_schema.columns
   where table_schema in ('public', 'internal') and udt_name like 'reg%'),
  0, 'no reg* columns in public or internal'
);

select is(
  (select count(*)::int from internal.cross_centre_functions
   where to_regprocedure(fn) is null or fn not like '%.%(%)'),
  0, 'every cross-centre function is stored schema-qualified and resolves'
);
select throws_ok(
  $$insert into internal.cross_centre_functions (fn, reason) values ('public.no_such_fn()', 'x')$$,
  '42883', null, 'an unknown function cannot be listed'
);

select is(
  (select coalesce(array_agg(p.proname::text order by p.proname), '{}')
   from pg_proc p
   where p.pronamespace = 'public'::regnamespace and p.prosecdef
     and has_function_privilege('anon', p.oid, 'execute')),
  array['centre_code_available', 'centre_public', 'public_plans', 'submit_site_lead',
        'suggest_centre_code'],
  'signed out, only the five public sign-up lookups are callable'
);

select is(
  (select coalesce(array_agg(p.proname::text order by p.proname), '{}')
   from pg_proc p
   where p.pronamespace = 'public'::regnamespace
     and p.proname in ('batch_starts_on', 'can_change_lecture', 'can_edit_content',
       'can_mark_attendance', 'can_post_content', 'can_read_audit_row', 'can_see_library',
       'can_upload_file', 'centre_policy', 'has_level', 'my_platform_role',
       'plan_feature_enabled', 'require_fees_adjust', 'set_admin_permissions', 'staff_level')
     and has_function_privilege('authenticated', p.oid, 'execute')),
  '{}'::text[], 'internal helpers are not callable through the API'
);

select is(
  (select count(*)::int from pg_proc p
   where p.pronamespace = 'public'::regnamespace
     and p.prorettype = 'trigger'::regtype and p.prosecdef
     and (has_function_privilege('authenticated', p.oid, 'execute')
          or has_function_privilege('anon', p.oid, 'execute'))),
  0, 'definer trigger functions are not callable through the API'
);

select ok(has_function_privilege('authenticated', 'public.my_gate_ok()', 'execute'),
  'my_gate_ok stays callable for the pre-request check');

-- Every definer function a signed-in user can call checks the caller
-- (role, branch, centre) itself or through a guard helper. Add the guard
-- helper here when a new one appears.
select is(
  (select coalesce(array_agg(p.proname::text order by p.proname), '{}')
   from pg_proc p
   where p.pronamespace = 'public'::regnamespace and p.prosecdef
     and has_function_privilege('authenticated', p.oid, 'execute')
     and p.proname not in ('centre_code_available', 'centre_public', 'public_plans',
                           'submit_site_lead', 'suggest_centre_code', 'feature_on')
     and p.prosrc !~* '(can_act|is_staff_of|can_read_branch|current_user_id|auth\.uid|auth\.role|my_role|my_account_role|account_role|platform_check|has_perm|require_|my_centre|my_branches|parent_links|my_gate|lecture_for_change|lecture_for_substitute|can_manage_person|can_edit_details|timetable_branch|onboarding_centre|check_report_access|chat_my_membership|chat_can_review|chat_list|can_see_lecture|can_see_submission|can_read_announcement|can_read_audit_row|can_read_pay_line|pay_period_for_change|create_fee_plan_in|can_edit_content|can_post_content|can_see_library|is_parent_of)'),
  '{}'::text[], 'every API definer function guards its caller'
);

select * from finish();
rollback;
