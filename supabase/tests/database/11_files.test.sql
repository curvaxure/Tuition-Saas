-- Unit 09a: files on R2 (begin_upload, finish_upload, files_select, logos).
begin;
create extension if not exists pgtap with schema extensions;
select plan(22);

-- fixtures (same block in every test file)
insert into auth.users (id, aud, role, email) values
  ('10000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 't-sa@login.tuition.test'),
  ('10000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 't-ada@login.tuition.test'),
  ('10000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 't-adb@login.tuition.test'),
  ('10000000-0000-4000-8000-000000000004', 'authenticated', 'authenticated', 't-tch@login.tuition.test'),
  ('10000000-0000-4000-8000-000000000005', 'authenticated', 'authenticated', 't-stu@login.tuition.test'),
  ('10000000-0000-4000-8000-000000000006', 'authenticated', 'authenticated', 't-off@login.tuition.test');
insert into public.branches (id, code, name) values
  ('20000000-0000-4000-8000-00000000000a', 'TSTA', 'Test A'),
  ('20000000-0000-4000-8000-00000000000b', 'TSTB', 'Test B');
insert into public.profiles (id, role, username, full_name, is_active, must_change_password) values
  ('10000000-0000-4000-8000-000000000001', 'super_admin', 't-sa', 'Test SuperAdmin', true, false),
  ('10000000-0000-4000-8000-000000000002', 'admin', 't-ada', 'Test Admin A', true, false),
  ('10000000-0000-4000-8000-000000000003', 'admin', 't-adb', 'Test Admin B', true, false),
  ('10000000-0000-4000-8000-000000000004', 'teacher', 't-tch', 'Test Teacher', true, false),
  ('10000000-0000-4000-8000-000000000005', 'student', 'TSTA26001', 'Test Student', true, false),
  ('10000000-0000-4000-8000-000000000006', 'admin', 't-off', 'Test Inactive Admin', false, false);
-- The test student has given in-app consent to the current policy.
insert into public.consents (student_id, policy_version_id, method, given_by_name, relation)
  (select '10000000-0000-4000-8000-000000000005', v.id, 'app', 'Test Parent', 'mother'
   from public.policy_versions v where v.is_current);
insert into public.staff_branches (user_id, branch_id) values
  ('10000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-00000000000a'),
  ('10000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-00000000000b'),
  ('10000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-00000000000a'),
  ('10000000-0000-4000-8000-000000000006', '20000000-0000-4000-8000-00000000000a');
insert into public.admin_permissions (user_id, permission) values
  ('10000000-0000-4000-8000-000000000002', 'fees'),
  ('10000000-0000-4000-8000-000000000006', 'fees');
insert into public.academic_years (label, starts_on, ends_on)
  values ('2089-90', '2089-06-01', '2090-05-31');
-- end fixtures

-- Staging or a live project may already have an organisation logo; hide
-- it for this test (rolled back) so counts see only test rows.
update public.org_branding set logo_file_id = null;
update public.files set deleted_at = now() where area = 'org_logo' and deleted_at is null;

-- SuperAdmin starts a logo upload for branch A.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000001"}', true);
select lives_ok(
  $$select * from public.begin_upload('logo', '20000000-0000-4000-8000-00000000000a', 'image/png', 1200, 'logo one.png')$$,
  'The SuperAdmin can start a logo upload'
);
select matches(
  (select object_key from public.files where original_name = 'logo one.png'),
  '^20000000-0000-4000-8000-00000000000a/logo/[0-9a-f-]{36}\.png$',
  'The key is branch/area/uuid with the extension from the type'
);
select is(
  (select status from public.files where original_name = 'logo one.png'),
  'pending',
  'The SuperAdmin sees their own pending upload'
);
select throws_ok(
  $$select * from public.begin_upload('logo', '20000000-0000-4000-8000-00000000000a', 'application/pdf', 1200, 'logo.pdf')$$,
  '23514', null, 'A logo must be an image'
);
select throws_ok(
  $$select * from public.begin_upload('logo', '20000000-0000-4000-8000-00000000000a', 'image/png', 10485761, 'big.png')$$,
  '23514', null, 'More than 10 MB is refused'
);
select throws_ok(
  $$select * from public.begin_upload('logo', '20000000-0000-4000-8000-00000000000a', 'image/gif', 100, 'a.gif')$$,
  '23514', null, 'Types outside the list are refused'
);
select throws_ok(
  $$select * from public.begin_upload('note', '20000000-0000-4000-8000-00000000000a', 'application/pdf', 100, 'a.pdf')$$,
  '42501', null, 'Unknown areas are refused'
);
select throws_ok(
  $$select public.finish_upload((select id from public.files limit 1), '10000000-0000-4000-8000-000000000001', 1200)$$,
  '42501', null, 'Signed-in people cannot mark an upload ready'
);
select throws_ok(
  $$insert into public.files (branch_id, area, object_key, mime_type, size_bytes, original_name)
    values ('20000000-0000-4000-8000-00000000000a', 'logo', 'x/logo/y.png', 'image/png', 1, 'y.png')$$,
  '42501', null, 'Nobody inserts file rows directly'
);
reset role;

-- Admin A (Accounts and Academics switches) and a teacher cannot upload logos.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002"}', true);
select throws_ok(
  $$select * from public.begin_upload('logo', '20000000-0000-4000-8000-00000000000a', 'image/png', 100, 'a.png')$$,
  '42501', null, 'An Admin cannot upload a logo'
);
select is(
  (select count(*)::int from public.files),
  0,
  'Others do not see a pending upload'
);
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000004"}', true);
select throws_ok(
  $$select * from public.begin_upload('logo', '20000000-0000-4000-8000-00000000000a', 'image/png', 100, 'a.png')$$,
  '42501', null, 'A teacher cannot upload a logo'
);
reset role;

-- The Edge Function (service role) confirms the upload with the real size.
select lives_ok(
  $$select public.finish_upload((select id from public.files where original_name = 'logo one.png'),
                                '10000000-0000-4000-8000-000000000001', 1100)$$,
  'The service role marks the upload ready'
);
select results_eq(
  $$select status, size_bytes from public.files where original_name = 'logo one.png'$$,
  $$values ('ready'::text, 1100)$$,
  'The row is ready with the size R2 reported'
);

-- Staff of branch A see the ready logo; branch B and students do not.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000004"}', true);
select is((select count(*)::int from public.files), 1, 'A teacher of branch A sees the logo file');
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000003"}', true);
select is((select count(*)::int from public.files), 0, 'An Admin of branch B does not');
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000005"}', true);
select is((select count(*)::int from public.files), 0, 'A student does not');
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002"}', true);
select throws_ok(
  $$select public.set_branch_logo('20000000-0000-4000-8000-00000000000a',
      (select id from public.files where original_name = 'logo one.png'))$$,
  '42501', null, 'An Admin cannot set the logo'
);
reset role;

-- SuperAdmin sets the logo, then replaces it, then removes it.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000001"}', true);
select lives_ok(
  $$select public.set_branch_logo('20000000-0000-4000-8000-00000000000a',
      (select id from public.files where original_name = 'logo one.png'))$$,
  'The SuperAdmin sets the logo'
);
  select * from public.begin_upload('logo', '20000000-0000-4000-8000-00000000000a', 'image/webp', 900, 'logo two.webp');
select throws_ok(
  $$select public.set_branch_logo('20000000-0000-4000-8000-00000000000a',
      (select id from public.files where original_name = 'logo two.webp'))$$,
  'P0002', null, 'A pending upload cannot become the logo'
);
reset role;
  select public.finish_upload((select id from public.files where original_name = 'logo two.webp'),
                              '10000000-0000-4000-8000-000000000001', 900);
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000001"}', true);
  select public.set_branch_logo('20000000-0000-4000-8000-00000000000a',
      (select id from public.files where original_name = 'logo two.webp'));
reset role;
select results_eq(
  $$select (b.logo_key = f.object_key), (select deleted_at is not null from public.files where original_name = 'logo one.png')
    from public.branding b join public.files f on f.id = b.logo_file_id
    where b.branch_id = '20000000-0000-4000-8000-00000000000a'$$,
  $$values (true, true)$$,
  'Replacing the logo keeps the key in step and soft-deletes the old file'
);

-- 30 uploads in an hour is the limit.
insert into public.files (branch_id, area, object_key, mime_type, size_bytes, original_name, created_by)
  select '20000000-0000-4000-8000-00000000000a', 'logo', 'limit/' || g || '.png', 'image/png', 1,
         'limit.png', '10000000-0000-4000-8000-000000000001'
  from generate_series(1, 28) g;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000001"}', true);
select throws_ok(
  $$select * from public.begin_upload('logo', '20000000-0000-4000-8000-00000000000a', 'image/png', 100, 'one more.png')$$,
  'P0429', null, 'The 31st upload in an hour is refused'
);
reset role;

select * from finish();
rollback;
