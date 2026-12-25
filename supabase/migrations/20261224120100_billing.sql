-- Plans, billing and plan states (SaaS unit M2a, context/specs/M2-plans-billing-console.md).
--   * plans: prices, limits and features per plan (the console edits them).
--   * centres: billing columns; status gains 'paused'.
--   * centre_state(): the effective state from the dates; my_gate() answers
--     'paused' for everyone in a paused centre, so every gated policy refuses.
--   * usage against limits; plan_feature_enabled(); a trigger refuses new
--     students, staff logins and branches over the plan's limits.
--   * invoices (GST), coupons, Razorpay webhook log, support access grants
--     and sessions, support tickets.
-- Additive: no existing column or table is dropped.

-- ---------------------------------------------------------------------
-- Plans
-- ---------------------------------------------------------------------

create table public.plans (
  code text primary key check (code ~ '^[a-z][a-z0-9_]{1,29}$'),
  name text not null check (length(btrim(name)) between 1 and 40),
  audience text not null default '' check (length(audience) <= 80),
  sort integer not null default 0,
  -- Prices before GST in paise; null until the owner sets them.
  monthly_price_paise integer check (monthly_price_paise is null or monthly_price_paise > 0),
  yearly_price_paise integer check (yearly_price_paise is null or yearly_price_paise > 0),
  -- Limits; null means no limit.
  student_limit integer check (student_limit is null or student_limit > 0),
  branch_limit integer check (branch_limit is null or branch_limit > 0),
  staff_limit integer check (staff_limit is null or staff_limit > 0),
  storage_gb integer check (storage_gb is null or storage_gb > 0),
  features text[] not null default '{}',
  show_on_website boolean not null default true,
  -- Priced per customer ("Talk to us"): never bought in the app.
  is_custom boolean not null default false,
  -- The trial: not shown, not bought.
  is_internal boolean not null default false,
  razorpay_plan_monthly text check (razorpay_plan_monthly is null or razorpay_plan_monthly ~ '^plan_[A-Za-z0-9]+$'),
  razorpay_plan_yearly text check (razorpay_plan_yearly is null or razorpay_plan_yearly ~ '^plan_[A-Za-z0-9]+$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint plans_features_known check (features <@ array[
    'attendance', 'fees', 'content', 'chat', 'exams', 'teacherPayLeave', 'enquiries',
    'customDomain', 'auditExport', 'prioritySupport']::text[])
);

create trigger plans_set_updated_at
  before update on public.plans
  for each row execute function public.set_updated_at();

-- Suggested limits (spec M2); prices stay null (placeholders).
insert into public.plans (code, name, audience, sort, student_limit, branch_limit, staff_limit,
                          storage_gb, features, show_on_website, is_custom, is_internal) values
  ('trial', 'Free trial', 'Every feature for 14 days', 0, 300, 3, 15, 50,
   array['attendance', 'fees', 'content', 'chat', 'exams', 'teacherPayLeave', 'enquiries',
         'customDomain', 'auditExport', 'prioritySupport'], false, false, true),
  ('starter', 'Solo', 'For solo tutors', 1, 50, 1, 2, 5,
   array['attendance', 'fees', 'content', 'chat'], true, false, false),
  ('growth', 'Institute', 'For coaching institutes', 2, 300, 3, 15, 50,
   array['attendance', 'fees', 'content', 'chat', 'exams', 'teacherPayLeave', 'enquiries'],
   true, false, false),
  ('pro', 'Pro', 'For large institutes', 3, 1000, null, null, 200,
   array['attendance', 'fees', 'content', 'chat', 'exams', 'teacherPayLeave', 'enquiries',
         'customDomain', 'auditExport', 'prioritySupport'], true, false, false),
  ('enterprise', 'Enterprise', 'For chains of centres', 4, null, null, null, null,
   array['attendance', 'fees', 'content', 'chat', 'exams', 'teacherPayLeave', 'enquiries',
         'customDomain', 'auditExport', 'prioritySupport'], true, true, false);

-- Company settings the invoices and screens need (placeholders).
create table public.platform_settings (
  key text primary key check (key ~ '^[a-z_]{2,40}$'),
  value jsonb not null,
  updated_at timestamptz not null default now()
);

insert into public.platform_settings (key, value) values
  ('company', jsonb_build_object('name', '[Your company name]', 'address', '[YOUR ADDRESS]',
                                 'gstin', '[YOUR GSTIN]', 'state', 'Maharashtra',
                                 'sac', '[SAC CODE]', 'brand', '[Your brand]')),
  -- Percent saved on yearly billing, shown as "[X]%" while null.
  ('yearly_saving_pct', 'null'::jsonb),
  -- Days a paused centre's data is kept (guess; canvas says [X]).
  ('paused_data_days', '60'::jsonb),
  -- Days a past-due centre keeps working while Razorpay retries.
  ('past_due_grace_days', '7'::jsonb);

-- ---------------------------------------------------------------------
-- Centre billing columns
-- ---------------------------------------------------------------------

alter table public.centres drop constraint centres_status_check;
alter table public.centres add constraint centres_status_check
  check (status in ('trial', 'active', 'past_due', 'cancelled', 'paused', 'closed'));
alter table public.centres drop constraint centres_plan_check;

