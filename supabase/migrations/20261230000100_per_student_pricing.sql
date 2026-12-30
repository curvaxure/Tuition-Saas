-- Pricing per student (owner, 2026-12-30).
--
-- A plan's monthly_price_paise and yearly_price_paise are now the price
-- per student (before GST); a centre pays that times its billed students:
-- its active students, at least 1. Plans stay as feature packages with
-- their branch and staff limits; the paid plans no longer cap students.
-- Razorpay bills it as the plan amount times the subscription quantity.

update public.plans set student_limit = null
where not is_internal and not is_custom;

comment on column public.plans.monthly_price_paise is
  'Price per student per month, before GST, in paise; null until the owner sets it.';
comment on column public.plans.yearly_price_paise is
  'Price per student per year, before GST, in paise; null until the owner sets it.';

-- Students a centre is billed for: its active students, at least 1.
create or replace function internal.billed_students(p_centre uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select greatest(1, (select u.students from internal.centre_usage(p_centre) u));
$$;
revoke all on function internal.billed_students(uuid) from public;
grant execute on function internal.billed_students(uuid) to app_definer;

insert into internal.cross_centre_functions (fn, reason) values
  ('internal.billed_students(uuid)', 'counts any centre''s students for billing (console and webhook)')
on conflict (fn) do nothing;

-- Monthly value in the console: the per-student price times the students.
select internal.patch_function(
  'internal.monthly_value(public.centres)'::regprocedure,
  'select case coalesce(c.billing_cycle, ''monthly'')
    when ''yearly'' then round(p.yearly_price_paise / 12.0)::int
    else p.monthly_price_paise end',
  'select (case coalesce(c.billing_cycle, ''monthly'')
    when ''yearly'' then round(p.yearly_price_paise / 12.0)::int
    else p.monthly_price_paise end) * internal.billed_students(c.id)');

-- Change plan card: the total for today's students, and the price per student.
select internal.patch_function(
  'public.billing_quote(text, text)'::regprocedure,
  'v_price := case p_cycle when ''yearly'' then v_to.yearly_price_paise else v_to.monthly_price_paise end;',
  'v_price := (case p_cycle when ''yearly'' then v_to.yearly_price_paise else v_to.monthly_price_paise end)
    * internal.billed_students(v_c.id);');
select internal.patch_function(
  'public.billing_quote(text, text)'::regprocedure,
  '''price_paise'', v_price,',
  '''price_paise'', v_price,
    ''price_per_student_paise'', case p_cycle when ''yearly'' then v_to.yearly_price_paise
                                              else v_to.monthly_price_paise end,
    ''billed_students'', internal.billed_students(v_c.id),');

-- Billing page: billed students and the next bill for them.
select internal.patch_function(
  'public.my_billing()'::regprocedure,
  '''paused_data_days'',',
  '''billed_students'', internal.billed_students(v_c.id),
    ''next_amount_paise'', (case coalesce(v_c.billing_cycle, ''monthly'')
                             when ''yearly'' then v_p.yearly_price_paise
                             else v_p.monthly_price_paise end) * internal.billed_students(v_c.id),
    ''paused_data_days'',');

-- Checkout: the Razorpay subscription quantity.
select internal.patch_function(
  'public.billing_checkout_context(uuid, text, text)'::regprocedure,
  '''centre_id'', v_c.id,',
  '''centre_id'', v_c.id,
    ''quantity'', internal.billed_students(v_c.id),');

-- Webhook: the quantity for the next cycle after each charge.
create or replace function public.billing_quantity_of(p_centre uuid)
returns integer
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_backend() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  return internal.billed_students(p_centre);
end;
$$;
revoke execute on function public.billing_quantity_of(uuid) from public, anon, authenticated;
grant execute on function public.billing_quantity_of(uuid) to service_role;

insert into internal.cross_centre_functions (fn, reason) values
  ('public.billing_quantity_of(uuid)', 'students to bill for the Razorpay webhook')
on conflict (fn) do nothing;

-- Daily quantity sync: Razorpay bills the quantity a subscription holds on
-- the charge day, so each night the job sends today's student count for
-- the next charge. centres.billed_quantity is the last count Razorpay took.
alter table public.centres
  add column billed_quantity integer check (billed_quantity is null or billed_quantity > 0);

-- Subscriptions whose next charge would bill another count than today's
-- students. A downgrade waiting for renewal carries its Razorpay plan, so
-- the quantity change keeps it.
create or replace function public.billing_quantity_drift(p_after uuid default null, p_limit integer default 100)
returns table (centre_id uuid, subscription_id text, quantity integer, pending_plan_id text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_backend() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  return query
  select c.id, c.razorpay_subscription_id, internal.billed_students(c.id),
    case when c.pending_plan is null then null
      when coalesce(c.pending_cycle, c.billing_cycle, 'monthly') = 'yearly' then pp.razorpay_plan_yearly
      else pp.razorpay_plan_monthly end
  from public.centres c
  join public.plans p on p.code = c.plan
  left join public.plans pp on pp.code = c.pending_plan
  where c.status in ('active', 'past_due')
    and c.cancel_at is null
    and c.razorpay_subscription_id is not null
    and not p.is_internal and not p.is_custom
    and internal.billed_students(c.id) is distinct from c.billed_quantity
    and (p_after is null or c.id > p_after)
  order by c.id
  limit least(greatest(coalesce(p_limit, 100), 1), 500);
end;
$$;
revoke execute on function public.billing_quantity_drift(uuid, integer) from public, anon, authenticated;
grant execute on function public.billing_quantity_drift(uuid, integer) to service_role;

-- The count Razorpay now holds for the next charge (checkout, the nightly
-- sync, or the quantity on a charge).
create or replace function public.billing_note_quantity(p_centre uuid, p_quantity integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_backend() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  update public.centres set billed_quantity = greatest(1, p_quantity) where id = p_centre;
end;
$$;
revoke execute on function public.billing_note_quantity(uuid, integer) from public, anon, authenticated;
grant execute on function public.billing_note_quantity(uuid, integer) to service_role;

-- Wakes billing-quantity-sync. Uses the notification secrets: the URL is
-- dispatch_url with the function name swapped.
create or replace function public.kick_billing_quantity_sync()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  url text;
  secret text;
begin
  select s.decrypted_secret into url from vault.decrypted_secrets s where s.name = 'dispatch_url';
  select s.decrypted_secret into secret from vault.decrypted_secrets s where s.name = 'dispatch_secret';
  if url is null or secret is null then
    return;
  end if;
  perform net.http_post(
    url := regexp_replace(url, 'dispatch-notifications/?$', 'billing-quantity-sync'),
    body := '{}'::jsonb,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-dispatch-secret', secret),
    timeout_milliseconds := 10000
  );
end;
$$;
revoke execute on function public.kick_billing_quantity_sync() from public, anon, authenticated;

insert into internal.cross_centre_functions (fn, reason) values
  ('public.billing_quantity_drift(uuid, integer)', 'nightly Razorpay quantity sync over every paid centre'),
  ('public.billing_note_quantity(uuid, integer)', 'records the count Razorpay holds, for the backend'),
  ('public.kick_billing_quantity_sync()', 'reads the Vault secrets to wake billing-quantity-sync')
on conflict (fn) do nothing;

do $$
begin
  -- 20:15 UTC is 01:45 in India, before the day's charges.
  perform cron.schedule('billing-quantity-sync', '15 20 * * *', 'select public.kick_billing_quantity_sync()');
end
$$;

select public.adopt_definer_functions();
