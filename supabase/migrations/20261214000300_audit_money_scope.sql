-- The audit log hides money rows from Admins without the switch (security
-- audit M1): fee rows need Fees for the branch, teacher pay rows need
-- Teacher pay. The SuperAdmin still reads every row.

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
      when p_table in ('pay_lines', 'pay_periods', 'payouts', 'teachers')
        then public.can_act('teacher_pay', p_branch)
      else true
    end
  ), false);
$$;

revoke execute on function public.can_read_audit_row(text, uuid) from public, anon;
grant execute on function public.can_read_audit_row(text, uuid) to authenticated;

create or replace function public.audit_list(
  p_branch uuid default null,
  p_table text default null,
  p_from date default null,
  p_to date default null,
  p_before bigint default null,
  p_limit integer default 50
)
returns table (
  id bigint,
  occurred_at timestamptz,
  actor_id uuid,
  actor_name text,
  table_name text,
  row_id text,
  action text,
  branch_id uuid,
  branch_name text,
  changed text[],
  before jsonb,
  after jsonb
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if coalesce(public.my_role(), '') not in ('super_admin', 'admin') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;

  return query
  select a.id, a.occurred_at, a.actor_id, p.full_name, a.table_name, a.row_id, a.action,
         a.branch_id, b.name,
         case when a.action = 'update' then
           (select coalesce(array_agg(k order by k), '{}')
            from jsonb_object_keys(coalesce(a.after, '{}'::jsonb)) k
            where k not in ('updated_at')
              and (a.before -> k) is distinct from (a.after -> k))
         end,
         a.before, a.after
  from public.audit_log a
  left join public.profiles p on p.id = a.actor_id
  left join public.branches b on b.id = a.branch_id
  where public.can_read_audit_row(a.table_name, a.branch_id)
    and (p_branch is null or a.branch_id = p_branch)
    and (p_table is null or a.table_name = p_table)
    and (p_from is null or a.occurred_at >= (p_from::timestamp at time zone 'Asia/Kolkata'))
    and (p_to is null or a.occurred_at < ((p_to + 1)::timestamp at time zone 'Asia/Kolkata'))
    and (p_before is null or a.id < p_before)
  order by a.id desc
  limit least(greatest(coalesce(p_limit, 50), 1), 200);
end;
$$;

create or replace function public.audit_tables()
returns setof text
language sql
stable
security definer
set search_path = ''
as $$
  select distinct a.table_name
  from public.audit_log a
  where public.can_read_audit_row(a.table_name, a.branch_id)
  order by 1;
$$;
