-- SaaS tenancy (unit S02).
--
-- One shared database holds every tuition centre. Each centre's data is
-- kept apart by the database itself:
--   * every tenant table gets centre_id (filled by a trigger on insert),
--   * a RESTRICTIVE policy on every tenant table keeps rows to the caller's
--     centre (my_centre()), for every role and command,
--   * SECURITY DEFINER functions are owned by app_definer, a role WITHOUT
--     bypass RLS, so the restrictive policy also scopes them. Only a few
--     helpers listed in internal.cross_centre_functions stay owned by postgres.
--   * backend work (service role, pg_cron, migrations) is not scoped:
--     is_backend() is true when there is no user JWT or it is service_role.
-- Unique keys that were global (branch code, username, admission number,
-- year label, board and medium names, receipt number, settings key, org
-- logo row) become unique per centre.

-- ---------------------------------------------------------------------
-- Centres and platform staff
-- ---------------------------------------------------------------------

create table public.centres (
  id uuid primary key default gen_random_uuid(),
  -- Typed at sign in and part of every login address: {user}@{code}.login.{domain}.
  code text not null unique check (code ~ '^[a-z0-9][a-z0-9-]{2,29}$'),
  name text not null check (length(btrim(name)) between 1 and 120),
  kind text not null default 'institute' check (kind in ('solo', 'institute')),
  status text not null default 'trial'
    check (status in ('trial', 'active', 'past_due', 'cancelled', 'closed')),
  plan text not null default 'trial'
    check (plan in ('trial', 'starter', 'growth', 'pro', 'enterprise')),
  billing_cycle text check (billing_cycle is null or billing_cycle in ('monthly', 'yearly')),
  trial_ends_at timestamptz,
  current_period_end timestamptz,
  -- Students allowed by the plan; null means no limit (enterprise).
  student_limit integer check (student_limit is null or student_limit > 0),
  branch_limit integer check (branch_limit is null or branch_limit > 0),
  owner_name text check (owner_name is null or length(owner_name) <= 120),
  owner_email text check (owner_email is null or length(owner_email) <= 254),
  owner_phone text check (owner_phone is null or owner_phone ~ '^\+?[0-9 ]{6,20}$'),
  city text check (city is null or length(city) <= 80),
  -- Basic white-label: colours shown in the shared app for this centre.
  brand_primary text check (brand_primary is null or brand_primary ~ '^#[0-9A-Fa-f]{6}$'),
  brand_accent text check (brand_accent is null or brand_accent ~ '^#[0-9A-Fa-f]{6}$'),
  closed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.centres is
  'A tuition centre (tenant). Every tenant row carries centre_id; RLS keeps each centre apart.';

create trigger centres_set_updated_at
  before update on public.centres
  for each row execute function public.set_updated_at();

-- The company's own team (platform owner console). Not tied to a centre.
create table public.platform_staff (
  user_id uuid primary key references auth.users (id) on delete cascade,
  role text not null check (role in ('owner', 'support', 'sales', 'billing')),
  full_name text not null check (length(btrim(full_name)) between 1 and 120),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger platform_staff_set_updated_at
  before update on public.platform_staff
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- Context helpers
-- ---------------------------------------------------------------------

-- True for work done by the backend: no user JWT (pg_cron, migrations,
-- psql) or the service role (Edge Functions with the secret key).
create or replace function public.is_backend()
returns boolean
language sql
stable
set search_path = ''
as $$
  select case
    when nullif(current_setting('request.jwt.claims', true), '') is null then true
    else coalesce(current_setting('request.jwt.claims', true)::jsonb ->> 'role', '') = 'service_role'
  end;
$$;

-- ---------------------------------------------------------------------
-- The definer role: owns SECURITY DEFINER functions, has no bypass RLS.
-- ---------------------------------------------------------------------

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'app_definer') then
    create role app_definer nologin noinherit;
  end if;
end;
$$;

grant app_definer to postgres with set true;
grant usage on schema public to app_definer;
grant usage on schema extensions to app_definer;
-- Only the extension functions this role may pass on (hosted projects keep
-- some, such as apply_pg_net_grants, for supabase_admin alone).
do $$
declare f regprocedure;
begin
  for f in
    select p.oid::regprocedure from pg_proc p
    where p.pronamespace = 'extensions'::regnamespace
      and has_function_privilege(current_user, p.oid, 'EXECUTE WITH GRANT OPTION')
  loop
    execute format('grant execute on function %s to app_definer', f);
  end loop;
end $$;

-- Definer functions that must keep postgres as owner (they read only the
-- caller's own rows, or touch auth/net/vault). Not exposed to the API.
create schema if not exists internal;
revoke all on schema internal from public, anon, authenticated;
create table internal.cross_centre_functions (
  fn regprocedure primary key
);

-- ---------------------------------------------------------------------
-- centre_id on every tenant table
-- ---------------------------------------------------------------------

-- The centre for a new row when no parent says: app.centre_id (set by a
-- backend job), the caller's centre, or (backend only) the only centre.
-- Used as the column default, so it also works with user triggers off.
create or replace function public.centre_default()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  found uuid;
begin
  found := nullif(current_setting('app.centre_id', true), '')::uuid;
  if found is null then
    found := public.my_centre();
  end if;
  if found is null and public.is_backend() and (select count(*) from public.centres) = 1 then
    select c.id into found from public.centres c;
  end if;
  return found;
end;
$$;

revoke execute on function public.centre_default() from public, anon;
grant execute on function public.centre_default() to authenticated, app_definer;

-- On insert, the first parent that is set (pairs of column:table in the
-- trigger arguments, branch first) decides the centre. A row that names a
-- different centre than its parent is refused.
create or replace function public.fill_centre_id()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  arg text;
  col text;
  parent text;
  parent_id uuid;
  found uuid;
  row_json jsonb;
begin
  row_json := to_jsonb(new);
  foreach arg in array coalesce(tg_argv, '{}'::text[]) loop
    col := split_part(arg, ':', 1);
    parent := split_part(arg, ':', 2);
    parent_id := nullif(row_json ->> col, '')::uuid;
    if parent_id is not null then
      execute format('select t.centre_id from public.%I t where t.id = $1', parent)
        into found using parent_id;
      if found is not null then
        if new.centre_id is not null and new.centre_id <> found then
          raise exception '% belongs to another centre', col using errcode = '42501';
        end if;
        new.centre_id := found;
        return new;
      end if;
    end if;
  end loop;

  if new.centre_id is null then
    new.centre_id := public.centre_default();
  end if;
  if new.centre_id is null then
    raise exception 'centre_id is required for %', tg_table_name using errcode = 'not_null_violation';
  end if;
  return new;
end;
$$;

revoke execute on function public.fill_centre_id() from public, anon, authenticated;

do $$
declare
  t record;
  fk record;
  default_centre uuid;
  has_data boolean := false;
  args text[];
begin
  -- Existing single-centre data (local seed, an upgraded staging) moves
  -- into one "demo" centre. A fresh database has none.
  if exists (select 1 from public.branches) or exists (select 1 from public.profiles) then
    has_data := true;
    insert into public.centres (code, name, status, plan)
    values ('demo', 'Demo Tuition', 'active', 'growth')
    returning id into default_centre;
  else
    -- The single-centre migrations made one global logo row (and audit
    -- rows about it); a fresh SaaS database starts with neither.
    delete from public.org_branding;
    truncate public.audit_log;
  end if;

  for t in
    select c.relname
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relkind = 'r'
      and c.relname not in ('centres', 'platform_staff', 'policy_versions')
    order by c.relname
  loop
    if default_centre is not null then
      execute format(
        'alter table public.%I add column centre_id uuid not null default %L references public.centres (id) on delete restrict',
        t.relname, default_centre);
      execute format('alter table public.%I alter column centre_id drop default', t.relname);
    else
      execute format(
        'alter table public.%I add column centre_id uuid references public.centres (id) on delete restrict',
        t.relname);
      execute format('alter table public.%I alter column centre_id set not null', t.relname);
    end if;
    execute format('alter table public.%I alter column centre_id set default public.centre_default()', t.relname);
    execute format('create index %I on public.%I (centre_id)', t.relname || '_centre_id_idx', t.relname);
  end loop;

  -- Fill triggers, with the parents to inherit from (branch first).
  for t in
    select c.oid, c.relname
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relkind = 'r'
      and c.relname not in ('centres', 'platform_staff', 'policy_versions')
  loop
    args := '{}';
    for fk in
      select a.attname, rc.relname as parent
      from pg_constraint con
      join pg_attribute a on a.attrelid = con.conrelid and a.attnum = con.conkey[1]
      join pg_class rc on rc.oid = con.confrelid
      join pg_namespace rn on rn.oid = rc.relnamespace
      where con.conrelid = t.oid
        and con.contype = 'f'
        and cardinality(con.conkey) = 1
        and rn.nspname = 'public'
        and rc.relname not in ('centres', 'platform_staff', 'policy_versions')
      order by (a.attname = 'branch_id') desc, (a.attname = 'id') desc, a.attname
    loop
      args := args || (fk.attname || ':' || fk.parent);
    end loop;
    execute format(
      'create trigger zz_fill_centre_id before insert on public.%I for each row execute function public.fill_centre_id(%s)',
      t.relname,
      coalesce((select string_agg(quote_literal(x), ', ') from unnest(args) x), ''));
  end loop;
end;
$$;

-- ---------------------------------------------------------------------
-- my_centre() and the scoped my_branches()
-- ---------------------------------------------------------------------

create or replace function public.my_centre()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.centre_id
  from public.profiles p
  where p.id = public.current_user_id()
    and p.is_active
    and p.deleted_at is null;
$$;

revoke execute on function public.my_centre(), public.is_backend() from public, anon;
grant execute on function public.my_centre(), public.is_backend() to authenticated, app_definer;

-- A SuperAdmin (Centre head) acts in every branch of their own centre.
create or replace function public.my_branches()
returns uuid[]
language sql
stable
security definer
set search_path = ''
as $$
  select case public.my_role()
    when 'super_admin' then
      coalesce((select array_agg(b.id) from public.branches b
                where b.centre_id = public.my_centre()), '{}')
    when 'admin' then
      coalesce((select array_agg(sb.branch_id) from public.staff_branches sb
                where sb.user_id = public.current_user_id()), '{}')
    when 'teacher' then
      coalesce((select array_agg(sb.branch_id) from public.staff_branches sb
                where sb.user_id = public.current_user_id()), '{}')
    else '{}'::uuid[]
  end;
$$;

-- Helpers that read only the caller's own rows stay owned by postgres.
insert into internal.cross_centre_functions values ('public.my_centre()'::regprocedure);
insert into internal.cross_centre_functions values ('public.my_branches()'::regprocedure);
insert into internal.cross_centre_functions values ('public.fill_centre_id()'::regprocedure);
insert into internal.cross_centre_functions values ('public.centre_default()'::regprocedure);
-- app_definer may not use the auth schema, so auth.uid() is read through
-- current_user_id() running as postgres.
alter function public.current_user_id() security definer;
insert into internal.cross_centre_functions values ('public.current_user_id()'::regprocedure);
insert into internal.cross_centre_functions values ('public.my_role()'::regprocedure);
insert into internal.cross_centre_functions values ('public.my_account_role()'::regprocedure);
insert into internal.cross_centre_functions values ('public.has_perm(text)'::regprocedure);
insert into internal.cross_centre_functions values ('public.my_gate()'::regprocedure);
insert into internal.cross_centre_functions values ('public.my_gate_ok()'::regprocedure);
-- These touch auth, net or vault, which app_definer cannot read.
insert into internal.cross_centre_functions values ('public.create_account_rows(uuid, text, text, text, uuid[], jsonb)'::regprocedure);
insert into internal.cross_centre_functions values ('public.kick_dispatch()'::regprocedure);
do $$
declare
  f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_proc p
           where p.pronamespace = 'public'::regnamespace and p.proname = 'anonymise_person'
  loop
    insert into internal.cross_centre_functions values (f);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------
-- Audit rows carry the audited row's centre
-- ---------------------------------------------------------------------

create or replace function public.audit_row()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  old_row jsonb;
  new_row jsonb;
  any_row jsonb;
  id_column text := coalesce(tg_argv[0], 'id');
  branch_column text := coalesce(tg_argv[1], 'branch_id');
begin
  if tg_op in ('UPDATE', 'DELETE') then
    old_row := to_jsonb(old);
  end if;
  if tg_op in ('INSERT', 'UPDATE') then
    new_row := to_jsonb(new);
  end if;
  any_row := coalesce(new_row, old_row);

  insert into public.audit_log (centre_id, actor_id, table_name, row_id, action, branch_id, before, after)
  values (
    (any_row ->> 'centre_id')::uuid,
    public.current_user_id(),
    tg_table_name,
    any_row ->> id_column,
    lower(tg_op),
    (any_row ->> branch_column)::uuid,
    old_row,
    new_row
  );

  return null;
end;
$$;

-- ---------------------------------------------------------------------
-- Unique keys per centre
-- ---------------------------------------------------------------------

do $$
declare
  r record;
begin
  -- Drop the old global keys, whether made as constraints or indexes.
  for r in
    select c.relname as tbl, i.relname as idx, con.conname
    from pg_index x
    join pg_class i on i.oid = x.indexrelid
    join pg_class c on c.oid = x.indrelid
    left join pg_constraint con on con.conindid = x.indexrelid and con.contype in ('u', 'p')
    where c.relnamespace = 'public'::regnamespace
      and i.relname in (
        'academic_years_label_key', 'academic_years_one_current', 'boards_name_key',
        'mediums_name_key', 'branches_code_key', 'profiles_username_lower_key',
        'students_admission_no_key', 'receipts_number_key', 'app_settings_pkey',
        'org_branding_pkey')
  loop
    if r.conname is not null then
      execute format('alter table public.%I drop constraint %I', r.tbl, r.conname);
    else
      execute format('drop index public.%I', r.idx);
    end if;
  end loop;
end;
$$;

create unique index academic_years_label_key on public.academic_years (centre_id, label);
create unique index academic_years_one_current on public.academic_years (centre_id) where is_current;
create unique index boards_name_key on public.boards (centre_id, lower(btrim(name)));
create unique index mediums_name_key on public.mediums (centre_id, lower(btrim(name)));
alter table public.branches add constraint branches_code_key unique (centre_id, code);
create unique index profiles_username_lower_key on public.profiles (centre_id, lower(username));
create unique index students_admission_no_key on public.students (centre_id, admission_no);
create unique index receipts_number_key on public.receipts (centre_id, number);
alter table public.app_settings add primary key (centre_id, key);
alter table public.org_branding drop constraint if exists org_branding_id_check;
alter table public.org_branding add primary key (centre_id);

-- ---------------------------------------------------------------------
-- Row level security: restrictive centre policy + definer access
-- ---------------------------------------------------------------------

do $$
declare
  t record;
begin
  for t in
    select c.relname
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    join pg_attribute a on a.attrelid = c.oid and a.attname = 'centre_id' and not a.attisdropped
    where n.nspname = 'public' and c.relkind = 'r' and c.relname <> 'centres'
  loop
    execute format('alter table public.%I enable row level security', t.relname);
    execute format(
      'create policy centre_isolation on public.%I as restrictive for all to public '
      'using (centre_id = (select public.my_centre()) or (select public.is_backend())) '
      'with check (centre_id = (select public.my_centre()) or (select public.is_backend()))',
      t.relname);
    execute format(
      'create policy definer_access on public.%I for all to app_definer using (true) with check (true)',
      t.relname);
  end loop;
end;
$$;

-- policy_versions is platform wide (the privacy text); definers read it.
create policy definer_access on public.policy_versions
  for all to app_definer using (true) with check (true);

alter table public.centres enable row level security;
alter table public.platform_staff enable row level security;
revoke all on table public.centres, public.platform_staff from anon, authenticated;
grant select on table public.centres to authenticated;

create policy centres_select on public.centres
  for select to authenticated
  using (id = (select public.my_centre()));
create policy definer_access on public.centres
  for all to app_definer using (id = (select public.my_centre()) or (select public.is_backend()))
  with check (id = (select public.my_centre()) or (select public.is_backend()));
create policy definer_access on public.platform_staff
  for select to app_definer using (user_id = (select public.current_user_id()));

grant select, insert, update, delete on all tables in schema public to app_definer;
grant usage, select on all sequences in schema public to app_definer;
grant execute on all functions in schema public to app_definer;
alter default privileges in schema public grant select, insert, update, delete on tables to app_definer;
alter default privileges in schema public grant usage, select on sequences to app_definer;
alter default privileges in schema public grant execute on functions to app_definer;

-- ---------------------------------------------------------------------
-- Hand SECURITY DEFINER functions to app_definer
-- ---------------------------------------------------------------------

-- Run at the end of every later migration that adds definer functions.
create or replace function public.adopt_definer_functions()
returns integer
language plpgsql
set search_path = ''
as $$
declare
  f record;
  n integer := 0;
begin
  -- A new owner needs CREATE on the schema at the moment of the change.
  grant create on schema public to app_definer;
  for f in
    select p.oid::regprocedure as sig
    from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and p.prosecdef
      and p.proowner <> 'app_definer'::regrole
      and p.oid not in (select c.fn::oid from internal.cross_centre_functions c)
  loop
    execute format('alter function %s owner to app_definer', f.sig);
    n := n + 1;
  end loop;
  revoke create on schema public from app_definer;
  return n;
end;
$$;

revoke execute on function public.adopt_definer_functions() from public, anon, authenticated, app_definer;

select public.adopt_definer_functions();
