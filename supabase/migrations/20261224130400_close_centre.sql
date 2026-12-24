-- M5d: close a centre, export all its data, delete one's own account, and
-- people rights by office staff level.
--
-- * centre_data_export(): every row the centre holds, table by table, for
--   the Centre head (Edge Function export-centre-data writes it to R2 and
--   returns a 10-minute link). Device tokens, sign-in reset codes and the
--   outgoing notification queue are left out; files are listed, their
--   bytes stay on R2.
-- * close_centre(code, reason): the Centre head types the centre code to
--   confirm. The centre is marked closed, every login of the centre is
--   switched off (kept in centre_closures so the platform team can reopen
--   it within 30 days); centres.delete_after is set to 30 days on, so M2's
--   deletion job removes the data then, unless the platform undoes it.
-- * delete_my_account(reason): app stores ask that people can delete their
--   own account in the app. A student's goes to the office as a delete
--   request (the existing DPDP flow); a teacher's or office staff
--   member's own account is hidden at once (30 days, then anonymised); a
--   Centre head deletes theirs only when another Centre head remains,
--   otherwise they close the centre.
-- * can_manage_person(): office staff need Edit on Students or Teachers to
--   change a person, Full to delete or deactivate them.

create table public.centre_closures (
  centre_id uuid primary key default public.centre_default() references public.centres (id) on delete restrict,
  closed_by uuid not null references public.profiles (id) on delete restrict,
  reason text check (reason is null or length(reason) <= 500),
  closed_at timestamptz not null default now(),
  deactivated_ids uuid[] not null default '{}',
  reopened_at timestamptz
);

create index centre_closures_closed_by_idx on public.centre_closures (closed_by);

create policy centre_closures_select on public.centre_closures
  for select to authenticated using ((select public.my_role()) = 'super_admin');

select internal.tenant_table('public.centre_closures');

revoke all on table public.centre_closures from anon, authenticated;
grant select on table public.centre_closures to authenticated, service_role;

-- Every table that holds a centre's rows, as one jsonb document.
create or replace function public.centre_data_export()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_centre uuid := public.my_centre();
  t record;
  v_rows jsonb;
  v_out jsonb;
begin
  if public.my_role() is distinct from 'super_admin' or v_centre is null then
    raise exception 'Only the Centre head exports the centre''s data' using errcode = 'insufficient_privilege';
  end if;
  v_out := jsonb_build_object(
    'exported_at', now(),
    'centre', (select to_jsonb(c) from public.centres c where c.id = v_centre),
    'tables', '{}'::jsonb);
  for t in
    select c.relname
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    join pg_attribute a on a.attrelid = c.oid and a.attname = 'centre_id' and not a.attisdropped
    where n.nspname = 'public' and c.relkind = 'r'
      and c.relname not in ('push_tokens', 'reset_requests', 'notification_outbox', 'centres')
    order by c.relname
  loop
    execute format('select coalesce(jsonb_agg(to_jsonb(x) - ''centre_id''), ''[]''::jsonb) from public.%I x where x.centre_id = $1', t.relname)
      into v_rows using v_centre;
    v_out := jsonb_set(v_out, array['tables', t.relname], v_rows);
  end loop;
  return v_out;
end;
$$;

