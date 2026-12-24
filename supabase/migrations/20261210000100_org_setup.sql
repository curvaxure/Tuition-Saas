-- Unit 07: organisation setup.
--   Shared by all branches (SuperAdmin writes): boards, mediums.
--   Per branch (Admin with the Academics switch writes): rooms, classes,
--   subjects.
--   Per branch and academic year: batches, batch_subjects,
--   batch_holidays (Academics switch) and batch_fees (Fees switch).
--   Per branch (SuperAdmin writes, the branch's staff read): branding.
-- Nothing is deleted except holidays and a batch's subject links; the
-- rest is deactivated with is_active so history keeps its names.
-- Rows of an academic year that has ended are read-only for everyone but
-- the SuperAdmin (and the service role).

-- ---------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------

-- True when the user may change data of this branch that needs this
-- switch: SuperAdmin always, an Admin of the branch with the switch on.
create or replace function public.can_act(permission text, branch uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case public.my_role()
    when 'super_admin' then true
    when 'admin' then branch = any (public.my_branches()) and public.has_perm(can_act.permission)
    else false
  end;
$$;

revoke execute on function public.can_act(text, uuid) from public, anon;
grant execute on function public.can_act(text, uuid) to authenticated;

-- True when the user is a staff member (Admin or Teacher) of this branch,
-- or the SuperAdmin.
create or replace function public.is_staff_of(branch uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.my_role() in ('super_admin', 'admin', 'teacher')
     and branch = any (public.my_branches());
$$;

revoke execute on function public.is_staff_of(uuid) from public, anon;
grant execute on function public.is_staff_of(uuid) to authenticated;

-- A row's branch never changes; move things by creating new rows.
create or replace function public.keep_branch()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.branch_id is distinct from old.branch_id then
    raise exception 'The branch of a % row cannot change', tg_table_name
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

revoke execute on function public.keep_branch() from public, anon, authenticated;

-- Past academic years are read-only, except for the SuperAdmin and for
-- server-side work (no signed-in user: service role, scheduled jobs).
create or replace function public.guard_past_year()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  year_ids uuid[];
begin
  if public.current_user_id() is null or public.my_role() = 'super_admin' then
    return coalesce(new, old);
  end if;

  if tg_op = 'INSERT' then
    year_ids := array[new.academic_year_id];
  elsif tg_op = 'UPDATE' then
    year_ids := array[old.academic_year_id, new.academic_year_id];
  else
    year_ids := array[old.academic_year_id];
  end if;

  if exists (
    select 1 from public.academic_years y
    where y.id = any (year_ids) and y.ends_on < current_date
  ) then
    raise exception 'Past academic years are read-only'
      using errcode = 'check_violation', hint = 'past_year';
  end if;

  return coalesce(new, old);
end;
$$;

revoke execute on function public.guard_past_year() from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Boards and mediums (shared by every branch)
-- ---------------------------------------------------------------------

create table public.boards (
  id uuid primary key default gen_random_uuid(),
  -- For example CBSE, ICSE, Maharashtra State Board.
  name text not null check (length(btrim(name)) between 1 and 80),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.boards is
  'Exam boards (CBSE, ICSE, State Board), shared by every branch. Deactivated, never deleted.';

create unique index boards_name_key on public.boards (lower(btrim(name)));

create trigger boards_set_updated_at
  before update on public.boards
  for each row execute function public.set_updated_at();

create table public.mediums (
  id uuid primary key default gen_random_uuid(),
  -- Language of teaching, for example English, Marathi, Semi-English.
  name text not null check (length(btrim(name)) between 1 and 80),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.mediums is
  'Mediums of teaching, shared by every branch. Deactivated, never deleted.';

create unique index mediums_name_key on public.mediums (lower(btrim(name)));

create trigger mediums_set_updated_at
  before update on public.mediums
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- Rooms, classes, subjects (per branch)
-- ---------------------------------------------------------------------

create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references public.branches (id) on delete restrict,
  name text not null check (length(btrim(name)) between 1 and 80),
  -- Seats; the timetable warns when a batch is larger (Unit 11).
  capacity integer not null check (capacity between 1 and 1000),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.rooms is 'Rooms of a branch, with seat capacity.';

create unique index rooms_branch_name_key on public.rooms (branch_id, lower(btrim(name)));

create table public.classes (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references public.branches (id) on delete restrict,
  -- For example Class 10, 11 Science.
  name text not null check (length(btrim(name)) between 1 and 80),
  -- Order in lists (Class 5 before Class 10).
  sort_order integer not null default 0 check (sort_order between 0 and 1000),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.classes is 'Classes (standards) a branch teaches.';

create unique index classes_branch_name_key on public.classes (branch_id, lower(btrim(name)));

create table public.subjects (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references public.branches (id) on delete restrict,
  name text not null check (length(btrim(name)) between 1 and 80),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.subjects is 'Subjects a branch teaches.';

create unique index subjects_branch_name_key on public.subjects (branch_id, lower(btrim(name)));

-- ---------------------------------------------------------------------
-- Batches (per branch and year) and what hangs off them
-- ---------------------------------------------------------------------

create table public.batches (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references public.branches (id) on delete restrict,
  academic_year_id uuid not null references public.academic_years (id) on delete restrict,
  class_id uuid not null references public.classes (id) on delete restrict,
  board_id uuid not null references public.boards (id) on delete restrict,
  medium_id uuid not null references public.mediums (id) on delete restrict,
  shift text not null check (shift in ('morning', 'evening')),
  -- Shown everywhere, for example "10 CBSE Morning A".
  name text not null check (length(btrim(name)) between 1 and 80),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.batches is
  'A batch = class + board + medium + shift in one branch and academic year.';

create unique index batches_branch_year_name_key
  on public.batches (branch_id, academic_year_id, lower(btrim(name)));
create index batches_branch_year_idx on public.batches (branch_id, academic_year_id);
create index batches_class_idx on public.batches (class_id);
create index batches_board_idx on public.batches (board_id);
create index batches_medium_idx on public.batches (medium_id);
create index batches_year_idx on public.batches (academic_year_id);

-- The class must belong to the batch's branch; the year of a batch never
-- changes (promotion makes a new batch).
create or replace function public.check_batch()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.academic_year_id is distinct from old.academic_year_id then
    raise exception 'The academic year of a batch cannot change'
      using errcode = 'check_violation';
  end if;
  if not exists (
    select 1 from public.classes c where c.id = new.class_id and c.branch_id = new.branch_id
  ) then
    raise exception 'The class belongs to another branch'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

revoke execute on function public.check_batch() from public, anon, authenticated;

-- Rows that hang off a batch copy its branch and year, so RLS and
-- indexes can use them and the app cannot send a wrong pair.
create or replace function public.set_batch_scope()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  b record;
begin
  select bt.branch_id, bt.academic_year_id into b
  from public.batches bt
  where bt.id = new.batch_id;

  if not found then
    raise exception 'Batch not found' using errcode = 'foreign_key_violation';
  end if;

  new.branch_id := b.branch_id;
  new.academic_year_id := b.academic_year_id;
  return new;
end;
$$;

revoke execute on function public.set_batch_scope() from public, anon, authenticated;

create table public.batch_subjects (
  batch_id uuid not null references public.batches (id) on delete restrict,
  subject_id uuid not null references public.subjects (id) on delete restrict,
  branch_id uuid not null references public.branches (id) on delete restrict,
  academic_year_id uuid not null references public.academic_years (id) on delete restrict,
  created_at timestamptz not null default now(),
  primary key (batch_id, subject_id)
);

comment on table public.batch_subjects is
  'Subjects a batch studies. Teacher assignments and timetable use them.';

create index batch_subjects_subject_idx on public.batch_subjects (subject_id);
create index batch_subjects_branch_year_idx on public.batch_subjects (branch_id, academic_year_id);

-- The subject must belong to the batch's branch (runs after the scope
-- trigger has filled branch_id).
create or replace function public.check_batch_subject()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.subjects s where s.id = new.subject_id and s.branch_id = new.branch_id
  ) then
    raise exception 'The subject belongs to another branch'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

revoke execute on function public.check_batch_subject() from public, anon, authenticated;

create table public.batch_holidays (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references public.batches (id) on delete restrict,
  branch_id uuid not null references public.branches (id) on delete restrict,
  academic_year_id uuid not null references public.academic_years (id) on delete restrict,
  holiday_on date not null,
  reason text not null check (length(btrim(reason)) between 1 and 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (batch_id, holiday_on)
);

comment on table public.batch_holidays is
  'Holiday calendar per batch (Classes 10-12 get fewer holidays). Lectures on these dates are skipped.';

create index batch_holidays_branch_year_idx on public.batch_holidays (branch_id, academic_year_id);
create index batch_holidays_year_idx on public.batch_holidays (academic_year_id);

-- A holiday falls inside the batch's academic year.
create or replace function public.check_batch_holiday()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.academic_years y
    where y.id = new.academic_year_id
      and new.holiday_on between y.starts_on and y.ends_on
  ) then
    raise exception 'The holiday is outside the batch''s academic year'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

revoke execute on function public.check_batch_holiday() from public, anon, authenticated;

-- The year's fee of a batch, paid in two installments. Money is integer
-- paise. A student's fee plan copies these at admission (Unit 13), so
-- changing them later does not change plans already made.
create table public.batch_fees (
  batch_id uuid primary key references public.batches (id) on delete restrict,
  branch_id uuid not null references public.branches (id) on delete restrict,
  academic_year_id uuid not null references public.academic_years (id) on delete restrict,
  installment_1_paise bigint not null check (installment_1_paise between 0 and 100000000),
  installment_1_due_on date not null,
  installment_2_paise bigint not null check (installment_2_paise between 0 and 100000000),
  installment_2_due_on date not null,
  total_paise bigint generated always as (installment_1_paise + installment_2_paise) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint batch_fees_due_order_check check (installment_2_due_on > installment_1_due_on)
);

comment on table public.batch_fees is
  'Fee of a batch for its academic year: two installments (amount in paise and due date each).';

create index batch_fees_branch_year_idx on public.batch_fees (branch_id, academic_year_id);
create index batch_fees_year_idx on public.batch_fees (academic_year_id);

-- ---------------------------------------------------------------------
-- Branding (per branch)
-- ---------------------------------------------------------------------

create table public.branding (
  branch_id uuid primary key references public.branches (id) on delete restrict,
  -- Private R2 object key of the logo (upload comes in Unit 09).
  logo_key text check (logo_key is null or length(logo_key) between 1 and 300),
  -- Printed at the bottom of receipts and report cards.
  receipt_footer text check (receipt_footer is null or length(receipt_footer) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.branding is
  'Per-branch branding for receipts and report cards: logo and receipt footer. The name, address and phone are on branches.';

-- ---------------------------------------------------------------------
-- Triggers (BEFORE triggers run in name order: 10 scope, 20 checks,
-- 30 past year)
-- ---------------------------------------------------------------------

create trigger rooms_set_updated_at before update on public.rooms
  for each row execute function public.set_updated_at();
create trigger classes_set_updated_at before update on public.classes
  for each row execute function public.set_updated_at();
create trigger subjects_set_updated_at before update on public.subjects
  for each row execute function public.set_updated_at();
create trigger batches_set_updated_at before update on public.batches
  for each row execute function public.set_updated_at();
create trigger batch_holidays_set_updated_at before update on public.batch_holidays
  for each row execute function public.set_updated_at();
create trigger batch_fees_set_updated_at before update on public.batch_fees
  for each row execute function public.set_updated_at();
create trigger branding_set_updated_at before update on public.branding
  for each row execute function public.set_updated_at();

create trigger rooms_10_keep_branch before update on public.rooms
  for each row execute function public.keep_branch();
create trigger classes_10_keep_branch before update on public.classes
  for each row execute function public.keep_branch();
create trigger subjects_10_keep_branch before update on public.subjects
  for each row execute function public.keep_branch();
create trigger batches_10_keep_branch before update on public.batches
  for each row execute function public.keep_branch();
create trigger branding_10_keep_branch before update on public.branding
  for each row execute function public.keep_branch();

create trigger batches_20_check before insert or update on public.batches
  for each row execute function public.check_batch();
create trigger batches_30_past_year before insert or update or delete on public.batches
  for each row execute function public.guard_past_year();

create trigger batch_subjects_10_scope before insert or update on public.batch_subjects
  for each row execute function public.set_batch_scope();
create trigger batch_subjects_20_check before insert or update on public.batch_subjects
  for each row execute function public.check_batch_subject();
create trigger batch_subjects_30_past_year before insert or update or delete on public.batch_subjects
  for each row execute function public.guard_past_year();

create trigger batch_holidays_10_scope before insert or update on public.batch_holidays
  for each row execute function public.set_batch_scope();
create trigger batch_holidays_20_check before insert or update on public.batch_holidays
  for each row execute function public.check_batch_holiday();
create trigger batch_holidays_30_past_year before insert or update or delete on public.batch_holidays
  for each row execute function public.guard_past_year();

create trigger batch_fees_10_scope before insert or update on public.batch_fees
  for each row execute function public.set_batch_scope();
create trigger batch_fees_30_past_year before insert or update or delete on public.batch_fees
  for each row execute function public.guard_past_year();

create trigger boards_audit after insert or update or delete on public.boards
  for each row execute function public.audit_row();
create trigger mediums_audit after insert or update or delete on public.mediums
  for each row execute function public.audit_row();
create trigger rooms_audit after insert or update or delete on public.rooms
  for each row execute function public.audit_row();
create trigger classes_audit after insert or update or delete on public.classes
  for each row execute function public.audit_row();
create trigger subjects_audit after insert or update or delete on public.subjects
  for each row execute function public.audit_row();
create trigger batches_audit after insert or update or delete on public.batches
  for each row execute function public.audit_row();
create trigger batch_subjects_audit after insert or update or delete on public.batch_subjects
  for each row execute function public.audit_row('batch_id');
create trigger batch_holidays_audit after insert or update or delete on public.batch_holidays
  for each row execute function public.audit_row();
create trigger batch_fees_audit after insert or update or delete on public.batch_fees
  for each row execute function public.audit_row('batch_id');
create trigger branding_audit after insert or update or delete on public.branding
  for each row execute function public.audit_row('branch_id');

-- ---------------------------------------------------------------------
-- Row-level security
-- Students and teachers get batch access with enrolments and teacher
-- assignments (Units 10-11); until then batches and what hangs off them
-- are staff-only (Admin of the branch, SuperAdmin).
-- ---------------------------------------------------------------------

alter table public.boards enable row level security;
alter table public.mediums enable row level security;
alter table public.rooms enable row level security;
alter table public.classes enable row level security;
alter table public.subjects enable row level security;
alter table public.batches enable row level security;
alter table public.batch_subjects enable row level security;
alter table public.batch_holidays enable row level security;
alter table public.batch_fees enable row level security;
alter table public.branding enable row level security;

-- boards, mediums: every user past the gates reads; SuperAdmin writes.
create policy boards_select on public.boards
  for select to authenticated using (public.my_role() is not null);
create policy boards_insert on public.boards
  for insert to authenticated with check (public.my_role() = 'super_admin');
create policy boards_update on public.boards
  for update to authenticated
  using (public.my_role() = 'super_admin') with check (public.my_role() = 'super_admin');

create policy mediums_select on public.mediums
  for select to authenticated using (public.my_role() is not null);
create policy mediums_insert on public.mediums
  for insert to authenticated with check (public.my_role() = 'super_admin');
create policy mediums_update on public.mediums
  for update to authenticated
  using (public.my_role() = 'super_admin') with check (public.my_role() = 'super_admin');

-- rooms, classes, subjects: staff of the branch read; Academics writes.
create policy rooms_select on public.rooms
  for select to authenticated using (public.is_staff_of(branch_id));
create policy rooms_insert on public.rooms
  for insert to authenticated with check (public.can_act('academics', branch_id));
create policy rooms_update on public.rooms
  for update to authenticated
  using (public.can_act('academics', branch_id)) with check (public.can_act('academics', branch_id));

create policy classes_select on public.classes
  for select to authenticated using (public.is_staff_of(branch_id));
create policy classes_insert on public.classes
  for insert to authenticated with check (public.can_act('academics', branch_id));
create policy classes_update on public.classes
  for update to authenticated
  using (public.can_act('academics', branch_id)) with check (public.can_act('academics', branch_id));

create policy subjects_select on public.subjects
  for select to authenticated using (public.is_staff_of(branch_id));
create policy subjects_insert on public.subjects
  for insert to authenticated with check (public.can_act('academics', branch_id));
create policy subjects_update on public.subjects
  for update to authenticated
  using (public.can_act('academics', branch_id)) with check (public.can_act('academics', branch_id));

-- batches and batch_subjects, batch_holidays: Admins of the branch read;
-- Academics writes.
create policy batches_select on public.batches
  for select to authenticated
  using (public.my_role() in ('super_admin', 'admin') and branch_id = any (public.my_branches()));
create policy batches_insert on public.batches
  for insert to authenticated with check (public.can_act('academics', branch_id));
create policy batches_update on public.batches
  for update to authenticated
  using (public.can_act('academics', branch_id)) with check (public.can_act('academics', branch_id));

create policy batch_subjects_select on public.batch_subjects
  for select to authenticated
  using (public.my_role() in ('super_admin', 'admin') and branch_id = any (public.my_branches()));
create policy batch_subjects_insert on public.batch_subjects
  for insert to authenticated with check (public.can_act('academics', branch_id));
create policy batch_subjects_delete on public.batch_subjects
  for delete to authenticated using (public.can_act('academics', branch_id));

create policy batch_holidays_select on public.batch_holidays
  for select to authenticated
  using (public.my_role() in ('super_admin', 'admin') and branch_id = any (public.my_branches()));
create policy batch_holidays_insert on public.batch_holidays
  for insert to authenticated with check (public.can_act('academics', branch_id));
create policy batch_holidays_update on public.batch_holidays
  for update to authenticated
  using (public.can_act('academics', branch_id)) with check (public.can_act('academics', branch_id));
create policy batch_holidays_delete on public.batch_holidays
  for delete to authenticated using (public.can_act('academics', branch_id));

-- batch_fees: Admins of the branch read (admission shows the fee); the
-- Fees switch writes.
create policy batch_fees_select on public.batch_fees
  for select to authenticated
  using (public.my_role() in ('super_admin', 'admin') and branch_id = any (public.my_branches()));
create policy batch_fees_insert on public.batch_fees
  for insert to authenticated with check (public.can_act('fees', branch_id));
create policy batch_fees_update on public.batch_fees
  for update to authenticated
  using (public.can_act('fees', branch_id)) with check (public.can_act('fees', branch_id));

-- branding: staff of the branch read; SuperAdmin writes.
create policy branding_select on public.branding
  for select to authenticated using (public.is_staff_of(branch_id));
create policy branding_insert on public.branding
  for insert to authenticated with check (public.my_role() = 'super_admin');
create policy branding_update on public.branding
  for update to authenticated
  using (public.my_role() = 'super_admin') with check (public.my_role() = 'super_admin');

-- ---------------------------------------------------------------------
-- Grants (RLS still decides the rows)
-- ---------------------------------------------------------------------

revoke all on table
  public.boards, public.mediums, public.rooms, public.classes, public.subjects,
  public.batches, public.batch_subjects, public.batch_holidays, public.batch_fees,
  public.branding
  from anon;

grant select on table
  public.boards, public.mediums, public.rooms, public.classes, public.subjects,
  public.batches, public.batch_subjects, public.batch_holidays, public.batch_fees,
  public.branding
  to authenticated;

grant insert, update on table
  public.boards, public.mediums, public.rooms, public.classes, public.subjects,
  public.batches, public.batch_fees, public.branding
  to authenticated;

grant insert, delete on table public.batch_subjects to authenticated;
grant insert, update, delete on table public.batch_holidays to authenticated;

grant select, insert, update, delete on table
  public.boards, public.mediums, public.rooms, public.classes, public.subjects,
  public.batches, public.batch_subjects, public.batch_holidays, public.batch_fees,
  public.branding
  to service_role;