alter table public.centres
  add column staff_limit integer check (staff_limit is null or staff_limit > 0),
  add column storage_gb integer check (storage_gb is null or storage_gb > 0),
  -- Usable until then, then paused (a cancelled plan).
  add column cancel_at timestamptz,
  add column past_due_since timestamptz,
  add column paused_at timestamptz,
  add column paused_reason text check (paused_reason is null or paused_reason in
    ('trial_ended', 'cancelled', 'unpaid', 'platform')),
  -- Plan change waiting for the renewal (a downgrade).
  add column pending_plan text references public.plans (code) on update cascade,
  add column pending_cycle text check (pending_cycle is null or pending_cycle in ('monthly', 'yearly')),
  add column payment_method text check (payment_method is null or length(payment_method) <= 80),
  add column billing_name text check (billing_name is null or length(btrim(billing_name)) between 1 and 120),
  add column billing_address text check (billing_address is null or length(btrim(billing_address)) between 1 and 300),
  add column billing_state text check (billing_state is null or length(btrim(billing_state)) between 2 and 60),
  add column gstin text check (gstin is null or gstin ~ '^[0-9]{2}[A-Z0-9]{10}[0-9A-Z]Z[0-9A-Z]$'),
  add column razorpay_customer_id text,
  add column razorpay_subscription_id text unique,
  -- A failed renewal the company asked Razorpay to try again.
  add column retry_requested_at timestamptz,
  -- Closed by the company; deleted after this date unless undone.
  add column delete_after timestamptz;

alter table public.centres
  add constraint centres_plan_fkey foreign key (plan) references public.plans (code) on update cascade;

-- ---------------------------------------------------------------------
-- Effective state and limits
-- ---------------------------------------------------------------------

