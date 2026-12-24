-- Unit 19a: fee reminders, sent only when an Admin with the Fees switch
-- chooses students on the Dues tab (never automatically). Each reminder
-- is an inbox item, a push and an email to the parent, and a row in
-- fee_reminders that shows on the student's fee history.
-- See context/specs/19-fees-screens.md.

create table public.fee_reminders (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.fee_plans (id) on delete restrict,
  student_id uuid not null references public.students (id) on delete restrict,
  branch_id uuid not null references public.branches (id) on delete restrict,
  academic_year_id uuid not null references public.academic_years (id) on delete restrict,
  amount_paise bigint not null check (amount_paise > 0),
  message text not null check (length(message) between 1 and 500),
  -- 'app' (inbox and push) or 'app_email' (and an email to the parent).
  channel text not null check (channel in ('app', 'app_email')),
  sent_by uuid references public.profiles (id) on delete set null,
  sent_at timestamptz not null default now()
);

comment on table public.fee_reminders is
  'Fee reminders an Admin sent. Written only by send_fee_reminders().';

create index fee_reminders_plan_id_idx on public.fee_reminders (plan_id, sent_at);
create index fee_reminders_student_id_idx on public.fee_reminders (student_id);
create index fee_reminders_branch_id_idx on public.fee_reminders (branch_id);
create index fee_reminders_academic_year_id_idx on public.fee_reminders (academic_year_id);
create index fee_reminders_sent_by_idx on public.fee_reminders (sent_by);

create trigger fee_reminders_10_scope before insert on public.fee_reminders
  for each row execute function public.set_plan_scope();
create trigger fee_reminders_20_append_only before update or delete on public.fee_reminders
  for each row execute function public.ledger_append_only();
create trigger fee_reminders_audit after insert or update or delete on public.fee_reminders
  for each row execute function public.audit_row();

alter table public.fee_reminders enable row level security;
revoke all on table public.fee_reminders from anon, authenticated;
grant select on table public.fee_reminders to authenticated;
create policy fee_reminders_select on public.fee_reminders
  for select to authenticated
  using (
    (student_id = public.current_user_id() and public.my_role() = 'student')
    or public.can_act('fees', branch_id)
  );

-- The polite text for a plan's pending fee, or null when nothing is due:
-- one installment → "Installment 2 of ₹12,500 is pending. Please pay at
-- the front desk."; more → "Fees of ₹30,000 are pending (installments 1
-- and 2). …".
create or replace function public.fee_reminder_text(p_plan uuid)
returns table (amount_paise bigint, message text)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_due bigint;
  v_rows record;
  v_count integer;
  v_seqs text;
  v_one record;
begin
  select t.due_now_paise into v_due from public.fee_plan_totals(p_plan) t;
  if coalesce(v_due, 0) <= 0 then
    return;
  end if;
  select count(*)::int, string_agg(st.seq::text, ' and ' order by st.seq)
    into v_count, v_seqs
  from public.fee_installment_status(p_plan) st
  where st.status in ('overdue', 'due');
  amount_paise := v_due;
  if v_count = 1 then
    select st.seq into v_one from public.fee_installment_status(p_plan) st
    where st.status in ('overdue', 'due');
    message := 'Installment ' || v_one.seq || ' of ' || public.format_inr(v_due)
      || ' is pending. Please pay at the front desk.';
  elsif v_count > 1 then
    message := 'Fees of ' || public.format_inr(v_due) || ' are pending (installments '
      || v_seqs || '). Please pay at the front desk.';
  else
    message := 'Fees of ' || public.format_inr(v_due) || ' are pending. Please pay at the front desk.';
  end if;
  return next;
end;
$$;

revoke execute on function public.fee_reminder_text(uuid) from public, anon, authenticated;

