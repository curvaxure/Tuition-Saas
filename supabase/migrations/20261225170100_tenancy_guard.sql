-- Definer helpers in the internal schema that read across centres on
-- purpose (plan limits, centre state, platform console, support audit).
-- They stay owned by postgres; listing them here records why, and the
-- tenancy test now checks the internal schema too. Not reachable through
-- the API: authenticated has no usage on internal.
alter table internal.cross_centre_functions add column if not exists reason text;

insert into internal.cross_centre_functions (fn, reason)
select f::regprocedure, r
from (values
  ('internal.centre_state_of(uuid)', 'gates and billing read a centre''s plan state'),
  ('internal.check_plan_limit()', 'trigger counts a centre''s students and branches against its plan'),
  ('internal.audit_support_session()', 'platform support visits are logged for the centre they visit'),
  ('internal.staff_name(uuid)', 'names a platform staff member on centre-facing rows'),
  ('internal.account_role()', 'reads the caller''s own role across centre and platform'),
  ('internal.centre_limits(uuid)', 'plan limits of a centre for the console and checks'),
  ('internal.centre_usage(uuid)', 'usage of a centre for the console and checks'),
  ('internal.platform_name()', 'the signed-in platform staff member''s name'),
  ('internal.platform_check(text[])', 'refuses callers who are not platform staff of the given roles'),
  ('internal.platform_notify(uuid,text,text,text,jsonb)', 'notifies a centre head from the console'),
  ('internal.centre_event(uuid,text,jsonb)', 'logs billing and console events for a centre'),
  ('internal.centre_head(uuid)', 'finds a centre''s head for notices')
) as v(f, r)
where to_regprocedure(f) is not null
on conflict (fn) do update set reason = excluded.reason;
