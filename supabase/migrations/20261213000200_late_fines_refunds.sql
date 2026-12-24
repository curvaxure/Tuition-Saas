-- Unit 29: late fines and refunds. See context/specs/29-late-fines-refunds.md.
--   * Each branch sets late fines: on or off, grace days, amount. Every
--     night an installment overdue by more than the grace days gets one
--     fine (once per installment; a waived fine is not added again).
--   * An Admin with the Fees switch waives a fine with a reason (a
--     waiver tied to that fine) and records refunds (up to what was paid).

-- ---------------------------------------------------------------------
-- 1. Settings
-- ---------------------------------------------------------------------

create table public.fee_fine_settings (
  branch_id uuid primary key references public.branches (id) on delete restrict,
  enabled boolean not null default false,
  grace_days integer not null default 7 check (grace_days between 0 and 90),
  amount_paise bigint not null default 10000 check (amount_paise between 100 and 10000000),
  updated_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.fee_fine_settings is
  'Late fine rule per branch. Written only by save_fine_settings().';

create index fee_fine_settings_updated_by_idx on public.fee_fine_settings (updated_by);

create trigger fee_fine_settings_set_updated_at before update on public.fee_fine_settings
  for each row execute function public.set_updated_at();
create trigger fee_fine_settings_audit after insert or update or delete on public.fee_fine_settings
  for each row execute function public.audit_row('branch_id', 'branch_id');

alter table public.fee_fine_settings enable row level security;
revoke all on table public.fee_fine_settings from anon, authenticated;
grant select on table public.fee_fine_settings to authenticated;
create policy fee_fine_settings_select on public.fee_fine_settings
  for select to authenticated using (public.can_act('fees', branch_id));

-- The rule of a branch (defaults when never saved).
create or replace function public.fine_settings(p_branch uuid)
returns table (enabled boolean, grace_days integer, amount_paise bigint, updated_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.can_act('fees', p_branch) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  return query
  select coalesce(s.enabled, false), coalesce(s.grace_days, 7), coalesce(s.amount_paise, 10000), s.updated_at
  from (select 1) one
  left join public.fee_fine_settings s on s.branch_id = p_branch;
end;
$$;

create or replace function public.save_fine_settings(
  p_branch uuid, p_enabled boolean, p_grace_days integer, p_amount bigint
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.can_act('fees', p_branch) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if p_grace_days is null or p_grace_days not between 0 and 90 then
    raise exception 'Grace days are 0 to 90' using errcode = 'check_violation', hint = 'fine_grace';
  end if;
  if p_amount is null or p_amount not between 100 and 10000000 then
    raise exception 'Enter an amount' using errcode = 'check_violation', hint = 'amount_required';
  end if;
  insert into public.fee_fine_settings as s (branch_id, enabled, grace_days, amount_paise, updated_by)
  values (p_branch, coalesce(p_enabled, false), p_grace_days, p_amount, public.current_user_id())
  on conflict (branch_id) do update
    set enabled = excluded.enabled, grace_days = excluded.grace_days,
        amount_paise = excluded.amount_paise, updated_by = excluded.updated_by;
end;
$$;

-- ---------------------------------------------------------------------
-- 2. Late fines and waivers
-- ---------------------------------------------------------------------

alter table public.fee_adjustments
  add column installment_id uuid references public.fee_installments (id) on delete restrict,
  add column waives_id uuid references public.fee_adjustments (id) on delete restrict,
  add constraint fee_adjustments_late_fee_check check (installment_id is null or kind = 'fine'),
  add constraint fee_adjustments_waives_check check (waives_id is null or kind = 'waiver');

comment on column public.fee_adjustments.installment_id is
  'Set on an automatic late fine: the installment it was charged for (once each).';
comment on column public.fee_adjustments.waives_id is 'The fine this waiver cancels.';

create unique index fee_adjustments_late_fee_key on public.fee_adjustments (installment_id)
  where installment_id is not null;
create unique index fee_adjustments_waives_key on public.fee_adjustments (waives_id)
  where waives_id is not null;

-- Nightly (and callable by the service): one fine for every installment
-- overdue for more than the branch's grace days, in plans of current
-- years, active students only. Tells the student in the app. Returns
-- the number of fines added.
create or replace function public.apply_late_fines()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
  v_count integer := 0;
begin
  for r in
    select fp.id as plan_id, fp.student_id, fp.branch_id, st.installment_id, st.seq, st.due_on,
           fs.amount_paise
    from public.fee_fine_settings fs
    join public.fee_plans fp on fp.branch_id = fs.branch_id
    join public.academic_years y on y.id = fp.academic_year_id
    join public.profiles pr on pr.id = fp.student_id and pr.is_active and pr.deleted_at is null
    cross join lateral public.fee_installment_status(fp.id) st
    where fs.enabled
      and public.today_ist() between y.starts_on and y.ends_on
      and st.status = 'overdue'
      and st.due_on + fs.grace_days < public.today_ist()
      and not exists (select 1 from public.fee_adjustments a where a.installment_id = st.installment_id)
  loop
    insert into public.fee_adjustments (plan_id, kind, amount_paise, reason, installment_id)
    values (r.plan_id, 'fine', r.amount_paise,
            'Late fee: installment ' || r.seq || ' was due on ' || to_char(r.due_on, 'FMDD Mon YYYY'),
            r.installment_id);
    perform public.notify(r.student_id, 'late_fee', 'Late fee added',
      public.format_inr(r.amount_paise) || ' added because installment ' || r.seq
        || ' is not paid yet. Please pay at the office.',
      jsonb_build_object('screen', '/student/me/fees'), r.branch_id, false);
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

revoke execute on function public.apply_late_fines() from public, anon, authenticated;
grant execute on function public.apply_late_fines() to service_role;

do $cron$
begin
  perform cron.schedule('apply-late-fines', '30 19 * * *', 'select public.apply_late_fines()');
end
$cron$;

create or replace function public.waive_fine(p_fine uuid, p_reason text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_fine public.fee_adjustments;
  v_id uuid;
begin
  select * into v_fine from public.fee_adjustments a where a.id = p_fine and a.kind = 'fine' for update;
  if not found then
    raise exception 'Fine not found' using errcode = 'no_data_found';
  end if;
  perform public.fee_plan_for_change(v_fine.plan_id);
  if length(btrim(coalesce(p_reason, ''))) < 3 then
    raise exception 'Write a reason' using errcode = 'check_violation', hint = 'reason_required';
  end if;
  if exists (select 1 from public.fee_adjustments w where w.waives_id = p_fine) then
    raise exception 'This fine is already waived' using errcode = 'check_violation', hint = 'fine_waived';
  end if;
  insert into public.fee_adjustments (plan_id, kind, amount_paise, reason, waives_id, created_by)
  values (v_fine.plan_id, 'waiver', v_fine.amount_paise, btrim(p_reason), p_fine, public.current_user_id())
  returning id into v_id;
  return v_id;
end;
$$;

-- ---------------------------------------------------------------------
-- 3. Refunds
-- ---------------------------------------------------------------------

-- Money given back. At most what was paid less earlier refunds; refunded
-- today or in the last 365 days; a cheque needs its number. Tells the
-- student in the app.
create or replace function public.record_refund(
  p_plan uuid,
  p_amount bigint,
  p_mode text,
  p_reason text,
  p_reference text default null,
  p_refunded_on date default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_plan public.fee_plans := public.fee_plan_for_change(p_plan);
  v_on date := coalesce(p_refunded_on, public.today_ist());
  v_reference text := nullif(btrim(coalesce(p_reference, '')), '');
  t record;
  v_id uuid;
begin
  if p_amount is null or p_amount <= 0 then
    raise exception 'Enter an amount' using errcode = 'check_violation', hint = 'amount_required';
  end if;
  if p_mode is null or p_mode not in ('cash', 'upi', 'bank', 'cheque') then
    raise exception 'Choose how it was paid' using errcode = 'check_violation';
  end if;
  if p_mode = 'cheque' and v_reference is null then
    raise exception 'Write the cheque number' using errcode = 'check_violation', hint = 'reference_required';
  end if;
  if length(btrim(coalesce(p_reason, ''))) < 3 then
    raise exception 'Write a reason' using errcode = 'check_violation', hint = 'reason_required';
  end if;
  if v_on > public.today_ist() or v_on < public.today_ist() - 365 then
    raise exception 'The date must be today or within the last year'
      using errcode = 'check_violation', hint = 'payment_date';
  end if;
  select * into t from public.fee_plan_totals(v_plan.id);
  if p_amount > t.paid_paise - t.refunded_paise then
    raise exception 'This is more than what was paid' using errcode = 'check_violation', hint = 'refund_too_much';
  end if;

  insert into public.refunds (plan_id, amount_paise, mode, reference, reason, refunded_on, created_by)
  values (v_plan.id, p_amount, p_mode, v_reference, btrim(p_reason), v_on, public.current_user_id())
  returning id into v_id;

  perform public.notify(v_plan.student_id, 'refund_recorded', 'Refund recorded',
    public.format_inr(p_amount) || ' refunded on ' || to_char(v_on, 'FMDD Mon YYYY') || '.',
    jsonb_build_object('screen', '/student/me/fees'), v_plan.branch_id, false);
  return v_id;
end;
$$;

-- Refunds of a branch in a date range (at most a year), newest first.
create or replace function public.refunds_between(p_branch uuid, p_from date, p_to date)
returns table (
  refund_id uuid, student_id uuid, full_name text, admission_no text, amount_paise bigint,
  mode text, reference text, reason text, refunded_on date, refunded_by text, created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 366 then
    raise exception 'Choose at most a year' using errcode = 'check_violation', hint = 'range_too_long';
  end if;
  if not public.can_act('fees', p_branch) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  return query
  select rf.id, rf.student_id, pr.full_name, s.admission_no, rf.amount_paise, rf.mode, rf.reference,
         rf.reason, rf.refunded_on, rb.full_name, rf.created_at
  from public.refunds rf
  join public.profiles pr on pr.id = rf.student_id
  join public.students s on s.id = rf.student_id
  left join public.profiles rb on rb.id = rf.created_by
  where rf.branch_id = p_branch and rf.refunded_on between p_from and p_to
  order by rf.created_at desc;
end;
$$;

-- ---------------------------------------------------------------------
-- 4. student_fees() gains refunds, and which fines are late fees or waived
-- ---------------------------------------------------------------------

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
          'created_at', a.created_at, 'late_fee', a.installment_id is not null,
          'waives_id', a.waives_id,
          'waived', exists (select 1 from public.fee_adjustments w where w.waives_id = a.id),
          'created_by', cb.full_name) order by a.created_at), '[]'::jsonb)
        from public.fee_adjustments a
        left join public.profiles cb on cb.id = a.created_by
        where a.plan_id = v_plan.id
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
      'refunds', (
        select coalesce(jsonb_agg(jsonb_build_object(
          'id', rf.id, 'amount_paise', rf.amount_paise, 'mode', rf.mode, 'reference', rf.reference,
          'reason', rf.reason, 'refunded_on', rf.refunded_on, 'refunded_by', rb.full_name,
          'created_at', rf.created_at) order by rf.created_at desc), '[]'::jsonb)
        from public.refunds rf
        left join public.profiles rb on rb.id = rf.created_by
        where rf.plan_id = v_plan.id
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


do $grants$
declare
  f text;
begin
  foreach f in array array[
    'fine_settings(uuid)', 'save_fine_settings(uuid, boolean, integer, bigint)',
    'waive_fine(uuid, text)', 'record_refund(uuid, bigint, text, text, text, date)',
    'refunds_between(uuid, date, date)'
  ] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end
$grants$;
