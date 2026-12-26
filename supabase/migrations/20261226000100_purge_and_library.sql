-- Two follow-ups from the hand-over (2026-12-26).
--
-- 1. Closed-centre purge. 30 days after a centre closes (delete_after),
--    the daily purge-centres job deletes every row of the centre, its
--    sign-ins and, through the purge-files Edge Function, its files in
--    R2. Kept as the company's records: the centres row (marked
--    purged_at), invoices, centre_events, centre_notes,
--    coupon_redemptions and internal.billing_events.
-- 2. Teacher library. When the centre's policy lets teachers see the
--    whole content library, library_subjects() lists the other batches'
--    subjects in the teacher's branches (notes and recordings only, read
--    only); content_list already returns them.

-- 1 -------------------------------------------------------------------
alter table public.centres add column if not exists purged_at timestamptz;

-- R2 objects of purged centres, waiting for purge-files to delete them.
-- Not a tenant table: its rows outlive the centre's rows.
create table internal.purge_files (
  object_key text primary key,
  centre_id uuid not null references public.centres (id),
  attempts integer not null default 0,
  queued_at timestamptz not null default now()
);
revoke all on table internal.purge_files from public, anon, authenticated;

-- Append-only ledgers and receipts allow a delete only inside a purge of
-- that row's centre, run by the backend.
select internal.patch_function(
  'public.ledger_append_only()'::regprocedure,
  'begin
  raise exception',
  'begin
  if tg_op = ''DELETE'' and public.is_backend()
     and coalesce(current_setting(''app.purge_centre'', true), '''') = old.centre_id::text then
    return old;
  end if;
  raise exception');

select internal.patch_function(
  'public.receipt_file_only()'::regprocedure,
  'begin
  if tg_op = ''DELETE'' or',
  'begin
  if tg_op = ''DELETE'' and public.is_backend()
     and coalesce(current_setting(''app.purge_centre'', true), '''') = old.centre_id::text then
    return old;
  end if;
  if tg_op = ''DELETE'' or');

-- Deletes one closed centre's rows and sign-ins, after queueing its files.
-- Runs as the table owner (listed in cross_centre_functions), from the
-- daily job only. Tables are emptied in passes, because foreign keys are
-- `on delete restrict` and triggers add rows (audit, notifications) while
-- others go; a pass that deletes nothing while rows remain stops the
-- purge and rolls it back.
create or replace function public.purge_centre(p_centre uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_centre public.centres;
  v_users uuid[];
  v_tables text[];
  v_table text;
  v_left integer;
  v_gone integer;
  v_pass_gone integer;
  v_total integer := 0;
  v_files integer;
  v_pass integer := 0;
begin
  if not public.is_backend() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  select * into v_centre from public.centres c where c.id = p_centre for update;
  if v_centre.id is null then
    raise exception 'Centre not found' using errcode = 'no_data_found';
  end if;
  if v_centre.status <> 'closed' or v_centre.delete_after is null
     or v_centre.delete_after > now() or v_centre.purged_at is not null then
    raise exception 'This centre is not due for deletion' using errcode = 'check_violation',
      hint = 'not_due';
  end if;

  perform set_config('app.purge_centre', p_centre::text, true);

  insert into internal.purge_files (object_key, centre_id)
  select f.object_key, p_centre from public.files f
  where f.centre_id = p_centre and f.object_key is not null
  union
  select b.logo_key, p_centre from public.branding b
  where b.centre_id = p_centre and b.logo_key is not null
  on conflict (object_key) do nothing;
  get diagnostics v_files = row_count;

  select coalesce(array_agg(p.id), '{}') into v_users
  from public.profiles p where p.centre_id = p_centre;

  select array_agg(c.relname::text order by c.relname) into v_tables
  from pg_catalog.pg_class c
  join pg_catalog.pg_attribute a on a.attrelid = c.oid and a.attname = 'centre_id'
    and not a.attisdropped
  where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
    and c.relname not in ('centres', 'invoices', 'centre_events', 'centre_notes',
                          'coupon_redemptions');

  loop
    v_pass := v_pass + 1;
    v_pass_gone := 0;
    v_left := 0;
    foreach v_table in array v_tables loop
      begin
        execute format('delete from public.%I where centre_id = $1', v_table) using p_centre;
        get diagnostics v_gone = row_count;
        v_pass_gone := v_pass_gone + v_gone;
      exception when others then
        null; -- another table still points at these rows; next pass
      end;
    end loop;
    v_total := v_total + v_pass_gone;
    foreach v_table in array v_tables loop
      execute format('select count(*)::int from public.%I where centre_id = $1', v_table)
        into v_gone using p_centre;
      v_left := v_left + v_gone;
    end loop;
    exit when v_left = 0;
    if v_pass_gone = 0 or v_pass >= 50 then
      raise exception 'Purge stuck with % rows left', v_left using errcode = 'check_violation',
        hint = 'purge_stuck';
    end if;
  end loop;

  delete from auth.users u where u.id = any (v_users);

  update public.centres set purged_at = now() where id = p_centre;
  perform set_config('app.purge_centre', '', true);
  return jsonb_build_object('rows', v_total, 'logins', cardinality(v_users), 'files', v_files,
                            'passes', v_pass);
end;
$$;
revoke execute on function public.purge_centre(uuid) from public, anon, authenticated;

-- The daily job: every due centre in its own subtransaction, so one that
-- fails is left for the next day and the others still go. Then wakes
-- purge-files when files wait.
create or replace function public.purge_due_centres()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  n integer := 0;
begin
  if not public.is_backend() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  for v_id in
    select c.id from public.centres c
    where c.status = 'closed' and c.delete_after is not null and c.delete_after <= now()
      and c.purged_at is null
    order by c.delete_after
  loop
    begin
      perform public.purge_centre(v_id);
      n := n + 1;
    exception when others then
      raise warning 'purge of centre % failed: %', v_id, sqlerrm;
    end;
  end loop;
  perform public.kick_purge_files();
  return n;
end;
$$;
revoke execute on function public.purge_due_centres() from public, anon, authenticated;

-- Wakes purge-files when R2 objects wait. Uses the notification secrets:
-- the URL is dispatch_url with the function name swapped.
create or replace function public.kick_purge_files()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  url text;
  secret text;
begin
  if not exists (select 1 from internal.purge_files) then
    return;
  end if;
  select s.decrypted_secret into url from vault.decrypted_secrets s where s.name = 'dispatch_url';
  select s.decrypted_secret into secret from vault.decrypted_secrets s where s.name = 'dispatch_secret';
  if url is null or secret is null then
    return;
  end if;
  perform net.http_post(
    url := regexp_replace(url, 'dispatch-notifications/?$', 'purge-files'),
    body := '{}'::jsonb,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-dispatch-secret', secret),
    timeout_milliseconds := 10000
  );
end;
$$;
revoke execute on function public.kick_purge_files() from public, anon, authenticated;

-- purge-files takes a batch of keys (counted as an attempt) and reports
-- the ones R2 deleted; keys tried 10 times stay for a person to look at.
create or replace function public.claim_purge_files(p_limit integer default 100)
returns setof text
language sql
security definer
set search_path = ''
as $$
  update internal.purge_files f set attempts = f.attempts + 1
  where f.object_key in (
    select g.object_key from internal.purge_files g
    where g.attempts < 10
    order by g.queued_at
    limit least(greatest(coalesce(p_limit, 100), 1), 500)
    for update skip locked)
  returning f.object_key;
$$;
revoke execute on function public.claim_purge_files(integer) from public, anon, authenticated;
grant execute on function public.claim_purge_files(integer) to service_role;

create or replace function public.finish_purge_files(p_keys text[])
returns integer
language sql
security definer
set search_path = ''
as $$
  with gone as (
    delete from internal.purge_files f where f.object_key = any (p_keys) returning 1
  )
  select count(*)::int from gone;
$$;
revoke execute on function public.finish_purge_files(text[]) from public, anon, authenticated;
grant execute on function public.finish_purge_files(text[]) to service_role;

insert into internal.cross_centre_functions (fn, reason) values
  ('public.purge_centre(uuid)', 'deletes a closed centre''s rows as the table owner, and its sign-ins'),
  ('public.purge_due_centres()', 'daily job over every closed centre past delete_after'),
  ('public.kick_purge_files()', 'reads the Vault secrets to wake purge-files'),
  ('public.claim_purge_files(integer)', 'R2 keys of purged centres, for purge-files'),
  ('public.finish_purge_files(text[])', 'R2 keys of purged centres, for purge-files')
on conflict (fn) do nothing;

do $$
begin
  perform cron.schedule('purge-closed-centres', '30 21 * * *', 'select public.purge_due_centres()');
  perform cron.schedule('purge-files', '45 * * * *', 'select public.kick_purge_files()');
end
$$;

-- 2 -------------------------------------------------------------------
create or replace function public.library_subjects()
returns table (branch_id uuid, batch_id uuid, batch_name text, subject_id uuid,
               subject_name text, notes integer, recordings integer,
               last_posted_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select bs.branch_id, bs.batch_id, b.name, bs.subject_id, s.name,
    (select count(*)::int from public.notes n
     where n.batch_id = bs.batch_id and n.subject_id = bs.subject_id and n.deleted_at is null),
    (select count(*)::int from public.recordings r
     where r.batch_id = bs.batch_id and r.subject_id = bs.subject_id and r.deleted_at is null),
    greatest(
      (select max(n.created_at) from public.notes n
       where n.batch_id = bs.batch_id and n.subject_id = bs.subject_id and n.deleted_at is null),
      (select max(r.created_at) from public.recordings r
       where r.batch_id = bs.batch_id and r.subject_id = bs.subject_id and r.deleted_at is null))
  from public.batch_subjects bs
  join public.batches b on b.id = bs.batch_id and b.is_active
  join public.subjects s on s.id = bs.subject_id
  where public.my_role() = 'teacher'
    and bs.branch_id = any (public.my_branches())
    and public.can_see_library(bs.branch_id)
    and bs.academic_year_id = (select y.id from public.academic_years y where y.is_current)
    and not exists (
      select 1 from public.teacher_assignments a
      where a.teacher_id = public.current_user_id()
        and a.batch_id = bs.batch_id and a.subject_id = bs.subject_id
        and coalesce(a.ends_on, 'infinity'::date) >= public.today_ist())
  order by b.name, s.name;
$$;
revoke execute on function public.library_subjects() from public, anon;
grant execute on function public.library_subjects() to authenticated;

select public.adopt_definer_functions();