-- What each chosen student would get (for the preview before sending).
create or replace function public.fee_reminder_preview(p_plans uuid[])
returns table (plan_id uuid, full_name text, amount_paise bigint, message text, sent_today boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if cardinality(coalesce(p_plans, '{}')) > 500 then
    raise exception 'At most 500 students at a time' using errcode = 'check_violation';
  end if;
  return query
  select fp.id, pr.full_name, rt.amount_paise, rt.message,
         exists (select 1 from public.fee_reminders r
                 where r.plan_id = fp.id
                   and (r.sent_at at time zone 'Asia/Kolkata')::date = public.today_ist())
  from public.fee_plans fp
  join public.profiles pr on pr.id = fp.student_id
  cross join lateral public.fee_reminder_text(fp.id) rt
  where fp.id = any (p_plans)
    and public.can_act('fees', fp.branch_id)
  order by lower(pr.full_name);
end;
$$;

revoke execute on function public.fee_reminder_preview(uuid[]) from public, anon;
grant execute on function public.fee_reminder_preview(uuid[]) to authenticated;

-- Sends the reminders. Skips plans with nothing due ('nothing_due'),
-- plans reminded already today ('sent_today') and students who cannot
-- sign in ('inactive'). Returns one row per plan asked for.
create or replace function public.send_fee_reminders(p_plans uuid[])
returns table (plan_id uuid, sent boolean, skipped text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_plan public.fee_plans;
  v_text record;
  v_notice uuid;
  v_email boolean;
begin
  if cardinality(coalesce(p_plans, '{}')) = 0 or cardinality(p_plans) > 500 then
    raise exception 'Choose 1 to 500 students' using errcode = 'check_violation';
  end if;
  foreach v_id in array p_plans loop
    plan_id := v_id;
    sent := false;
    skipped := null;
    select * into v_plan from public.fee_plans fp where fp.id = v_id for update;
    if not found or not public.can_act('fees', v_plan.branch_id) then
      raise exception 'Fee plan not found' using errcode = 'no_data_found';
    end if;
    select * into v_text from public.fee_reminder_text(v_id);
    if v_text.message is null then
      skipped := 'nothing_due';
    elsif exists (select 1 from public.fee_reminders r
                  where r.plan_id = v_id
                    and (r.sent_at at time zone 'Asia/Kolkata')::date = public.today_ist()) then
      skipped := 'sent_today';
    else
      v_notice := public.notify(v_plan.student_id, 'fee_reminder', 'Fee reminder', v_text.message,
        jsonb_build_object('screen', '/student/me/fees'), v_plan.branch_id, true);
      if v_notice is null then
        skipped := 'inactive';
      else
        v_email := exists (select 1 from public.notification_outbox o
                           where o.notification_id = v_notice and o.channel = 'email');
        insert into public.fee_reminders (plan_id, amount_paise, message, channel, sent_by)
        values (v_id, v_text.amount_paise, v_text.message,
                case when v_email then 'app_email' else 'app' end, public.current_user_id());
        sent := true;
      end if;
    end if;
    return next;
  end loop;
end;
$$;

revoke execute on function public.send_fee_reminders(uuid[]) from public, anon;
grant execute on function public.send_fee_reminders(uuid[]) to authenticated;

-- student_fees() gains the reminders sent for the plan, newest first.
create or replace function public.student_fees(p_student uuid, p_year uuid default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_plan public.fee_plans;
begin
  select * into v_plan from public.fee_plans fp
  where fp.student_id = p_student
    and (p_year is null or fp.academic_year_id = p_year)
  order by (fp.batch_id = (select e.batch_id from public.enrolments e
                           where e.student_id = p_student and e.status = 'active')) desc nulls last,
           fp.created_at desc
  limit 1;

  if not (
    (p_student = public.current_user_id() and public.my_role() = 'student')
    or public.can_act('fees', coalesce(v_plan.branch_id,
         (select s.branch_id from public.students s where s.id = p_student)))
  ) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if v_plan.id is null then
    return null;
  end if;

  return (
    select jsonb_build_object(
      'plan_id', v_plan.id,
      'academic_year_id', v_plan.academic_year_id,
      'year_label', (select y.label from public.academic_years y where y.id = v_plan.academic_year_id),
      'batch_name', (select b.name from public.batches b where b.id = v_plan.batch_id),
      'totals', (select to_jsonb(t) from public.fee_plan_totals(v_plan.id) t),
      'installments', (
        select coalesce(jsonb_agg(to_jsonb(st) order by st.seq), '[]'::jsonb)
        from public.fee_installment_status(v_plan.id) st
      ),
      'adjustments', (
        select coalesce(jsonb_agg(jsonb_build_object(
          'id', a.id, 'kind', a.kind, 'amount_paise', a.amount_paise, 'reason', a.reason,
          'created_at', a.created_at) order by a.created_at), '[]'::jsonb)
        from public.fee_adjustments a where a.plan_id = v_plan.id
      ),
      'payments', (
        select coalesce(jsonb_agg(jsonb_build_object(
          'id', p.id, 'amount_paise', p.amount_paise, 'mode', p.mode, 'reference', p.reference,
          'paid_on', p.paid_on, 'reason', p.reason, 'reverses_payment_id', p.reverses_payment_id,
          'reversed', exists (select 1 from public.payments x where x.reverses_payment_id = p.id),
          'receipt_id', r.id, 'receipt_number', r.number, 'receipt_file_id', r.file_id,
          'received_by', rb.full_name, 'created_at', p.created_at)
          order by p.created_at desc), '[]'::jsonb)
        from public.payments p
        left join public.receipts r on r.payment_id = p.id
        left join public.profiles rb on rb.id = p.received_by
        where p.plan_id = v_plan.id
      ),
      'reminders', (
        select coalesce(jsonb_agg(jsonb_build_object(
          'id', fr.id, 'amount_paise', fr.amount_paise, 'message', fr.message,
          'channel', fr.channel, 'sent_by', sb.full_name, 'sent_at', fr.sent_at)
          order by fr.sent_at desc), '[]'::jsonb)
        from public.fee_reminders fr
        left join public.profiles sb on sb.id = fr.sent_by
        where fr.plan_id = v_plan.id
      )
    )
  );
end;
$$;
