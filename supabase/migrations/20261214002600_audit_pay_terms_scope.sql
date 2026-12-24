-- Pay terms are teacher pay rows in the audit log: they need the Teacher
-- pay switch, like pay_lines (security audit M1).
create or replace function public.can_read_audit_row(p_table text, p_branch uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select case
      when public.my_role() = 'super_admin' then true
      when public.my_role() <> 'admin' or p_branch is null
        or not (p_branch = any (public.my_branches())) then false
      when p_table in ('batch_fees', 'fee_adjustments', 'fee_fine_settings', 'fee_installments',
                       'fee_plans', 'fee_reminders', 'payments', 'receipts', 'refunds')
        then public.can_act('fees', p_branch)
      when p_table in ('pay_lines', 'pay_periods', 'payouts', 'teachers', 'teacher_pay_terms')
        then public.can_act('teacher_pay', p_branch)
      else true
    end
  ), false);
$$;
