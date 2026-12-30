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

select public.adopt_definer_functions();
