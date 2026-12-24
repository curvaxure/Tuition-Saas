-- Unit 18a: fees ledger. See context/specs/18-fees-backend.md.
--   * A student's fee plan for an academic year copies the batch fee
--     (two installments, amount and due date each) plus an opening due;
--     discounts and scholarships are adjustments.
--   * Money is integer paise. Nothing in the ledger is edited or deleted:
--     a payment is undone by a reversal (a negative payment row).
--   * What a payment covers is computed, not stored: credits go to the
--     opening due, then installment 1, installment 2, then fines (oldest
--     first), so a reversal simply re-runs the sum.
--   * Due now = installments due to date + opening due + fines
--     - discounts - scholarships - waivers - payments + refunds.
--   * Receipt numbers: branch code / year label / running number per
--     branch and year (PUNE/2026-27/0001), from a counter row locked in
--     the payment transaction, so there are no gaps or duplicates.
--   * Staff read and write with the Fees switch (SuperAdmin always); a
--     student reads their own plan, installments, payments and receipts.

-- ---------------------------------------------------------------------
-- 1. Tables
-- ---------------------------------------------------------------------

create table public.fee_plans (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete restrict,
  -- The batch whose fee was copied; branch and year come from it.
  batch_id uuid not null references public.batches (id) on delete restrict,
  branch_id uuid not null references public.branches (id) on delete restrict,
  academic_year_id uuid not null references public.academic_years (id) on delete restrict,
  plan_type text not null default 'installments' check (plan_type in ('installments')),
  -- Carried from last year (unpaid balance).
  opening_due_paise bigint not null default 0 check (opening_due_paise between 0 and 100000000),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (student_id, academic_year_id)
);

comment on table public.fee_plans is
  'A student''s fee for one academic year. Written only by create_fee_plan().';

create table public.fee_installments (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.fee_plans (id) on delete restrict,
  student_id uuid not null references public.students (id) on delete restrict,
  branch_id uuid not null references public.branches (id) on delete restrict,
  academic_year_id uuid not null references public.academic_years (id) on delete restrict,
  seq smallint not null check (seq between 1 and 12),
  amount_paise bigint not null check (amount_paise between 0 and 100000000),
  due_on date not null,
  created_at timestamptz not null default now(),
  unique (plan_id, seq)
);

create table public.fee_adjustments (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.fee_plans (id) on delete restrict,
  student_id uuid not null references public.students (id) on delete restrict,
  branch_id uuid not null references public.branches (id) on delete restrict,
  academic_year_id uuid not null references public.academic_years (id) on delete restrict,
  -- discount, scholarship and waiver lower the fee; fine raises it.
  kind text not null check (kind in ('discount', 'scholarship', 'fine', 'waiver')),
  amount_paise bigint not null check (amount_paise between 1 and 100000000),
  reason text not null check (length(btrim(reason)) between 1 and 300),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.fee_plans (id) on delete restrict,
  student_id uuid not null references public.students (id) on delete restrict,
  branch_id uuid not null references public.branches (id) on delete restrict,
  academic_year_id uuid not null references public.academic_years (id) on delete restrict,
  -- Positive: money received. Negative: the reversal of a payment.
  amount_paise bigint not null check (amount_paise <> 0 and abs(amount_paise) <= 100000000),
  mode text not null check (mode in ('cash', 'upi', 'bank', 'cheque')),
  reference text check (reference is null or length(btrim(reference)) between 1 and 100),
  paid_on date not null,
  received_by uuid references public.profiles (id) on delete set null,
  reverses_payment_id uuid unique references public.payments (id) on delete restrict,
  reason text check (reason is null or length(btrim(reason)) between 1 and 300),
  created_at timestamptz not null default now(),
  constraint payments_reversal_check check (
    (amount_paise > 0 and reverses_payment_id is null and reason is null)
    or (amount_paise < 0 and reverses_payment_id is not null and reason is not null)
  )
);

