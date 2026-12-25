-- Local only (visual check): run after seed.sql and seed-demo.sql on the
-- local stack. Adds the two logins the demo data lacks, with the seed
-- password: a parent (meera.shah26, mother of Diya PUNE26002 and Ishaan
-- PUNE26003) and a platform owner (platform.owner@visual.test, email sign-in).
-- Never run against the hosted project.

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
)
select '00000000-0000-0000-0000-000000000000', v.id, 'authenticated', 'authenticated',
       v.email, u.encrypted_password, now(),
       '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''
from (values
  ('00000000-0000-4000-8000-0000000fa001'::uuid, 'meera.shah26@demo.login.tuition.test'),
  ('00000000-0000-4000-8000-0000000fb001'::uuid, 'platform.owner@visual.test')
) as v (id, email)
cross join auth.users u
where u.id = '00000000-0000-4000-8000-00000000c002'
on conflict (id) do nothing;

insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), u.id, u.id::text, 'email',
       jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true), now(), now(), now()
from auth.users u
where u.id in ('00000000-0000-4000-8000-0000000fa001', '00000000-0000-4000-8000-0000000fb001')
on conflict (provider_id, provider) do nothing;

insert into public.profiles (id, role, username, full_name, must_change_password, contact_phone)
values ('00000000-0000-4000-8000-0000000fa001', 'parent', 'meera.shah26', 'Meera Shah', false, '+91 98200 00002')
on conflict (id) do nothing;

insert into public.parent_links (parent_id, student_id, relation)
values
  ('00000000-0000-4000-8000-0000000fa001', '00000000-0000-4000-8000-00000000c005', 'mother'),
  ('00000000-0000-4000-8000-0000000fa001', '00000000-0000-4000-8000-00000000c006', 'mother')
on conflict do nothing;

insert into public.platform_staff (user_id, role, full_name)
values ('00000000-0000-4000-8000-0000000fb001', 'owner', 'Platform Owner')
on conflict (user_id) do nothing;
