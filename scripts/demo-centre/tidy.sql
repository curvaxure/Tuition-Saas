-- Dates the first seed rows were given as "today" when they were written,
-- so they match a centre running since June 2026, and Aarav's mother's
-- consent so the student test login opens straight on the home screen.
update public.students set admitted_on = '2026-06-01'
where id in ('00000000-0000-4000-8000-00000000c004', '00000000-0000-4000-8000-00000000c005',
             '00000000-0000-4000-8000-00000000c006')
  and admitted_on > '2026-06-01';
update public.profiles p set created_at = d.at
from (values
  ('00000000-0000-4000-8000-00000000c001'::uuid, '2026-05-15'::timestamptz),
  ('00000000-0000-4000-8000-00000000c002'::uuid, '2026-05-20'::timestamptz),
  ('00000000-0000-4000-8000-00000000c003'::uuid, '2026-05-25'::timestamptz),
  ('00000000-0000-4000-8000-00000000c004'::uuid, '2026-06-01'::timestamptz),
  ('00000000-0000-4000-8000-00000000c005'::uuid, '2026-06-01'::timestamptz),
  ('00000000-0000-4000-8000-00000000c006'::uuid, '2026-06-01'::timestamptz),
  ('00000000-0000-4000-8000-0000000fa001'::uuid, '2026-06-01'::timestamptz)
) as d (id, at)
where p.id = d.id and p.created_at > d.at;
update auth.users u set created_at = p.created_at
from public.profiles p
where p.id = u.id and u.created_at > p.created_at
  and p.centre_id = '00000000-0000-4000-8000-0000000ce001';
insert into public.consents (student_id, policy_version_id, method, given_by_name, relation, device)
select '00000000-0000-4000-8000-00000000c004', v.id, 'app', 'Neha Shah', 'mother', 'seed'
from public.policy_versions v
where v.is_current
on conflict do nothing;
