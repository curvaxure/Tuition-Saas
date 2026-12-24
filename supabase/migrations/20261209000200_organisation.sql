-- Branches and academic years.

create table public.branches (
  id uuid primary key default gen_random_uuid(),
  -- Unique 3-letter uppercase code, used in receipt numbers (PUN/2026-27/0001).
  code text not null unique check (code ~ '^[A-Z]{3}$'),
  name text not null check (length(btrim(name)) between 1 and 120),
  address text check (address is null or length(address) <= 500),
  phone text check (phone is null or phone ~ '^\+?[0-9 ]{6,20}$'),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.branches is
  'A branch of the tuition business. Branches are deactivated, never deleted.';

create trigger branches_set_updated_at
  before update on public.branches
  for each row execute function public.set_updated_at();

-- Academic years run June to May and are shared by all branches.
create table public.academic_years (
  id uuid primary key default gen_random_uuid(),
  -- For example 2026-27.
  label text not null unique check (label ~ '^[0-9]{4}-[0-9]{2}$'),
  starts_on date not null,
  ends_on date not null,
  is_current boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint academic_years_dates_check check (ends_on > starts_on)
);

comment on table public.academic_years is
  'Academic years (June to May), shared by every branch. At most one is current.';

-- At most one current year.
create unique index academic_years_one_current
  on public.academic_years (is_current)
  where is_current;

create trigger academic_years_set_updated_at
  before update on public.academic_years
  for each row execute function public.set_updated_at();
