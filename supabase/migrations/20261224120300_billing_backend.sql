-- Backend side of plan checkout (SaaS unit M2b): what the billing-checkout
-- and razorpay-webhook Edge Functions read and write with the service role.
-- The money rules stay here; the functions only talk to Razorpay.

-- What checkout needs about a centre and the plan picked.
create or replace function public.billing_checkout_context(p_centre uuid, p_plan text, p_cycle text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_c public.centres;
  v_cur public.plans;
  v_to public.plans;
begin
  if not public.is_backend() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  select * into v_c from public.centres c where c.id = p_centre;
  if v_c.id is null then
    raise exception 'Centre not found' using errcode = 'no_data_found';
  end if;
  select * into v_cur from public.plans p where p.code = v_c.plan;
  select * into v_to from public.plans p where p.code = p_plan;
  return jsonb_build_object(
    'centre_id', v_c.id,
    'code', v_c.code,
    'state', internal.centre_state(v_c),
    'subscription_id', v_c.razorpay_subscription_id,
    'current_plan', v_c.plan,
    'current_sort', v_cur.sort,
    'current_internal', v_cur.is_internal,
    'cycle', v_c.billing_cycle,
    'current_period_end', v_c.current_period_end,
    'cancel_at', v_c.cancel_at,
    'target_sort', v_to.sort,
    'target_custom', v_to.is_custom,
    'target_internal', v_to.is_internal,
    'razorpay_plan', case p_cycle when 'yearly' then v_to.razorpay_plan_yearly
                                  else v_to.razorpay_plan_monthly end
  );
end;
$$;

-- A new subscription was made (or changed) for the centre.
create or replace function public.billing_set_subscription(
  p_centre uuid, p_subscription text, p_pending_plan text default null, p_pending_cycle text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_backend() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  update public.centres set
    razorpay_subscription_id = p_subscription,
    pending_plan = p_pending_plan,
    pending_cycle = p_pending_cycle
  where id = p_centre;
  if p_pending_plan is not null then
    perform set_config('app.centre_id', p_centre::text, true);
    insert into public.centre_events (centre_id, kind, detail)
    values (p_centre, 'plan_changed', jsonb_build_object('to', p_pending_plan, 'at_renewal', true));
    perform set_config('app.centre_id', '', true);
  end if;
end;
$$;

-- Cancel at the end of the period (p_cancel_at), or undo it (null).
create or replace function public.billing_set_cancel(p_centre uuid, p_cancel_at timestamptz)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_backend() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  update public.centres set cancel_at = p_cancel_at where id = p_centre;
  perform set_config('app.centre_id', p_centre::text, true);
  insert into public.centre_events (centre_id, kind, detail)
  values (p_centre, case when p_cancel_at is null then 'cancel_undone' else 'cancel_scheduled' end,
          jsonb_build_object('at', p_cancel_at));
  perform set_config('app.centre_id', '', true);
end;
$$;

-- The centre a Razorpay subscription belongs to.
create or replace function public.billing_centre_of(p_subscription text)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select c.id from public.centres c
  where c.razorpay_subscription_id = p_subscription and public.is_backend();
$$;

-- Subscription state changes from the webhook.
--   activated / resumed: active, period end from Razorpay
--   pending / halted:    a renewal failed (Razorpay retries); past due
--   cancelled / completed: plan ends at the period end
create or replace function public.billing_subscription_event(
  p_centre uuid, p_event text, p_period_end timestamptz default null, p_reason text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_backend() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  perform set_config('app.centre_id', p_centre::text, true);
  case p_event
    when 'activated', 'resumed' then
      update public.centres set status = 'active',
        current_period_end = coalesce(p_period_end, current_period_end),
        past_due_since = null, paused_at = null, paused_reason = null
      where id = p_centre;
    when 'pending', 'halted' then
      update public.centres set status = 'past_due', past_due_since = coalesce(past_due_since, now())
      where id = p_centre and status <> 'closed';
      insert into public.centre_events (centre_id, kind, detail)
      values (p_centre, 'payment_failed', jsonb_build_object('reason', p_reason, 'event', p_event));
    when 'payment_failed' then
      insert into public.centre_events (centre_id, kind, detail)
      values (p_centre, 'payment_failed', jsonb_build_object('reason', p_reason, 'event', p_event));
    when 'cancelled', 'completed' then
      update public.centres set cancel_at = coalesce(cancel_at, p_period_end, current_period_end, now())
      where id = p_centre;
    else
      null;
  end case;
  perform set_config('app.centre_id', '', true);
end;
$$;

-- A coupon used at checkout (once per centre).
create or replace function public.billing_redeem_coupon(p_centre uuid, p_coupon uuid, p_plan text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_backend() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  perform set_config('app.centre_id', p_centre::text, true);
  insert into public.coupon_redemptions (coupon_id, centre_id, plan_code)
  values (p_coupon, p_centre, p_plan)
  on conflict (coupon_id, centre_id) do nothing;
  perform set_config('app.centre_id', '', true);
end;
$$;

-- Our plan and period for a Razorpay plan id (after an upgrade the
-- subscription's notes still name the first plan).
create or replace function public.billing_plan_of(p_razorpay_plan text)
returns table (code text, cycle text)
language sql
stable
security definer
set search_path = ''
as $$
  select p.code, case when p.razorpay_plan_yearly = p_razorpay_plan then 'yearly' else 'monthly' end
  from public.plans p
  where public.is_backend()
    and (p.razorpay_plan_monthly = p_razorpay_plan or p.razorpay_plan_yearly = p_razorpay_plan)
  limit 1;
$$;

-- Each webhook event once: true the first time its id is seen.
create or replace function public.billing_log_event(p_event_id text, p_event text, p_centre uuid, p_payload jsonb)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_backend() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  insert into internal.billing_events (event_id, event, centre_id, payload)
  values (p_event_id, p_event, p_centre, p_payload)
  on conflict (event_id) do nothing;
  return found;
end;
$$;

-- Everything an invoice PDF shows, for the Centre head of its centre.
create or replace function public.invoice_for_pdf(p_invoice uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if internal.account_role() is distinct from 'super_admin' then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  return (
    select jsonb_build_object(
      'id', i.id, 'number', i.number, 'issued_on', i.issued_on, 'period_start', i.period_start,
      'period_end', i.period_end, 'description', i.description,
      'limits', (select jsonb_build_object('students', p.student_limit, 'branches', p.branch_limit)
                 from public.plans p where p.code = i.plan_code),
      'taxable_paise', i.taxable_paise, 'cgst_paise', i.cgst_paise, 'sgst_paise', i.sgst_paise,
      'igst_paise', i.igst_paise, 'total_paise', i.total_paise, 'status', i.status,
      'paid_via', i.paid_via, 'billed_to', i.billed_to, 'supplier', i.supplier,
      'centre_id', i.centre_id)
    from public.invoices i
    where i.id = p_invoice and i.centre_id = public.my_centre());
end;
$$;

do $$
declare
  f text;
begin
  foreach f in array array[
    'public.billing_checkout_context(uuid, text, text)',
    'public.billing_set_subscription(uuid, text, text, text)',
    'public.billing_set_cancel(uuid, timestamptz)',
    'public.billing_centre_of(text)',
    'public.billing_subscription_event(uuid, text, timestamptz, text)',
    'public.billing_redeem_coupon(uuid, uuid, text)',
    'public.billing_plan_of(text)',
    'public.billing_log_event(text, text, uuid, jsonb)'
  ] loop
    execute format('revoke execute on function %s from public, anon, authenticated, app_definer', f);
    execute format('grant execute on function %s to service_role', f);
    execute format('insert into internal.cross_centre_functions values (%L::regprocedure)', f);
  end loop;
end;
$$;

revoke execute on function public.invoice_for_pdf(uuid) from public, anon;
grant execute on function public.invoice_for_pdf(uuid) to authenticated;

select public.adopt_definer_functions();