-- trial | active | past_due | cancelled | paused | closed, worked out from
-- the dates too, so a trial that ended is paused at once (billing_tick()
-- writes the status every hour for the console lists).
create or replace function internal.centre_state(c public.centres)
returns text
language sql
stable
set search_path = ''
as $$
  select case
    when c.status = 'closed' then 'closed'
    when c.status = 'paused' then 'paused'
    when c.status = 'trial' and c.trial_ends_at is not null and c.trial_ends_at <= now() then 'paused'
    when c.cancel_at is not null and c.cancel_at <= now() then 'paused'
    when c.status = 'past_due' and c.past_due_since is not null
         and c.past_due_since + make_interval(days => coalesce(
           (select (s.value #>> '{}')::int from public.platform_settings s where s.key = 'past_due_grace_days'), 7))
             <= now() then 'paused'
    when c.cancel_at is not null then 'cancelled'
    else c.status
  end;
$$;

create or replace function internal.centre_state_of(p_centre uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select internal.centre_state(c) from public.centres c where c.id = p_centre;
$$;

-- The caller's centre: its name and state. Ungated (the paused page reads it).
create or replace function public.my_centre_state()
returns table (centre_id uuid, code text, name text, state text, trial_ends_at timestamptz,
               cancel_at timestamptz, paused_reason text, data_kept_until timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, c.code, c.name, internal.centre_state(c), c.trial_ends_at, c.cancel_at,
         coalesce(c.paused_reason,
           case when c.status = 'trial' then 'trial_ended'
                when c.cancel_at is not null then 'cancelled'
                when c.status = 'past_due' then 'unpaid' end),
         coalesce(c.paused_at, c.cancel_at, c.trial_ends_at, now())
           + make_interval(days => coalesce(
               (select (s.value #>> '{}')::int from public.platform_settings s where s.key = 'paused_data_days'), 60))
  from public.centres c
  where c.id = public.my_centre();
$$;

-- The caller's role ignoring the gates (public.my_account_role() is owned
-- by app_definer, so a paused centre's gate hides the profile from it).
create or replace function internal.account_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select p.role from public.profiles p
  where p.id = public.current_user_id() and p.is_active and p.deleted_at is null;
$$;

-- Everyone in a paused or closed centre stops at the 'paused' gate: every
-- policy that uses my_role() (gated by my_gate_ok()) then refuses.
create or replace function public.my_gate()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when internal.centre_state_of(p.centre_id) in ('paused', 'closed') then 'paused'
    when p.must_change_password then 'change_password'
    when p.role = 'student' and not exists (
      select 1
      from public.consents c
      join public.policy_versions v on v.id = c.policy_version_id
      where c.student_id = p.id
        and v.is_current
        and c.method = 'app'
        and c.withdrawn_at is null
    ) then 'consent'
    else 'ok'
  end
  from public.profiles p
  where p.id = public.current_user_id()
    and p.is_active
    and p.deleted_at is null;
$$;

-- Limits of a centre: the plan's, or for a custom plan the centre's own.
create or replace function internal.centre_limits(p_centre uuid)
returns table (students integer, branches integer, staff integer, storage_gb integer)
language sql
stable
security definer
set search_path = ''
as $$
  select case when p.is_custom then c.student_limit else p.student_limit end,
         case when p.is_custom then c.branch_limit else p.branch_limit end,
         case when p.is_custom then c.staff_limit else p.staff_limit end,
         case when p.is_custom then c.storage_gb else p.storage_gb end
  from public.centres c join public.plans p on p.code = c.plan
  where c.id = p_centre;
$$;

-- What a centre uses: active students, branches, active staff logins
-- (Centre head, office staff, teachers) and stored file bytes.
create or replace function internal.centre_usage(p_centre uuid)
returns table (students integer, branches integer, staff integer, storage_bytes bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select
    (select count(*)::int from public.profiles p
     where p.centre_id = p_centre and p.role = 'student' and p.is_active and p.deleted_at is null),
    (select count(*)::int from public.branches b where b.centre_id = p_centre),
    (select count(*)::int from public.profiles p
     where p.centre_id = p_centre and p.role in ('super_admin', 'admin', 'teacher')
       and p.is_active and p.deleted_at is null),
    (select coalesce(sum(f.size_bytes), 0)::bigint from public.files f
     where f.centre_id = p_centre and f.deleted_at is null and f.status = 'ready');
$$;

-- True when the caller's plan includes the feature (every feature during
-- the trial). Used by screens to show the "upgrade to unlock" page.
create or replace function public.plan_feature_enabled(p_feature text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select p_feature = any (p.features)
    from public.centres c join public.plans p on p.code = c.plan
    where c.id = public.my_centre()), false);
$$;

-- What every signed-in person may know about their plan: the name, state,
-- features and the next bigger plan (for "Upgrade to …").
create or replace function public.my_plan()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'plan', p.code,
    'plan_name', p.name,
    'state', internal.centre_state(c),
    'features', to_jsonb(p.features),
    'trial_ends_at', c.trial_ends_at,
    -- Counts only (the "limit reached" page for office staff too).
    'limits', (select jsonb_build_object('students', l.students, 'branches', l.branches, 'staff', l.staff)
               from internal.centre_limits(c.id) l),
    'usage', (select jsonb_build_object('students', u.students, 'branches', u.branches, 'staff', u.staff)
              from internal.centre_usage(c.id) u),
    'next_plan', (select jsonb_build_object('code', n.code, 'name', n.name)
                  from public.plans n
                  where not n.is_internal and n.sort > case when p.is_internal then 1 else p.sort end
                    and n.show_on_website
                  order by n.sort limit 1),
    'feature_plans', (select jsonb_object_agg(f, (
                        select n.name from public.plans n
                        where not n.is_internal and f = any (n.features) and n.show_on_website
                        order by n.sort limit 1))
                      from unnest(array['attendance', 'fees', 'content', 'chat', 'exams',
                                        'teacherPayLeave', 'enquiries', 'customDomain',
                                        'auditExport', 'prioritySupport']) f))
  from public.centres c join public.plans p on p.code = c.plan
  where c.id = public.my_centre();
$$;

-- New students, staff logins and branches stop at the plan's limits (hint
-- plan_limit). An AFTER trigger, so permission errors (RLS) come first.
-- Backend work (sign up, imports by the company, tests) is not limited
-- here; the app's own writes always run as the caller.
create or replace function internal.check_plan_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_limit integer;
  v_used integer;
  v_kind text;
begin
  if public.is_backend() then
    return null;
  end if;
  if tg_table_name = 'branches' then
    v_kind := 'branches';
    select l.branches into v_limit from internal.centre_limits(new.centre_id) l;
    select u.branches into v_used from internal.centre_usage(new.centre_id) u;
  elsif new.role = 'student' then
    v_kind := 'students';
    select l.students into v_limit from internal.centre_limits(new.centre_id) l;
    select u.students into v_used from internal.centre_usage(new.centre_id) u;
  else
    v_kind := 'staff';
    select l.staff into v_limit from internal.centre_limits(new.centre_id) l;
    select u.staff into v_used from internal.centre_usage(new.centre_id) u;
  end if;
  -- The new row is counted already.
  if v_limit is not null and v_used > v_limit then
    raise exception 'The plan allows % %', v_limit, v_kind
      using errcode = 'check_violation', hint = 'plan_limit', detail = v_kind;
  end if;
  return null;
end;
$$;

create trigger zzz_plan_limit
  after insert on public.branches
  for each row execute function internal.check_plan_limit();
create trigger zzz_plan_limit
  after insert on public.profiles
  for each row execute function internal.check_plan_limit();
-- Re-activating someone counts again.
create trigger zzz_plan_limit_reactivate
  after update of is_active on public.profiles
  for each row when (new.is_active and not old.is_active)
  execute function internal.check_plan_limit();

-- The demo centre the single-centre data was moved into (S02; local seed
-- and the old staging only) has no limits, so its seed data fits.
update public.centres set plan = 'enterprise' where code = 'demo' and plan = 'growth';

-- ---------------------------------------------------------------------
-- Invoices
-- ---------------------------------------------------------------------

create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  centre_id uuid not null references public.centres (id) on delete restrict,
  number text not null unique check (number ~ '^INV-[0-9]{4}-[0-9]{4,}$'),
  issued_on date not null default (now() at time zone 'Asia/Kolkata')::date,
  period_start date,
  period_end date,
  plan_code text,
  cycle text check (cycle is null or cycle in ('monthly', 'yearly')),
  description text not null check (length(btrim(description)) between 1 and 200),
  taxable_paise integer not null check (taxable_paise >= 0),
  cgst_paise integer not null default 0 check (cgst_paise >= 0),
  sgst_paise integer not null default 0 check (sgst_paise >= 0),
  igst_paise integer not null default 0 check (igst_paise >= 0),
  total_paise integer not null check (total_paise >= 0),
  status text not null default 'paid' check (status in ('paid', 'due', 'failed', 'refunded', 'void')),
  paid_via text check (paid_via is null or length(paid_via) <= 80),
  razorpay_payment_id text unique,
  razorpay_invoice_id text,
  coupon_code text,
  discount_paise integer not null default 0 check (discount_paise >= 0),
  -- Copies taken when the invoice is made (later edits don't change it).
  billed_to jsonb not null default '{}',
  supplier jsonb not null default '{}',
  pdf_key text,
  created_at timestamptz not null default now(),
  check (total_paise = taxable_paise + cgst_paise + sgst_paise + igst_paise)
);

select internal.tenant_table('public.invoices');
-- Added after tenant_table(): plans are not centre rows.
alter table public.invoices
  add constraint invoices_plan_code_fkey foreign key (plan_code) references public.plans (code) on update cascade;
create index invoices_centre_issued_idx on public.invoices (centre_id, issued_on desc);

create table internal.invoice_counters (
  year integer primary key,
  last_no integer not null default 0
);

-- Taxes on a price before GST: CGST + SGST inside the company's state, else IGST.
create or replace function internal.gst_split(p_taxable integer, p_state text)
returns table (cgst integer, sgst integer, igst integer)
language sql
stable
set search_path = ''
as $$
  select case when same then round(p_taxable * 0.09)::int else 0 end,
         case when same then round(p_taxable * 0.09)::int else 0 end,
         case when same then 0 else round(p_taxable * 0.18)::int end
  from (select coalesce(lower(btrim(p_state)) = lower((select s.value ->> 'state'
          from public.platform_settings s where s.key = 'company')), true) as same) x;
$$;

-- Makes a paid invoice for a Razorpay payment (webhook, service role).
-- p_total is what Razorpay charged (GST included); the split is worked back.
-- A repeat of the same payment id returns the first invoice.
create or replace function public.record_billing_payment(
  p_centre uuid,
  p_payment_id text,
  p_total_paise integer,
  p_plan text,
  p_cycle text,
  p_period_start date,
  p_period_end date,
  p_paid_via text,
  p_razorpay_invoice text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_c public.centres;
  v_taxable integer;
  v_tax record;
  v_year integer := extract(year from (now() at time zone 'Asia/Kolkata'))::int;
  v_no integer;
  v_plan public.plans;
begin
  if not public.is_backend() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  select i.id into v_id from public.invoices i where i.razorpay_payment_id = p_payment_id;
  if v_id is not null then
    return v_id;
  end if;
  select * into v_c from public.centres c where c.id = p_centre for update;
  if v_c.id is null then
    raise exception 'Centre not found' using errcode = 'no_data_found';
  end if;
  select * into v_plan from public.plans p where p.code = p_plan;

  v_taxable := round(p_total_paise / 1.18)::int;
  select * into v_tax from internal.gst_split(v_taxable, v_c.billing_state);
  -- Rounding: the total is what was charged; the last paisa goes to the taxable value.
  v_taxable := p_total_paise - v_tax.cgst - v_tax.sgst - v_tax.igst;

  insert into internal.invoice_counters (year, last_no) values (v_year, 1)
  on conflict (year) do update set last_no = internal.invoice_counters.last_no + 1
  returning last_no into v_no;

  perform set_config('app.centre_id', p_centre::text, true);
  insert into public.invoices (centre_id, number, period_start, period_end, plan_code, cycle,
                               description, taxable_paise, cgst_paise, sgst_paise, igst_paise,
                               total_paise, status, paid_via, razorpay_payment_id,
                               razorpay_invoice_id, billed_to, supplier)
  values (p_centre, 'INV-' || v_year || '-' || lpad(v_no::text, 4, '0'), p_period_start, p_period_end,
          p_plan, p_cycle,
          coalesce(v_plan.name, p_plan) || ' plan, ' || coalesce(p_cycle, 'monthly'),
          v_taxable, v_tax.cgst, v_tax.sgst, v_tax.igst, p_total_paise, 'paid', p_paid_via,
          p_payment_id, p_razorpay_invoice,
          jsonb_build_object('name', coalesce(v_c.billing_name, v_c.name),
                             'address', v_c.billing_address, 'gstin', v_c.gstin,
                             'state', v_c.billing_state),
          (select s.value from public.platform_settings s where s.key = 'company'))
  returning id into v_id;

  update public.centres set
    status = 'active', plan = p_plan, billing_cycle = p_cycle,
    current_period_end = (p_period_end + 1)::timestamp at time zone 'Asia/Kolkata',
    past_due_since = null, paused_at = null, paused_reason = null, retry_requested_at = null,
    payment_method = coalesce(p_paid_via, payment_method),
    pending_plan = null, pending_cycle = null
  where id = p_centre;
  insert into public.centre_events (centre_id, kind, detail)
  values (p_centre, 'paid', jsonb_build_object('invoice', 'INV-' || v_year || '-' || lpad(v_no::text, 4, '0')));
  perform set_config('app.centre_id', '', true);
  return v_id;
end;
$$;

-- ---------------------------------------------------------------------
-- What happened to a centre (console Activity tab; company only)
-- ---------------------------------------------------------------------

create table public.centre_events (
  id uuid primary key default gen_random_uuid(),
  centre_id uuid not null references public.centres (id) on delete restrict,
  kind text not null check (kind in ('signed_up', 'paid', 'payment_failed', 'plan_changed',
    'cancel_scheduled', 'cancel_undone', 'paused', 'resumed', 'trial_extended',
    'support_session', 'delete_scheduled', 'delete_cancelled', 'delete_due', 'imported')),
  detail jsonb not null default '{}',
  actor_id uuid,
  created_at timestamptz not null default now()
);
select internal.tenant_table('public.centre_events');
create index centre_events_centre_idx on public.centre_events (centre_id, created_at desc);

-- Private notes of the company's team about a centre (never shown to it).
create table public.centre_notes (
  centre_id uuid primary key references public.centres (id) on delete restrict,
  body text not null default '' check (length(body) <= 4000),
  updated_by uuid,
  updated_at timestamptz not null default now()
);
select internal.tenant_table('public.centre_notes');

-- Razorpay webhook events, once each (service role only).
create table internal.billing_events (
  event_id text primary key,
  event text not null,
  centre_id uuid,
  payload jsonb not null,
  received_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Coupons
-- ---------------------------------------------------------------------

create table public.coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null check (code ~ '^[A-Z0-9][A-Z0-9_-]{2,23}$'),
  kind text not null check (kind in ('percent', 'amount', 'free_months')),
  -- percent: 1-100; amount: paise; free_months: 1-24.
  value integer not null check (value > 0),
  -- Empty: every plan.
  plans text[] not null default '{}',
  valid_until date,
  max_uses integer check (max_uses is null or max_uses > 0),
  is_live boolean not null default true,
  razorpay_offer_id text check (razorpay_offer_id is null or razorpay_offer_id ~ '^offer_[A-Za-z0-9]+$'),
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  check (kind <> 'percent' or value <= 100),
  check (kind <> 'free_months' or value <= 24)
);
create unique index coupons_code_live_key on public.coupons (code) where deleted_at is null;
create trigger coupons_set_updated_at
  before update on public.coupons
  for each row execute function public.set_updated_at();

create table public.coupon_redemptions (
  id uuid primary key default gen_random_uuid(),
  coupon_id uuid not null,
  centre_id uuid not null references public.centres (id) on delete restrict,
  plan_code text,
  created_at timestamptz not null default now(),
  unique (coupon_id, centre_id)
);
select internal.tenant_table('public.coupon_redemptions');
alter table public.coupon_redemptions
  add constraint coupon_redemptions_coupon_id_fkey foreign key (coupon_id) references public.coupons (id) on delete restrict;
create index coupon_redemptions_coupon_idx on public.coupon_redemptions (coupon_id);

-- Whether a coupon applies to a plan for the caller's centre.
create or replace function public.coupon_quote(p_code text, p_plan text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v public.coupons;
  v_used integer;
begin
  if internal.account_role() is distinct from 'super_admin' then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  select * into v from public.coupons c
  where c.code = upper(btrim(p_code)) and c.deleted_at is null;
  if v.id is null or not v.is_live
     or (v.valid_until is not null and v.valid_until < public.today_ist())
     or (cardinality(v.plans) > 0 and not p_plan = any (v.plans)) then
    raise exception 'Coupon not valid' using errcode = 'check_violation', hint = 'coupon_invalid';
  end if;
  select count(*)::int into v_used from public.coupon_redemptions r where r.coupon_id = v.id;
  if (v.max_uses is not null and v_used >= v.max_uses)
     or exists (select 1 from public.coupon_redemptions r
                where r.coupon_id = v.id and r.centre_id = public.my_centre()) then
    raise exception 'Coupon not valid' using errcode = 'check_violation', hint = 'coupon_invalid';
  end if;
  return jsonb_build_object('id', v.id, 'code', v.code, 'kind', v.kind, 'value', v.value,
                            'razorpay_offer_id', v.razorpay_offer_id);
end;
$$;

-- ---------------------------------------------------------------------
-- Billing for the Centre head
-- ---------------------------------------------------------------------

-- Everything the Plan and billing page shows. Centre head only; works
-- while the centre is paused (my_account_role is not gated).
create or replace function public.my_billing()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_c public.centres;
  v_p public.plans;
  v_l record;
  v_u record;
begin
  if internal.account_role() is distinct from 'super_admin' then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  select * into v_c from public.centres c where c.id = public.my_centre();
  select * into v_p from public.plans p where p.code = v_c.plan;
  select * into v_l from internal.centre_limits(v_c.id) l;
  select * into v_u from internal.centre_usage(v_c.id) u;
  return jsonb_build_object(
    'centre', jsonb_build_object('name', v_c.name, 'code', v_c.code, 'kind', v_c.kind),
    'plan', jsonb_build_object('code', v_p.code, 'name', v_p.name, 'is_internal', v_p.is_internal,
                               'is_custom', v_p.is_custom,
                               'monthly_price_paise', v_p.monthly_price_paise,
                               'yearly_price_paise', v_p.yearly_price_paise),
    'state', internal.centre_state(v_c),
    'cycle', v_c.billing_cycle,
    'trial_ends_at', v_c.trial_ends_at,
    'current_period_end', v_c.current_period_end,
    'cancel_at', v_c.cancel_at,
    'pending_plan', v_c.pending_plan,
    'pending_cycle', v_c.pending_cycle,
    'payment_method', v_c.payment_method,
    'has_subscription', v_c.razorpay_subscription_id is not null,
    'billing', jsonb_build_object('name', coalesce(v_c.billing_name, v_c.name),
                                  'address', v_c.billing_address, 'state', v_c.billing_state,
                                  'gstin', v_c.gstin),
    'limits', jsonb_build_object('students', v_l.students, 'branches', v_l.branches,
                                 'staff', v_l.staff, 'storage_gb', v_l.storage_gb),
    'usage', jsonb_build_object('students', v_u.students, 'branches', v_u.branches,
                                'staff', v_u.staff, 'storage_bytes', v_u.storage_bytes),
    'yearly_saving_pct', (select s.value from public.platform_settings s where s.key = 'yearly_saving_pct'),
    'paused_data_days', (select s.value from public.platform_settings s where s.key = 'paused_data_days')
  );
end;
$$;

-- Plans a centre can pick (also the website's pricing page, anon).
create or replace function public.public_plans()
returns table (code text, name text, audience text, sort integer, monthly_price_paise integer,
               yearly_price_paise integer, student_limit integer, branch_limit integer,
               staff_limit integer, storage_gb integer, features text[], is_custom boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select p.code, p.name, p.audience, p.sort, p.monthly_price_paise, p.yearly_price_paise,
         p.student_limit, p.branch_limit, p.staff_limit, p.storage_gb, p.features, p.is_custom
  from public.plans p
  where p.show_on_website and not p.is_internal
  order by p.sort;
$$;

-- Name, address, state and GSTIN on invoices. Centre head only.
create or replace function public.save_billing_details(
  p_name text, p_address text, p_state text, p_gstin text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if internal.account_role() is distinct from 'super_admin' then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  update public.centres set
    billing_name = nullif(btrim(coalesce(p_name, '')), ''),
    billing_address = nullif(btrim(coalesce(p_address, '')), ''),
    billing_state = nullif(btrim(coalesce(p_state, '')), ''),
    gstin = nullif(upper(btrim(coalesce(p_gstin, ''))), '')
  where id = public.my_centre();
end;
$$;

-- Whether the centre fits a plan today, and what the change means
-- (Change plan card). kind: same | new | upgrade | downgrade | yearly | custom.
create or replace function public.billing_quote(p_plan text, p_cycle text)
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
  v_u record;
  v_kind text;
  v_state text;
  v_price integer;
begin
  if internal.account_role() is distinct from 'super_admin' then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if p_cycle not in ('monthly', 'yearly') then
    raise exception 'Pick monthly or yearly' using errcode = 'check_violation';
  end if;
  select * into v_c from public.centres c where c.id = public.my_centre();
  select * into v_cur from public.plans p where p.code = v_c.plan;
  select * into v_to from public.plans p where p.code = p_plan and not p.is_internal;
  if v_to.code is null then
    raise exception 'Plan not found' using errcode = 'no_data_found';
  end if;
  select * into v_u from internal.centre_usage(v_c.id) u;
  v_state := internal.centre_state(v_c);
  v_price := case p_cycle when 'yearly' then v_to.yearly_price_paise else v_to.monthly_price_paise end;
  v_kind := case
    when v_to.is_custom then 'custom'
    when v_state in ('trial', 'paused') or v_c.razorpay_subscription_id is null or v_cur.is_internal then 'new'
    when v_to.code = v_cur.code and p_cycle = coalesce(v_c.billing_cycle, 'monthly') then 'same'
    when v_to.code = v_cur.code then 'yearly'
    when v_to.sort > v_cur.sort then 'upgrade'
    else 'downgrade'
  end;
  return jsonb_build_object(
    'kind', v_kind,
    'fits', (v_to.student_limit is null or v_u.students <= v_to.student_limit)
            and (v_to.branch_limit is null or v_u.branches <= v_to.branch_limit)
            and (v_to.staff_limit is null or v_u.staff <= v_to.staff_limit),
    'students', v_u.students, 'branches', v_u.branches, 'staff', v_u.staff,
    'plan', jsonb_build_object('code', v_to.code, 'name', v_to.name,
                               'student_limit', v_to.student_limit,
                               'branch_limit', v_to.branch_limit, 'staff_limit', v_to.staff_limit),
    'price_paise', v_price,
    'renews_on', v_c.current_period_end,
    'can_buy', v_price is not null and v_to.razorpay_plan_monthly is not null
  );
end;
$$;

-- ---------------------------------------------------------------------
-- Support access (the Centre head lets the company in for a while)
-- ---------------------------------------------------------------------

create table public.support_access_grants (
  id uuid primary key default gen_random_uuid(),
  centre_id uuid not null references public.centres (id) on delete restrict,
  granted_by uuid not null references public.profiles (id) on delete restrict,
  note text check (note is null or length(note) <= 300),
  starts_at timestamptz not null default now(),
  ends_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at and ends_at <= starts_at + interval '24 hours')
);
select internal.tenant_table('public.support_access_grants');
create index support_access_grants_centre_idx on public.support_access_grants (centre_id, ends_at desc);
create trigger support_access_grants_audit
  after insert or update on public.support_access_grants
  for each row execute function public.audit_row();

create table public.support_sessions (
  id uuid primary key default gen_random_uuid(),
  centre_id uuid not null references public.centres (id) on delete restrict,
  grant_id uuid not null references public.support_access_grants (id) on delete restrict,
  staff_id uuid not null references public.platform_staff (user_id) on delete restrict,
  reason text not null check (length(btrim(reason)) between 5 and 300),
  started_at timestamptz not null default now(),
  ends_at timestamptz not null,
  ended_at timestamptz,
  check (ends_at > started_at)
);
select internal.tenant_table('public.support_sessions');
create index support_sessions_centre_idx on public.support_sessions (centre_id, started_at desc);
-- Company staff have no centre, so public.audit_row() (owned by
-- app_definer, held to the caller's centre) cannot write these rows.
create or replace function internal.audit_support_session()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.audit_log (centre_id, actor_id, table_name, row_id, action, before, after)
  values (new.centre_id, public.current_user_id(), 'support_sessions', new.id::text, lower(tg_op),
          case when tg_op = 'UPDATE' then to_jsonb(old) end, to_jsonb(new));
  return null;
end;
$$;
revoke execute on function internal.audit_support_session() from public;

create trigger support_sessions_audit
  after insert or update on public.support_sessions
  for each row execute function internal.audit_support_session();

-- A company team member's name (centres see who visited, nothing more).
create or replace function internal.staff_name(p_user uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select s.full_name from public.platform_staff s where s.user_id = p_user;
$$;
revoke execute on function internal.staff_name(uuid) from public;
grant execute on function internal.staff_name(uuid) to app_definer;

-- The Centre head grants access for 15 minutes to 24 hours.
create or replace function public.grant_support_access(p_minutes integer, p_note text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if public.my_role() is distinct from 'super_admin' then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if p_minutes is null or p_minutes < 15 or p_minutes > 1440 then
    raise exception 'Pick 15 minutes to 24 hours' using errcode = 'check_violation';
  end if;
  update public.support_access_grants set revoked_at = now()
  where centre_id = public.my_centre() and revoked_at is null and ends_at > now();
  insert into public.support_access_grants (centre_id, granted_by, note, ends_at)
  values (public.my_centre(), public.current_user_id(), nullif(btrim(coalesce(p_note, '')), ''),
          now() + make_interval(mins => p_minutes))
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.revoke_support_access(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.my_role() is distinct from 'super_admin' then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  update public.support_access_grants set revoked_at = now()
  where id = p_id and centre_id = public.my_centre() and revoked_at is null;
  update public.support_sessions set ended_at = now()
  where grant_id = p_id and ended_at is null;
end;
$$;

-- The current grant (if any) and recent visits, for the Centre head.
create or replace function public.support_access_status()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if public.my_role() is distinct from 'super_admin' then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'grant', (select jsonb_build_object('id', g.id, 'ends_at', g.ends_at, 'note', g.note)
              from public.support_access_grants g
              where g.centre_id = public.my_centre() and g.revoked_at is null
                and g.starts_at <= now() and g.ends_at > now()
              order by g.ends_at desc limit 1),
    'visits', coalesce((select jsonb_agg(jsonb_build_object(
                'started_at', s.started_at, 'ended_at', coalesce(s.ended_at, least(s.ends_at, now())),
                'reason', s.reason, 'by', internal.staff_name(s.staff_id)) order by s.started_at desc)
              from (select * from public.support_sessions x
                    where x.centre_id = public.my_centre()
                    order by x.started_at desc limit 20) s), '[]'::jsonb));
end;
$$;

-- ---------------------------------------------------------------------
-- Support tickets
-- ---------------------------------------------------------------------

create table public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  centre_id uuid not null references public.centres (id) on delete restrict,
  subject text not null check (length(btrim(subject)) between 3 and 120),
  status text not null default 'open' check (status in ('open', 'waiting', 'solved')),
  priority text not null default 'normal' check (priority in ('normal', 'high')),
  raised_by uuid references public.profiles (id) on delete set null,
  -- When the centre last wrote and nobody has answered yet ("Waiting 1 day").
  waiting_since timestamptz default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
select internal.tenant_table('public.support_tickets');
create index support_tickets_status_idx on public.support_tickets (status, waiting_since);
create trigger support_tickets_set_updated_at
  before update on public.support_tickets
  for each row execute function public.set_updated_at();

create table public.ticket_messages (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.support_tickets (id) on delete cascade,
  centre_id uuid not null references public.centres (id) on delete restrict,
  from_centre boolean not null,
  author_id uuid not null,
  author_name text not null check (length(author_name) between 1 and 120),
  body text not null check (length(btrim(body)) between 1 and 4000),
  -- Company-only note, never shown to the centre.
  is_private boolean not null default false,
  created_at timestamptz not null default now(),
  check (not (from_centre and is_private))
);
select internal.tenant_table('public.ticket_messages');
create index ticket_messages_ticket_idx on public.ticket_messages (ticket_id, created_at);

-- Centre head or office staff ask the company for help.
create or replace function public.raise_ticket(p_subject text, p_body text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if public.my_role() not in ('super_admin', 'admin') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  insert into public.support_tickets (centre_id, subject, raised_by)
  values (public.my_centre(), btrim(p_subject), public.current_user_id())
  returning id into v_id;
  insert into public.ticket_messages (ticket_id, centre_id, from_centre, author_id, author_name, body)
  select v_id, public.my_centre(), true, p.id, p.full_name, btrim(p_body)
  from public.profiles p where p.id = public.current_user_id();
  return v_id;
end;
$$;

create or replace function public.reply_my_ticket(p_ticket uuid, p_body text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.my_role() not in ('super_admin', 'admin') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if not exists (select 1 from public.support_tickets t
                 where t.id = p_ticket and t.centre_id = public.my_centre()) then
    raise exception 'Ticket not found' using errcode = 'no_data_found';
  end if;
  insert into public.ticket_messages (ticket_id, centre_id, from_centre, author_id, author_name, body)
  select p_ticket, public.my_centre(), true, p.id, p.full_name, btrim(p_body)
  from public.profiles p where p.id = public.current_user_id();
  update public.support_tickets set status = 'open', waiting_since = coalesce(waiting_since, now())
  where id = p_ticket;
end;
$$;

-- ---------------------------------------------------------------------
-- Hourly: write the effective state (console lists, reminders)
-- ---------------------------------------------------------------------

create or replace function public.billing_tick()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  n integer;
begin
  if not public.is_backend() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  with moved as (
    update public.centres c set
      status = 'paused',
      paused_at = now(),
      paused_reason = case when c.status = 'trial' then 'trial_ended'
                           when c.cancel_at is not null then 'cancelled'
                           else 'unpaid' end
    where c.status not in ('paused', 'closed') and internal.centre_state(c) = 'paused'
    returning c.id, c.paused_reason
  )
  insert into public.centre_events (centre_id, kind, detail)
  select m.id, 'paused', jsonb_build_object('reason', m.paused_reason) from moved m;
  get diagnostics n = row_count;
  -- Closed centres past their delete date, whoever closed them (the
  -- console, or the centre itself): logged once as due, so the company
  -- purges data, files and sign-ins (the purge job is a follow-up).
  insert into public.centre_events (centre_id, kind, detail)
  select c.id, 'delete_due', jsonb_build_object('delete_after', c.delete_after)
  from public.centres c
  where c.status = 'closed' and c.delete_after is not null and c.delete_after <= now()
    and not exists (select 1 from public.centre_events e
                    where e.centre_id = c.id and e.kind = 'delete_due'
                      and e.created_at >= c.delete_after);
  return n;
end;
$$;

select cron.schedule('billing-tick', '7 * * * *', $$select public.billing_tick()$$);

-- ---------------------------------------------------------------------
-- Rights
-- ---------------------------------------------------------------------

alter table public.plans enable row level security;
alter table public.platform_settings enable row level security;
alter table public.coupons enable row level security;
revoke all on table public.plans, public.platform_settings, public.coupons from anon, authenticated;
revoke all on table public.invoices, public.centre_events, public.centre_notes,
  public.coupon_redemptions, public.support_access_grants, public.support_sessions,
  public.support_tickets, public.ticket_messages from anon, authenticated;
revoke all on table internal.invoice_counters, internal.billing_events from public;

-- The Centre head reads their invoices; office staff and the centre read
-- their own tickets (not the company's private notes).
grant select on table public.invoices, public.support_tickets, public.ticket_messages,
  public.support_access_grants to authenticated;
create policy invoices_select on public.invoices
  for select to authenticated using (internal.account_role() = 'super_admin');
create policy support_tickets_select on public.support_tickets
  for select to authenticated using (public.my_role() in ('super_admin', 'admin'));
create policy ticket_messages_select on public.ticket_messages
  for select to authenticated using (public.my_role() in ('super_admin', 'admin') and not is_private);
create policy support_access_grants_select on public.support_access_grants
  for select to authenticated using (public.my_role() = 'super_admin');

-- Definer functions (owned by app_definer) read plans and settings.
create policy definer_access on public.plans for select to app_definer using (true);
create policy definer_access on public.platform_settings for select to app_definer using (true);
create policy definer_access on public.coupons for select to app_definer using (true);
grant select on table public.plans, public.platform_settings, public.coupons to app_definer;

grant all on table public.plans, public.platform_settings, public.coupons, public.invoices,
  public.centre_events, public.centre_notes, public.coupon_redemptions,
  public.support_access_grants, public.support_sessions, public.support_tickets,
  public.ticket_messages to service_role;
grant usage on schema internal to service_role, app_definer;
grant all on table internal.billing_events, internal.invoice_counters to service_role;

revoke execute on function internal.account_role() from public;
grant execute on function internal.account_role() to authenticated, app_definer;
revoke execute on function internal.centre_state(public.centres), internal.centre_state_of(uuid),
internal.centre_limits(uuid), internal.centre_usage(uuid),
  internal.check_plan_limit(), internal.gst_split(integer, text) from public;
grant execute on function internal.centre_state(public.centres), internal.centre_state_of(uuid),
  internal.centre_limits(uuid), internal.centre_usage(uuid), internal.gst_split(integer, text)
  to authenticated, app_definer, service_role;

revoke execute on function public.my_centre_state(), public.plan_feature_enabled(text),
  public.my_plan(), public.my_billing(), public.save_billing_details(text, text, text, text),
  public.billing_quote(text, text), public.coupon_quote(text, text),
  public.grant_support_access(integer, text), public.revoke_support_access(uuid),
  public.support_access_status(), public.raise_ticket(text, text),
  public.reply_my_ticket(uuid, text) from public, anon;
grant execute on function public.my_centre_state(), public.plan_feature_enabled(text),
  public.my_plan(), public.my_billing(), public.save_billing_details(text, text, text, text),
  public.billing_quote(text, text), public.coupon_quote(text, text),
  public.grant_support_access(integer, text), public.revoke_support_access(uuid),
  public.support_access_status(), public.raise_ticket(text, text),
  public.reply_my_ticket(uuid, text) to authenticated;
revoke execute on function public.public_plans() from public;
grant execute on function public.public_plans() to anon, authenticated, service_role;
revoke execute on function public.record_billing_payment(uuid, text, integer, text, text, date, date, text, text),
  public.billing_tick() from public, anon, authenticated, app_definer;
grant execute on function public.record_billing_payment(uuid, text, integer, text, text, date, date, text, text),
  public.billing_tick() to service_role;

-- Read across the caller's own centre row only, or plans/settings: these
-- stay with postgres so the paused gate and the limit trigger can run for
-- anyone (they read centres and plans, which app_definer may not see
-- for platform callers).
insert into internal.cross_centre_functions values
  ('public.public_plans()'::regprocedure),
  ('public.record_billing_payment(uuid, text, integer, text, text, date, date, text, text)'::regprocedure),
  ('public.billing_tick()'::regprocedure);

select public.adopt_definer_functions();
