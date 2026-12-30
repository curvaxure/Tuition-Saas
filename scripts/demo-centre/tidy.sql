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
-- Requests still waiting on someone are moved after today, so nothing is
-- "pending" for a day that has already gone; the Christmas notice that was
-- scheduled for 21 December is shown as sent then.
update public.leave_requests set from_date = '2027-01-07', to_date = '2027-01-08'
where status = 'pending' and reason like 'School annual day practice%' and from_date < '2027-01-01';
update public.leave_requests set from_date = '2027-01-11', to_date = '2027-01-12',
  reason = 'Family function in Mahabaleshwar.'
where status = 'pending' and reason like 'Family trip to Mahabaleshwar%' and from_date < '2027-01-01';
update public.teacher_leaves set from_date = '2027-01-14', to_date = '2027-01-15'
where status = 'pending' and reason like 'My brother''s wedding%' and from_date < '2027-01-01';
update public.announcements set title = 'Extra Maths revision on Sunday 10 January',
  created_at = now() - interval '1 day'
where status = 'pending' and title = 'Extra Maths revision on Sunday 20 December';
update public.announcements set status = 'published', publish_at = null,
  published_at = '2026-12-21 09:00+05:30'
where status = 'scheduled' and title = 'Christmas holiday' and publish_at < now();
delete from public.notification_outbox where created_at >= now();
delete from public.notifications where created_at >= now();
