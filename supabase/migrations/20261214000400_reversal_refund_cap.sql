-- A payment cannot be cancelled once refunds use it (security audit M5):
-- after the reversal the plan's net paid must still cover its refunds,
-- the same cap record_refund applies.

create or replace function public.reverse_payment(p_payment uuid, p_reason text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_payment public.payments;
  v_plan public.fee_plans;
  v_number text;
  v_id uuid;
  t record;
begin
  select * into v_payment from public.payments p where p.id = p_payment;
  if not found then
    raise exception 'Payment not found' using errcode = 'no_data_found';
  end if;
  v_plan := public.fee_plan_for_change(v_payment.plan_id);
  if v_payment.amount_paise < 0 then
    raise exception 'A reversal cannot be reversed' using errcode = 'check_violation', hint = 'payment_reversed';
  end if;
  if exists (select 1 from public.payments p where p.reverses_payment_id = p_payment) then
    raise exception 'This payment was already reversed'
      using errcode = 'check_violation', hint = 'payment_reversed';
  end if;
  if length(btrim(coalesce(p_reason, ''))) = 0 then
    raise exception 'Write a reason' using errcode = 'check_violation', hint = 'reason_required';
  end if;
  select * into t from public.fee_plan_totals(v_plan.id);
  if v_payment.amount_paise > t.paid_paise - t.refunded_paise then
    raise exception 'Refunds already use this payment'
      using errcode = 'check_violation', hint = 'payment_refunded';
  end if;

  insert into public.payments (plan_id, amount_paise, mode, reference, paid_on, received_by,
                               reverses_payment_id, reason)
  values (v_plan.id, -v_payment.amount_paise, v_payment.mode, v_payment.reference,
          public.today_ist(), public.current_user_id(), p_payment, btrim(p_reason))
  returning id into v_id;

  select r.number into v_number from public.receipts r where r.payment_id = p_payment;
  perform public.notify(v_plan.student_id, 'fee_reversed',
    'Payment cancelled',
    left('The payment of ' || public.format_inr(v_payment.amount_paise) || ' on '
      || to_char(v_payment.paid_on, 'FMDD Mon YYYY')
      || coalesce(' (receipt ' || v_number || ')', '')
      || ' was cancelled by the centre. Reason: ' || btrim(p_reason), 1000),
    jsonb_build_object('screen', '/student/me/fees'),
    v_plan.branch_id, true);
  return v_id;
end;
$$;
