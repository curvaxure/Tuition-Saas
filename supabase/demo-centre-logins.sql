-- Gives the five demo test logins the password the owner chose, without
-- anyone else seeing it. First add a user in the Supabase dashboard
-- (Authentication > Users > Add user > Create new user) with the email
-- demo.password@demo.login.tuition.test and the password you want, with
-- Auto Confirm on. This copies that user's stored password to the five
-- logins and removes the helper user. Run after supabase/demo-centre.sql.
do $logins$
declare
  v_helper uuid;
  v_hash text;
  v_done integer;
begin
  select u.id, u.encrypted_password into v_helper, v_hash
  from auth.users u where u.email = 'demo.password@demo.login.tuition.test';
  if v_helper is null or coalesce(v_hash, '') = '' then
    raise exception 'Add the helper user demo.password@demo.login.tuition.test with a password first';
  end if;
  update auth.users set encrypted_password = v_hash, updated_at = now()
  where id in (
    '00000000-0000-4000-8000-00000000c001', '00000000-0000-4000-8000-00000000c002',
    '00000000-0000-4000-8000-00000000c003', '00000000-0000-4000-8000-00000000c004',
    '00000000-0000-4000-8000-0000000fa001');
  get diagnostics v_done = row_count;
  if v_done <> 5 then
    raise exception 'Expected the 5 demo logins, found %; load supabase/demo-centre.sql first', v_done;
  end if;
  update public.profiles set must_change_password = false where id in (
    '00000000-0000-4000-8000-00000000c001', '00000000-0000-4000-8000-00000000c002',
    '00000000-0000-4000-8000-00000000c003', '00000000-0000-4000-8000-00000000c004',
    '00000000-0000-4000-8000-0000000fa001');
  delete from auth.users where id = v_helper;
  raise notice 'The 5 demo logins now use the password you chose.';
end
$logins$;