comment on table public.payments is
  'Money received, and reversals (negative rows). Never updated or deleted. Written only by record_payment() and reverse_payment().';

create table public.receipt_counters (
  branch_id uuid not null references public.branches (id) on delete restrict,
  academic_year_id uuid not null references public.academic_years (id) on delete restrict,
  last_no integer not null default 0 check (last_no >= 0),
  primary key (branch_id, academic_year_id)
);

create table public.receipts (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null unique references public.payments (id) on delete restrict,
  student_id uuid not null references public.students (id) on delete restrict,
  branch_id uuid not null references public.branches (id) on delete restrict,
  academic_year_id uuid not null references public.academic_years (id) on delete restrict,
  running_no integer not null check (running_no > 0),
  number text not null unique,
  -- The PDF on R2, once made by the record-payment function.
  file_id uuid references public.files (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (branch_id, academic_year_id, running_no)
);

-- Refund screens come in Phase 2; the table is here so dues count them.
create table public.refunds (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.fee_plans (id) on delete restrict,
  student_id uuid not null references public.students (id) on delete restrict,
  branch_id uuid not null references public.branches (id) on delete restrict,
  academic_year_id uuid not null references public.academic_years (id) on delete restrict,
  amount_paise bigint not null check (amount_paise between 1 and 100000000),
  mode text not null check (mode in ('cash', 'upi', 'bank', 'cheque')),
  reference text check (reference is null or length(btrim(reference)) between 1 and 100),
  reason text not null check (length(btrim(reason)) between 1 and 300),
  refunded_on date not null,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create index fee_plans_batch_id_idx on public.fee_plans (batch_id);
create index fee_plans_branch_year_idx on public.fee_plans (branch_id, academic_year_id);
create index fee_plans_academic_year_id_idx on public.fee_plans (academic_year_id);
create index fee_plans_created_by_idx on public.fee_plans (created_by);
create index fee_installments_student_id_idx on public.fee_installments (student_id);
create index fee_installments_branch_id_idx on public.fee_installments (branch_id);
create index fee_installments_academic_year_id_idx on public.fee_installments (academic_year_id);
create index fee_adjustments_plan_id_idx on public.fee_adjustments (plan_id);
create index fee_adjustments_student_id_idx on public.fee_adjustments (student_id);
create index fee_adjustments_branch_id_idx on public.fee_adjustments (branch_id);
create index fee_adjustments_academic_year_id_idx on public.fee_adjustments (academic_year_id);
create index fee_adjustments_created_by_idx on public.fee_adjustments (created_by);
create index payments_plan_id_idx on public.payments (plan_id);
create index payments_student_id_idx on public.payments (student_id);
create index payments_branch_paid_on_idx on public.payments (branch_id, paid_on);
create index payments_academic_year_id_idx on public.payments (academic_year_id);
create index payments_received_by_idx on public.payments (received_by);
create index receipt_counters_academic_year_id_idx on public.receipt_counters (academic_year_id);
create index receipts_student_id_idx on public.receipts (student_id);
create index receipts_academic_year_id_idx on public.receipts (academic_year_id);
create index receipts_file_id_idx on public.receipts (file_id);
create index refunds_plan_id_idx on public.refunds (plan_id);
create index refunds_student_id_idx on public.refunds (student_id);
create index refunds_branch_id_idx on public.refunds (branch_id);
create index refunds_academic_year_id_idx on public.refunds (academic_year_id);
create index refunds_created_by_idx on public.refunds (created_by);

create trigger fee_plans_set_updated_at before update on public.fee_plans
  for each row execute function public.set_updated_at();
create trigger fee_plans_10_scope before insert on public.fee_plans
  for each row execute function public.set_batch_scope();
create trigger fee_plans_30_past_year before insert or update or delete on public.fee_plans
  for each row execute function public.guard_past_year();

-- Rows hanging off a plan copy its student, branch and year.
create or replace function public.set_plan_scope()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.fee_plans;
begin
  select * into p from public.fee_plans fp where fp.id = new.plan_id;
  if not found then
    raise exception 'Fee plan not found' using errcode = 'foreign_key_violation';
  end if;
  new.student_id := p.student_id;
  new.branch_id := p.branch_id;
  new.academic_year_id := p.academic_year_id;
  return new;
end;
$$;

revoke execute on function public.set_plan_scope() from public, anon, authenticated;

-- The ledger is append-only.
create or replace function public.ledger_append_only()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception '% rows are never changed or deleted', tg_table_name
    using errcode = 'check_violation', hint = 'ledger_append_only';
end;
$$;

revoke execute on function public.ledger_append_only() from public, anon, authenticated;

do $$
declare
  t text;
begin
  foreach t in array array['fee_installments', 'fee_adjustments', 'payments', 'refunds'] loop
    execute format(
      'create trigger %1$s_10_scope before insert on public.%1$s
         for each row execute function public.set_plan_scope()', t);
    execute format(
      'create trigger %1$s_30_past_year before insert or update or delete on public.%1$s
         for each row execute function public.guard_past_year()', t);
  end loop;
  foreach t in array array['fee_adjustments', 'payments', 'refunds', 'fee_installments'] loop
    execute format(
      'create trigger %1$s_20_append_only before update or delete on public.%1$s
         for each row execute function public.ledger_append_only()', t);
  end loop;
  foreach t in array array['fee_plans', 'fee_installments', 'fee_adjustments', 'payments',
                           'receipts', 'refunds'] loop
    execute format(
      'create trigger %1$s_audit after insert or update or delete on public.%1$s
         for each row execute function public.audit_row()', t);
  end loop;
end;
$$;

-- receipts: only the file link may be filled in later.
create or replace function public.receipt_file_only()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' or (to_jsonb(new) - 'file_id') is distinct from (to_jsonb(old) - 'file_id') then
    raise exception 'receipts are never changed or deleted'
      using errcode = 'check_violation', hint = 'ledger_append_only';
  end if;
  return coalesce(new, old);
end;
$$;

revoke execute on function public.receipt_file_only() from public, anon, authenticated;

create trigger receipts_20_append_only before update or delete on public.receipts
  for each row execute function public.receipt_file_only();

-- ---------------------------------------------------------------------
-- 2. Access: read only; writes go through the functions below
-- ---------------------------------------------------------------------

do $$
declare
  t text;
begin
  foreach t in array array['fee_plans', 'fee_installments', 'fee_adjustments', 'payments',
                           'receipts', 'refunds'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from anon, authenticated', t);
    execute format('grant select on table public.%I to authenticated', t);
    execute format(
      'create policy %1$s_select on public.%1$s for select to authenticated using (
         (student_id = public.current_user_id() and public.my_role() = ''student'')
         or public.can_act(''fees'', branch_id))', t);
  end loop;
end;
$$;

alter table public.receipt_counters enable row level security;
revoke all on table public.receipt_counters from anon, authenticated;

-- Receipt PDFs are files of area 'receipt': Fees staff of the branch
-- and the student the receipt belongs to may open them. Only the
-- record-payment function (service role) attaches them.
alter table public.files drop constraint files_area_check;
alter table public.files add constraint files_area_check check (area in ('logo', 'receipt'));

create or replace function public.can_view_file(p_area text, p_branch uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case p_area
    when 'logo' then public.my_role() = 'super_admin' or public.is_staff_of(p_branch)
    when 'receipt' then public.can_act('fees', p_branch)
    else false
  end;
$$;

drop policy files_select on public.files;
create policy files_select on public.files
  for select to authenticated
  using (
    deleted_at is null
    and (
      (status = 'ready' and public.can_view_file(area, branch_id))
      or (status = 'ready' and area = 'receipt' and public.my_role() = 'student' and exists (
        select 1 from public.receipts r
        where r.file_id = files.id and r.student_id = public.current_user_id()
      ))
      or (status = 'pending' and created_by = public.current_user_id())
    )
  );

-- ---------------------------------------------------------------------
-- 3. Ledger maths
-- ---------------------------------------------------------------------

-- '₹12,500' or '₹12,500.50' (Indian grouping: 1,25,000).
create or replace function public.format_inr(p_paise bigint)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_rupees text := (abs(p_paise) / 100)::text;
  v_paise integer := (abs(p_paise) % 100)::integer;
  v_head text;
  v_tail text;
begin
  if length(v_rupees) > 3 then
    v_tail := right(v_rupees, 3);
    v_head := left(v_rupees, length(v_rupees) - 3);
    v_head := regexp_replace(v_head, '(\d)(?=(\d{2})+$)', '\1,', 'g');
    v_rupees := v_head || ',' || v_tail;
  end if;
  return case when p_paise < 0 then '-' else '' end || '₹' || v_rupees
    || case when v_paise > 0 then '.' || lpad(v_paise::text, 2, '0') else '' end;
end;
$$;

grant execute on function public.format_inr(bigint) to authenticated, service_role;

-- A plan's totals. due_now follows the formula above (may be negative
-- when paid ahead); outstanding is what is left for the whole year.
create or replace function public.fee_plan_totals(p_plan uuid)
returns table (
  opening_paise bigint,
  installments_paise bigint,
  installments_due_paise bigint,
  fines_paise bigint,
  discounts_paise bigint,
  scholarships_paise bigint,
  waivers_paise bigint,
  paid_paise bigint,
  refunded_paise bigint,
  due_now_paise bigint,
  outstanding_paise bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  with p as (select * from public.fee_plans where id = p_plan),
  i as (
    select coalesce(sum(amount_paise), 0)::bigint as total,
           coalesce(sum(amount_paise) filter (where due_on <= public.today_ist()), 0)::bigint as due
    from public.fee_installments where plan_id = p_plan
  ),
  a as (
    select coalesce(sum(amount_paise) filter (where kind = 'fine'), 0)::bigint as fines,
           coalesce(sum(amount_paise) filter (where kind = 'discount'), 0)::bigint as discounts,
           coalesce(sum(amount_paise) filter (where kind = 'scholarship'), 0)::bigint as scholarships,
           coalesce(sum(amount_paise) filter (where kind = 'waiver'), 0)::bigint as waivers
    from public.fee_adjustments where plan_id = p_plan
  ),
  m as (
    select (select coalesce(sum(amount_paise), 0) from public.payments where plan_id = p_plan)::bigint as paid,
           (select coalesce(sum(amount_paise), 0) from public.refunds where plan_id = p_plan)::bigint as refunded
  )
  select p.opening_due_paise, i.total, i.due, a.fines, a.discounts, a.scholarships, a.waivers,
         m.paid, m.refunded,
         i.due + p.opening_due_paise + a.fines - a.discounts - a.scholarships - a.waivers - m.paid + m.refunded,
         i.total + p.opening_due_paise + a.fines - a.discounts - a.scholarships - a.waivers - m.paid + m.refunded
  from p, i, a, m;
$$;

revoke execute on function public.fee_plan_totals(uuid) from public, anon, authenticated;

-- Each installment with what the credits cover, oldest first (credits
-- = discounts, scholarships, waivers and payments, minus refunds; they
-- go to the opening due first). status: paid, part_paid, overdue, due
-- (due today), upcoming.
create or replace function public.fee_installment_status(p_plan uuid)
returns table (
  installment_id uuid,
  seq smallint,
  amount_paise bigint,
  due_on date,
  covered_paise bigint,
  status text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  t record;
  v_left bigint;
  r record;
  v_cover bigint;
begin
  select * into t from public.fee_plan_totals(p_plan);
  v_left := t.discounts_paise + t.scholarships_paise + t.waivers_paise + t.paid_paise - t.refunded_paise
            - t.opening_paise;
  for r in
    select fi.id, fi.seq, fi.amount_paise, fi.due_on
    from public.fee_installments fi where fi.plan_id = p_plan order by fi.seq
  loop
    v_cover := least(greatest(v_left, 0), r.amount_paise);
    v_left := v_left - v_cover;
    installment_id := r.id;
    seq := r.seq;
    amount_paise := r.amount_paise;
    due_on := r.due_on;
    covered_paise := v_cover;
    status := case
      when v_cover >= r.amount_paise then 'paid'
      when r.due_on < public.today_ist() then 'overdue'
      when v_cover > 0 then 'part_paid'
      when r.due_on = public.today_ist() then 'due'
      else 'upcoming'
    end;
    return next;
  end loop;
end;
$$;

revoke execute on function public.fee_installment_status(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 4. Plans and adjustments
-- ---------------------------------------------------------------------

-- Creates the student's plan for their current batch's year from the
-- batch fee. Discount and scholarship (paise) become adjustments with
-- p_note as the reason. Fees switch or SuperAdmin.
create or replace function public.create_fee_plan(
  p_student uuid,
  p_discount bigint default 0,
  p_scholarship bigint default 0,
  p_opening_due bigint default 0,
  p_note text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_batch uuid;
  v_branch uuid;
  v_fee public.batch_fees;
  v_plan uuid;
  v_note text := coalesce(nullif(btrim(coalesce(p_note, '')), ''), 'At admission');
begin
  select e.batch_id, e.branch_id into v_batch, v_branch
  from public.enrolments e where e.student_id = p_student and e.status = 'active';
  if v_batch is null then
    raise exception 'The student is not in a batch' using errcode = 'check_violation', hint = 'fee_no_batch';
  end if;
  if not public.can_act('fees', v_branch) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  select * into v_fee from public.batch_fees bf where bf.batch_id = v_batch;
  if not found then
    raise exception 'The batch has no fee yet' using errcode = 'check_violation', hint = 'batch_fee_missing';
  end if;
  if coalesce(p_discount, 0) < 0 or coalesce(p_scholarship, 0) < 0 or coalesce(p_opening_due, 0) < 0 then
    raise exception 'Amounts cannot be negative' using errcode = 'check_violation';
  end if;
  if coalesce(p_discount, 0) + coalesce(p_scholarship, 0) > v_fee.total_paise then
    raise exception 'Discount and scholarship are more than the fee'
      using errcode = 'check_violation', hint = 'fee_too_much';
  end if;
  if exists (
    select 1 from public.fee_plans fp
    where fp.student_id = p_student and fp.academic_year_id = v_fee.academic_year_id
  ) then
    raise exception 'The student already has a fee plan for this year'
      using errcode = 'unique_violation', hint = 'fee_plan_exists';
  end if;

  insert into public.fee_plans (student_id, batch_id, opening_due_paise, created_by)
  values (p_student, v_batch, coalesce(p_opening_due, 0), public.current_user_id())
  returning id into v_plan;

  insert into public.fee_installments (plan_id, seq, amount_paise, due_on) values
    (v_plan, 1, v_fee.installment_1_paise, v_fee.installment_1_due_on),
    (v_plan, 2, v_fee.installment_2_paise, v_fee.installment_2_due_on);

  if coalesce(p_discount, 0) > 0 then
    insert into public.fee_adjustments (plan_id, kind, amount_paise, reason, created_by)
    values (v_plan, 'discount', p_discount, v_note, public.current_user_id());
  end if;
  if coalesce(p_scholarship, 0) > 0 then
    insert into public.fee_adjustments (plan_id, kind, amount_paise, reason, created_by)
    values (v_plan, 'scholarship', p_scholarship, v_note, public.current_user_id());
  end if;
  return v_plan;
end;
$$;

revoke execute on function public.create_fee_plan(uuid, bigint, bigint, bigint, text) from public, anon;
grant execute on function public.create_fee_plan(uuid, bigint, bigint, bigint, text) to authenticated;

-- Locks a plan for a money change and checks the Fees switch.
create or replace function public.fee_plan_for_change(p_plan uuid)
returns public.fee_plans
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_plan public.fee_plans;
begin
  select * into v_plan from public.fee_plans fp where fp.id = p_plan for update;
  if not found or not public.can_act('fees', v_plan.branch_id) then
    raise exception 'Fee plan not found' using errcode = 'no_data_found';
  end if;
  return v_plan;
end;
$$;

revoke execute on function public.fee_plan_for_change(uuid) from public, anon, authenticated;

-- Adds a discount, scholarship, fine or waiver. Credits may not take the
-- year's balance below zero; a waiver at most cancels the fines.
create or replace function public.add_fee_adjustment(
  p_plan uuid,
  p_kind text,
  p_amount bigint,
  p_reason text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_plan public.fee_plans := public.fee_plan_for_change(p_plan);
  t record;
  v_id uuid;
begin
  if p_kind is null or p_kind not in ('discount', 'scholarship', 'fine', 'waiver') then
    raise exception 'Unknown adjustment' using errcode = 'check_violation';
  end if;
  if p_amount is null or p_amount <= 0 then
    raise exception 'Enter an amount' using errcode = 'check_violation', hint = 'amount_required';
  end if;
  if length(btrim(coalesce(p_reason, ''))) = 0 then
    raise exception 'Write a reason' using errcode = 'check_violation', hint = 'reason_required';
  end if;
  select * into t from public.fee_plan_totals(v_plan.id);
  if p_kind <> 'fine' and p_amount > t.outstanding_paise then
    raise exception 'This is more than the balance for the year'
      using errcode = 'check_violation', hint = 'fee_too_much';
  end if;
  if p_kind = 'waiver' and p_amount > t.fines_paise - t.waivers_paise then
    raise exception 'A waiver can cancel at most the fines'
      using errcode = 'check_violation', hint = 'fee_too_much';
  end if;
  insert into public.fee_adjustments (plan_id, kind, amount_paise, reason, created_by)
  values (v_plan.id, p_kind, p_amount, btrim(p_reason), public.current_user_id())
  returning id into v_id;
  return v_id;
end;
$$;

revoke execute on function public.add_fee_adjustment(uuid, text, bigint, text) from public, anon;
grant execute on function public.add_fee_adjustment(uuid, text, bigint, text) to authenticated;

-- ---------------------------------------------------------------------
-- 5. Payments and receipts
-- ---------------------------------------------------------------------

-- Records money received and gives it the next receipt number. At most
-- the year's balance; paid today or in the last 365 days; a cheque
-- needs its number in p_reference.
create or replace function public.record_payment(
  p_plan uuid,
  p_amount bigint,
  p_mode text,
  p_reference text default null,
  p_paid_on date default null
)
returns table (payment_id uuid, receipt_id uuid, receipt_number text)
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
  if v_paid_on > public.today_ist() or v_paid_on < public.today_ist() - 365 then
    raise exception 'The date must be today or within the last year'
      using errcode = 'check_violation', hint = 'payment_date';
  end if;
  select * into t from public.fee_plan_totals(v_plan.id);
  if p_amount > t.outstanding_paise then
    raise exception 'This is more than the balance for the year'
      using errcode = 'check_violation', hint = 'fee_too_much';
  end if;

  insert into public.payments (plan_id, amount_paise, mode, reference, paid_on, received_by)
  values (v_plan.id, p_amount, p_mode, v_reference, v_paid_on, public.current_user_id())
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
  return next;
end;
$$;

revoke execute on function public.record_payment(uuid, bigint, text, text, date) from public, anon;
grant execute on function public.record_payment(uuid, bigint, text, text, date) to authenticated;

-- Undoes a payment with a negative entry (same mode, today). Once per
-- payment; a reason is required. The student is told.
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

revoke execute on function public.reverse_payment(uuid, text) from public, anon;
grant execute on function public.reverse_payment(uuid, text) to authenticated;

-- Everything the receipt PDF prints. Service role only (the
-- record-payment function, after record_payment succeeded as the caller).
create or replace function public.receipt_for_pdf(p_receipt uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'receipt_id', r.id,
    'number', r.number,
    'branch_id', r.branch_id,
    'academic_year_id', r.academic_year_id,
    'year_label', y.label,
    'branch_name', b.name,
    'branch_address', b.address,
    'branch_phone', b.phone,
    'logo_key', (select f.object_key from public.branding br
                 join public.files f on f.id = br.logo_file_id and f.deleted_at is null
                 where br.branch_id = r.branch_id),
    'logo_mime', (select f.mime_type from public.branding br
                  join public.files f on f.id = br.logo_file_id and f.deleted_at is null
                  where br.branch_id = r.branch_id),
    'footer', (select br.receipt_footer from public.branding br where br.branch_id = r.branch_id),
    'student_id', r.student_id,
    'student_name', pr.full_name,
    'admission_no', s.admission_no,
    'parent_name', s.parent_name,
    'batch_name', bt.name,
    'amount_paise', p.amount_paise,
    'mode', p.mode,
    'reference', p.reference,
    'paid_on', p.paid_on,
    'received_by', rb.full_name,
    'created_at', r.created_at,
    'installments', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'seq', st.seq, 'amount_paise', st.amount_paise, 'due_on', st.due_on,
        'covered_paise', st.covered_paise, 'status', st.status) order by st.seq), '[]'::jsonb)
      from public.fee_installment_status(p.plan_id) st
    ),
    'outstanding_paise', (select t.outstanding_paise from public.fee_plan_totals(p.plan_id) t)
  )
  from public.receipts r
  join public.payments p on p.id = r.payment_id
  join public.branches b on b.id = r.branch_id
  join public.academic_years y on y.id = r.academic_year_id
  join public.students s on s.id = r.student_id
  join public.profiles pr on pr.id = r.student_id
  join public.fee_plans fp on fp.id = p.plan_id
  join public.batches bt on bt.id = fp.batch_id
  left join public.profiles rb on rb.id = p.received_by
  where r.id = p_receipt;
$$;

revoke execute on function public.receipt_for_pdf(uuid) from public, anon, authenticated;
grant execute on function public.receipt_for_pdf(uuid) to service_role;

-- Links the PDF the function uploaded (service role only).
create or replace function public.attach_receipt_file(p_receipt uuid, p_key text, p_size integer)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_receipt public.receipts;
  v_by uuid;
  v_file uuid;
begin
  select * into v_receipt from public.receipts r where r.id = p_receipt for update;
  if not found then
    raise exception 'Receipt not found' using errcode = 'no_data_found';
  end if;
  select p.received_by into v_by from public.payments p where p.id = v_receipt.payment_id;
  insert into public.files (branch_id, academic_year_id, area, object_key, mime_type, size_bytes,
                            original_name, status, created_by)
  values (v_receipt.branch_id, v_receipt.academic_year_id, 'receipt', p_key, 'application/pdf',
          p_size, 'Receipt ' || replace(v_receipt.number, '/', '-') || '.pdf', 'ready',
          coalesce(v_by, v_receipt.student_id))
  returning id into v_file;
  if v_receipt.file_id is not null then
    update public.files set deleted_at = now() where id = v_receipt.file_id;
  end if;
  update public.receipts set file_id = v_file where id = p_receipt;
  return v_file;
end;
$$;

revoke execute on function public.attach_receipt_file(uuid, text, integer) from public, anon, authenticated;
grant execute on function public.attach_receipt_file(uuid, text, integer) to service_role;

-- ---------------------------------------------------------------------
-- 6. Reads
-- ---------------------------------------------------------------------

-- One student's fees for a year (default: the year of their current
-- batch, else their latest plan): plan, totals, installments,
-- adjustments, payments with receipts. For the student and Fees staff of
-- their branch. Null when there is no plan.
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
      )
    )
  );
end;
$$;

revoke execute on function public.student_fees(uuid, uuid) from public, anon;
grant execute on function public.student_fees(uuid, uuid) to authenticated;

-- Dues of a branch's plans in current academic years (all the caller's
-- branches when p_branch is null): one row per plan. overdue_days counts
-- from the oldest installment that is past due and not covered.
create or replace function public.fee_dues(p_branch uuid default null)
returns table (
  plan_id uuid,
  student_id uuid,
  full_name text,
  admission_no text,
  batch_name text,
  branch_id uuid,
  total_paise bigint,
  due_now_paise bigint,
  outstanding_paise bigint,
  installments_due integer,
  overdue_days integer,
  last_paid_on date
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
  select fp.id, fp.student_id, pr.full_name, s.admission_no, b.name, fp.branch_id,
         t.installments_paise + t.opening_paise + t.fines_paise
           - t.discounts_paise - t.scholarships_paise - t.waivers_paise,
         t.due_now_paise, t.outstanding_paise,
         (select count(*)::int from public.fee_installment_status(fp.id) st
          where st.status in ('overdue', 'due')),
         (select (public.today_ist() - min(st.due_on))::int from public.fee_installment_status(fp.id) st
          where st.status = 'overdue'),
         (select max(p.paid_on) from public.payments p where p.plan_id = fp.id and p.amount_paise > 0)
  from public.fee_plans fp
  join public.academic_years y on y.id = fp.academic_year_id
  join public.profiles pr on pr.id = fp.student_id
  join public.students s on s.id = fp.student_id
  join public.batches b on b.id = fp.batch_id
  cross join lateral public.fee_plan_totals(fp.id) t
  where public.can_act('fees', fp.branch_id)
    and (p_branch is null or fp.branch_id = p_branch)
    and y.ends_on >= public.today_ist() - 60
    and pr.deleted_at is null
  order by t.due_now_paise desc, lower(pr.full_name);
end;
$$;

revoke execute on function public.fee_dues(uuid) from public, anon;
grant execute on function public.fee_dues(uuid) to authenticated;

-- Payments (and reversals) recorded in a branch from p_from to p_to
-- (at most 366 days), newest first: the Payments tab and the daily
-- collection check.
create or replace function public.payments_between(p_branch uuid, p_from date, p_to date)
returns table (
  payment_id uuid,
  student_id uuid,
  full_name text,
  admission_no text,
  amount_paise bigint,
  mode text,
  reference text,
  paid_on date,
  received_by text,
  receipt_id uuid,
  receipt_number text,
  receipt_file_id uuid,
  reverses_payment_id uuid,
  reversed boolean,
  reason text,
  created_at timestamptz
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
  select p.id, p.student_id, pr.full_name, s.admission_no, p.amount_paise, p.mode, p.reference,
         p.paid_on, rb.full_name, r.id, r.number, r.file_id, p.reverses_payment_id,
         exists (select 1 from public.payments x where x.reverses_payment_id = p.id),
         p.reason, p.created_at
  from public.payments p
  join public.profiles pr on pr.id = p.student_id
  join public.students s on s.id = p.student_id
  left join public.profiles rb on rb.id = p.received_by
  left join public.receipts r on r.payment_id = p.id
  where p.branch_id = p_branch
    and p.paid_on between p_from and p_to
  order by p.created_at desc;
end;
$$;

revoke execute on function public.payments_between(uuid, date, date) from public, anon;
grant execute on function public.payments_between(uuid, date, date) to authenticated;
