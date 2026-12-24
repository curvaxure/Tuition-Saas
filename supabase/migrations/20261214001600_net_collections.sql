-- "Net collections" means payments - cancellations - refunds everywhere
-- (owner decision 2026-12-14). The Fee collection report lists refunds
-- as their own rows (negative amounts), and every row says what it is,
-- so its total matches the dashboard.

drop function public.report_fee_collection(uuid, date, date);

create function public.report_fee_collection(p_branch uuid, p_from date, p_to date)
returns table (
  paid_on date,
  entry text,
  branch_name text,
  receipt_number text,
  full_name text,
  admission_no text,
  batch_name text,
  mode text,
  reference text,
  amount_paise bigint,
  received_by text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  perform public.check_report_access(p_branch, true);
  perform public.check_report_range(p_from, p_to);
  return query
    select x.paid_on, x.entry, x.branch_name, x.receipt_number, x.full_name, x.admission_no,
           x.batch_name, x.mode, x.reference, x.amount_paise, x.received_by
    from (
      select p.paid_on, case when p.amount_paise < 0 then 'Cancelled' else 'Payment' end as entry,
             br.name as branch_name, r.number as receipt_number, pr.full_name, s.admission_no,
             b.name as batch_name, p.mode, p.reference, p.amount_paise, rb.full_name as received_by,
             p.created_at
      from public.payments p
      join public.fee_plans fp on fp.id = p.plan_id
      join public.batches b on b.id = fp.batch_id
      join public.branches br on br.id = p.branch_id
      join public.profiles pr on pr.id = p.student_id
      join public.students s on s.id = p.student_id
      left join public.receipts r on r.payment_id = p.id
      left join public.profiles rb on rb.id = p.received_by
      where (p_branch is null or p.branch_id = p_branch)
        and p.paid_on between p_from and p_to
      union all
      select rf.refunded_on, 'Refund', br.name, null, pr.full_name, s.admission_no,
             b.name, rf.mode, rf.reference, -rf.amount_paise, rb.full_name, rf.created_at
      from public.refunds rf
      join public.fee_plans fp on fp.id = rf.plan_id
      join public.batches b on b.id = fp.batch_id
      join public.branches br on br.id = rf.branch_id
      join public.profiles pr on pr.id = rf.student_id
      join public.students s on s.id = rf.student_id
      left join public.profiles rb on rb.id = rf.created_by
      where (p_branch is null or rf.branch_id = p_branch)
        and rf.refunded_on between p_from and p_to
    ) x
    order by x.paid_on, x.created_at;
end;
$$;

revoke execute on function public.report_fee_collection(uuid, date, date) from public, anon;
grant execute on function public.report_fee_collection(uuid, date, date) to authenticated;
