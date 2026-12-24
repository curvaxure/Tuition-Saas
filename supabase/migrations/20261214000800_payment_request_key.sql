-- A payment sent twice (the answer was lost and the form retried) is
-- recorded once (functional audit F03). The app names each payment it
-- is entering with a request key; a second call with the same key
-- returns the first payment, marked replayed, so the Edge Function
-- neither makes the PDF again nor writes to the parent again.

alter table public.payments add column request_key uuid unique;

drop function public.record_payment(uuid, bigint, text, text, date);

create or replace function public.record_payment(
  p_plan uuid,
  p_amount bigint,
  p_mode text,
  p_reference text default null,
  p_paid_on date default null,
  p_key uuid default null
)
returns table (payment_id uuid, receipt_id uuid, receipt_number text, replayed boolean)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_plan public.fee_plans := public.fee_plan_for_change(p_plan);
  v_paid_on date := coalesce(p_paid_on, public.today_ist());
  v_reference text := nullif(btrim(coalesce(p_reference, '')), '');
  t record;
  v_payment uuid;
  v_no integer;
  v_number text;
  v_receipt uuid;
  v_old public.payments;
begin
  -- The plan is locked (fee_plan_for_change), so a parallel retry waits
  -- here and then finds the first payment.
  if p_key is not null then
    select * into v_old from public.payments p where p.request_key = p_key;
    if found then
      if v_old.plan_id <> v_plan.id or v_old.amount_paise <> p_amount then
        raise exception 'This request was already used' using errcode = 'check_violation';
      end if;
      payment_id := v_old.id;
      select r.id, r.number into receipt_id, receipt_number
      from public.receipts r where r.payment_id = v_old.id;
      replayed := true;
      return next;
      return;
    end if;
  end if;
  if p_amount is null or p_amount <= 0 then
    raise exception 'Enter an amount' using errcode = 'check_violation', hint = 'amount_required';
  end if;
  if p_mode is null or p_mode not in ('cash', 'upi', 'bank', 'cheque') then
    raise exception 'Choose how it was paid' using errcode = 'check_violation';
  end if;
  if p_mode = 'cheque' and v_reference is null then
    raise exception 'Write the cheque number' using errcode = 'check_violation', hint = 'reference_required';
  end if;
  if v_paid_on > public.today_ist() or v_paid_on < public.today_ist() - 365 then
    raise exception 'The date must be today or within the last year'
      using errcode = 'check_violation', hint = 'payment_date';
  end if;
  select * into t from public.fee_plan_totals(v_plan.id);
  if p_amount > t.outstanding_paise then
    raise exception 'This is more than the balance for the year'
      using errcode = 'check_violation', hint = 'fee_too_much';
  end if;

  insert into public.payments (plan_id, amount_paise, mode, reference, paid_on, received_by, request_key)
  values (v_plan.id, p_amount, p_mode, v_reference, v_paid_on, public.current_user_id(), p_key)
  returning id into v_payment;

  insert into public.receipt_counters as rc (branch_id, academic_year_id, last_no)
  values (v_plan.branch_id, v_plan.academic_year_id, 1)
  on conflict (branch_id, academic_year_id) do update set last_no = rc.last_no + 1
  returning last_no into v_no;

  select b.code || '/' || y.label || '/' || lpad(v_no::text, 4, '0') into v_number
  from public.branches b, public.academic_years y
  where b.id = v_plan.branch_id and y.id = v_plan.academic_year_id;

  insert into public.receipts (payment_id, student_id, branch_id, academic_year_id, running_no, number)
  values (v_payment, v_plan.student_id, v_plan.branch_id, v_plan.academic_year_id, v_no, v_number)
  returning id into v_receipt;

  payment_id := v_payment;
  receipt_id := v_receipt;
  receipt_number := v_number;
  replayed := false;
  return next;
end;
$$;

revoke execute on function public.record_payment(uuid, bigint, text, text, date, uuid) from public, anon;
grant execute on function public.record_payment(uuid, bigint, text, text, date, uuid) to authenticated;