create or replace function public.close_centre(p_code text, p_reason text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_centre public.centres;
  v_ids uuid[];
begin
  if public.my_role() is distinct from 'super_admin' then
    raise exception 'Only the Centre head closes the centre' using errcode = 'insufficient_privilege';
  end if;
  select * into v_centre from public.centres c where c.id = public.my_centre() for update;
  if not found or v_centre.status = 'closed' then
    raise exception 'The centre is already closed' using errcode = 'check_violation', hint = 'centre_closed';
  end if;
  if lower(btrim(coalesce(p_code, ''))) <> v_centre.code then
    raise exception 'Type the centre code to confirm' using errcode = 'check_violation', hint = 'centre_code';
  end if;

  select coalesce(array_agg(p.id), '{}') into v_ids
  from public.profiles p where p.centre_id = v_centre.id and p.is_active;

  insert into public.centre_closures (centre_id, closed_by, reason, deactivated_ids)
  values (v_centre.id, public.current_user_id(), nullif(btrim(coalesce(p_reason, '')), ''), v_ids)
  on conflict (centre_id) do update
    set closed_by = excluded.closed_by, reason = excluded.reason, closed_at = now(),
        deactivated_ids = excluded.deactivated_ids, reopened_at = null;

  -- Support access ends with the centre (M2's grants and sessions).
  update public.support_sessions set ended_at = now()
  where centre_id = v_centre.id and ended_at is null;
  update public.support_access_grants set revoked_at = now()
  where centre_id = v_centre.id and revoked_at is null and ends_at > now();
  -- M2's deletion job removes the data at delete_after (closed_at + 30 days);
  -- the platform team can undo it until then (platform_cancel_delete).
  update public.centres set status = 'closed', closed_at = now(), delete_after = now() + interval '30 days'
  where id = v_centre.id;
  -- Everyone but the caller now; the caller's own login is switched off by
  -- the Edge Function close-centre (finish_centre_close, service role),
  -- because the caller's audit rows need their centre until the end.
  update public.profiles set is_active = false
  where id = any (v_ids) and id <> public.current_user_id();
  return v_centre.id;
end;
$$;

-- Service role only: switches off the logins still on in a closed centre.
create or replace function public.finish_centre_close(p_centre uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.centres c where c.id = p_centre and c.status = 'closed') then
    raise exception 'The centre is not closed' using errcode = 'check_violation';
  end if;
  update public.profiles p set is_active = false
  where p.centre_id = p_centre and p.is_active
    and exists (select 1 from public.centre_closures cc
                where cc.centre_id = p_centre and p.id = any (cc.deactivated_ids));
end;
$$;

revoke execute on function public.finish_centre_close(uuid) from public, anon, authenticated;
grant execute on function public.finish_centre_close(uuid) to service_role;

create or replace function public.delete_my_account(p_reason text default null)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me public.profiles;
begin
  select * into v_me from public.profiles p
  where p.id = public.current_user_id() and p.is_active and p.deleted_at is null;
  if not found then
    raise exception 'Not allowed' using errcode = 'insufficient_privilege';
  end if;
  if v_me.role = 'student' then
    perform public.ask_data_request('delete', v_me.full_name, nullif(btrim(coalesce(p_reason, '')), ''));
    return 'requested';
  end if;
  if v_me.role = 'super_admin' and not exists (
    select 1 from public.profiles p
    where p.role = 'super_admin' and p.id <> v_me.id and p.is_active and p.deleted_at is null
  ) then
    raise exception 'You are the only Centre head. Close the centre instead.'
      using errcode = 'check_violation', hint = 'last_centre_head';
  end if;
  insert into public.audit_log (actor_id, table_name, row_id, action, after)
  values (v_me.id, 'account_deletions', v_me.id::text, 'insert',
          jsonb_build_object('reason', nullif(btrim(coalesce(p_reason, '')), '')));
  -- The Edge Function delete-my-account finishes it with the service role
  -- (finish_account_deletion), because once the account is gone the caller
  -- has no centre left to write the audit row in.
  return 'delete';
end;
$$;

-- Service role only: hides the account (30 days, then anonymised by the
-- existing job) after delete_my_account() said 'delete' for this user.
create or replace function public.finish_account_deletion(p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.audit_log a
                 where a.table_name = 'account_deletions' and a.row_id = p_user::text
                   and a.occurred_at > now() - interval '10 minutes') then
    raise exception 'Not asked' using errcode = 'insufficient_privilege';
  end if;
  update public.profiles set deleted_at = now(), is_active = false
  where id = p_user and role <> 'student' and deleted_at is null;
end;
$$;

revoke execute on function public.finish_account_deletion(uuid) from public, anon, authenticated;
grant execute on function public.finish_account_deletion(uuid) to service_role;

-- People rights for office staff follow their Students / Teachers level.
create or replace function public.can_manage_person(p_user uuid, p_action text default 'edit')
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select case
      when p.id = public.current_user_id() or p.role = 'super_admin' then false
      when public.my_role() = 'super_admin' then true
      when public.my_role() is distinct from 'admin' then false
      when p.role = 'student' then
        public.has_perm(case when p_action in ('delete', 'deactivate') then 'students:full' else 'students' end)
        and exists (
          select 1 from public.students s
          where s.id = p.id and s.branch_id = any (public.my_branches())
        )
      when p.role = 'teacher' then
        public.has_perm(case when p_action in ('delete', 'deactivate') then 'teachers:full' else 'teachers' end)
        and exists (
          select 1 from public.staff_branches sb
          where sb.user_id = p.id and sb.branch_id = any (public.my_branches())
        )
        and (
          p_action = 'reset'
          or not exists (
            select 1 from public.staff_branches sb
            where sb.user_id = p.id and not (sb.branch_id = any (public.my_branches()))
          )
        )
      else false
    end
    from public.profiles p
    where p.id = p_user
  ), false);
$$;

-- Switching a person off is archiving: Full, like delete.
do $$
declare
  v_def text := pg_get_functiondef('public.set_person_active(uuid, boolean)'::regprocedure);
  v_find text := $x$if not public.can_manage_person(p_user, 'edit') then$x$;
begin
  if position(v_find in v_def) = 0 then
    raise exception 'm5: set_person_active does not contain the expected text';
  end if;
  execute replace(v_def, v_find,
    $x$if not public.can_manage_person(p_user, case when p_active then 'edit' else 'deactivate' end) then$x$);
end;
$$;

revoke execute on function public.centre_data_export(), public.close_centre(text, text),
  public.delete_my_account(text) from public, anon;
grant execute on function public.centre_data_export(), public.close_centre(text, text),
  public.delete_my_account(text) to authenticated;

select public.adopt_definer_functions();
