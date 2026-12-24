-- One call makes a new table a tenant table (SaaS, unit S02 follow-up).
-- Every later migration that creates a table holding a centre's data runs
--   select internal.tenant_table('public.my_table');
-- after creating it (and its own permissive policies), and ends with
--   select public.adopt_definer_functions();
-- It adds centre_id (default: the caller's centre), its index, the fill
-- trigger (inherits the centre from the first parent that is set: branch
-- first, then each single-column foreign key), the restrictive
-- centre_isolation policy and app_definer's access, and turns RLS on.
create or replace function internal.tenant_table(p_table regclass)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_name text;
  v_schema text;
  fk record;
  args text[] := '{}';
begin
  select c.relname, n.nspname into v_name, v_schema
  from pg_class c join pg_namespace n on n.oid = c.relnamespace where c.oid = p_table;
  if v_schema <> 'public' then
    raise exception 'tenant_table: only public tables';
  end if;

  if not exists (select 1 from pg_attribute a
                 where a.attrelid = p_table and a.attname = 'centre_id' and not a.attisdropped) then
    execute format(
      'alter table public.%I add column centre_id uuid not null default public.centre_default() '
      'references public.centres (id) on delete restrict', v_name);
  else
    execute format('alter table public.%I alter column centre_id set default public.centre_default()', v_name);
  end if;
  execute format('create index if not exists %I on public.%I (centre_id)', v_name || '_centre_id_idx', v_name);

  for fk in
    select a.attname, rc.relname as parent
    from pg_constraint con
    join pg_attribute a on a.attrelid = con.conrelid and a.attnum = con.conkey[1]
    join pg_class rc on rc.oid = con.confrelid
    join pg_namespace rn on rn.oid = rc.relnamespace
    where con.conrelid = p_table and con.contype = 'f' and cardinality(con.conkey) = 1
      and rn.nspname = 'public'
      and rc.relname not in ('centres', 'platform_staff', 'policy_versions')
      and a.attname <> 'centre_id'
    order by (a.attname = 'branch_id') desc, (a.attname = 'id') desc, a.attname
  loop
    args := args || (fk.attname || ':' || fk.parent);
  end loop;
  execute format('drop trigger if exists zz_fill_centre_id on public.%I', v_name);
  execute format(
    'create trigger zz_fill_centre_id before insert on public.%I for each row execute function public.fill_centre_id(%s)',
    v_name, coalesce((select string_agg(quote_literal(x), ', ') from unnest(args) x), ''));

  execute format('alter table public.%I enable row level security', v_name);
  execute format('drop policy if exists centre_isolation on public.%I', v_name);
  execute format(
    'create policy centre_isolation on public.%I as restrictive for all to public '
    'using (centre_id = (select public.my_centre()) or (select public.is_backend())) '
    'with check (centre_id = (select public.my_centre()) or (select public.is_backend()))', v_name);
  execute format('drop policy if exists definer_access on public.%I', v_name);
  execute format(
    'create policy definer_access on public.%I for all to app_definer using (true) with check (true)', v_name);
  execute format('grant select, insert, update, delete on table public.%I to app_definer', v_name);
end;
$$;

revoke all on function internal.tenant_table(regclass) from public;
