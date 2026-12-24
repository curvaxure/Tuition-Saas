-- Unit 12a: in-app inbox, notification outbox, push tokens, settings and
-- the reset-request counter. See context/specs/12-notifications.md.
--   notify()            later units call it in the same transaction as
--                       their change: inbox row + outbox rows per channel
--   claim_outbox()      the dispatcher (service role) takes due rows
--   finish_outbox()     marks a row sent, or schedules a retry
--   kick_dispatch()     pg_cron, every minute: wakes the dispatcher when
--                       rows are due (URL and secret from Vault)

-- ---------------------------------------------------------------------
-- 1. Tables
-- ---------------------------------------------------------------------

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  branch_id uuid references public.branches (id) on delete set null,
  -- What happened, e.g. announcement, lecture_cancelled, leave_decision.
  kind text not null check (kind ~ '^[a-z_]{1,40}$'),
  title text not null check (length(btrim(title)) between 1 and 120),
  body text not null check (length(body) between 1 and 1000),
  -- Where tapping it leads, e.g. {"screen": "/student/timetable"}.
  data jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

comment on table public.notifications is
  'In-app inbox: one row per person per notification. Written only by notify(); each person reads and marks read their own.';

create index notifications_user_created_idx on public.notifications (user_id, created_at desc);
create index notifications_unread_idx on public.notifications (user_id) where read_at is null;

create table public.notification_outbox (
  id uuid primary key default gen_random_uuid(),
  notification_id uuid not null references public.notifications (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  channel text not null check (channel in ('email', 'push')),
  status text not null default 'pending'
    check (status in ('pending', 'sending', 'sent', 'failed')),
  attempts integer not null default 0 check (attempts between 0 and 5),
  next_attempt_at timestamptz not null default now(),
  -- Set when a try starts; a row stuck in sending for 10 minutes is retried.
  locked_at timestamptz,
  last_error text check (last_error is null or length(last_error) <= 500),
  sent_at timestamptz,
  created_at timestamptz not null default now()
);

comment on table public.notification_outbox is
  'Messages waiting to be sent by dispatch-notifications (email, push), with retries. Service role only.';

create index notification_outbox_due_idx on public.notification_outbox (next_attempt_at)
  where status in ('pending', 'sending');

create table public.push_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  -- Expo push token, or a Web Push subscription as JSON text.
  token text not null check (length(token) between 1 and 2000),
  platform text not null check (platform in ('ios', 'android', 'web')),
  device_name text check (device_name is null or length(device_name) <= 100),
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  -- Siblings on one phone each register the same token for themselves.
  unique (user_id, token)
);

comment on table public.push_tokens is
  'Devices that receive push for a person. Each child on a shared phone has its own row for the same token.';

create table public.notification_settings (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  -- No push or email for announcements; the inbox still shows them.
  mute_announcements boolean not null default false,
  updated_at timestamptz not null default now()
);

create trigger notification_settings_set_updated_at before update on public.notification_settings
  for each row execute function public.set_updated_at();

create table public.reset_requests (
  id bigint generated always as identity primary key,
  username text not null check (length(username) between 1 and 60),
  requested_at timestamptz not null default now()
);

comment on table public.reset_requests is
  'Forgot-password requests per username, for the hourly limit in request-reset. Service role only.';

create index reset_requests_username_idx on public.reset_requests (lower(username), requested_at desc);

-- ---------------------------------------------------------------------
-- 2. Row-level security and grants
-- ---------------------------------------------------------------------

alter table public.notifications enable row level security;
alter table public.notification_outbox enable row level security;
alter table public.push_tokens enable row level security;
alter table public.notification_settings enable row level security;
alter table public.reset_requests enable row level security;

create policy notifications_select on public.notifications
  for select to authenticated using (user_id = public.current_user_id());
create policy notifications_update on public.notifications
  for update to authenticated
  using (user_id = public.current_user_id()) with check (user_id = public.current_user_id());

create policy push_tokens_select on public.push_tokens
  for select to authenticated using (user_id = public.current_user_id());

create policy notification_settings_select on public.notification_settings
  for select to authenticated using (user_id = public.current_user_id());
create policy notification_settings_insert on public.notification_settings
  for insert to authenticated with check (user_id = public.current_user_id());
create policy notification_settings_update on public.notification_settings
  for update to authenticated
  using (user_id = public.current_user_id()) with check (user_id = public.current_user_id());

revoke all on table
  public.notifications, public.notification_outbox, public.push_tokens,
  public.notification_settings, public.reset_requests
  from anon, authenticated;

grant select on table public.notifications, public.push_tokens, public.notification_settings
  to authenticated;
-- Only marking read; nothing else about a notification can change.
grant update (read_at) on table public.notifications to authenticated;
grant insert (user_id, mute_announcements), update (mute_announcements)
  on table public.notification_settings to authenticated;

grant select, insert, update, delete on table
  public.notifications, public.notification_outbox, public.push_tokens,
  public.notification_settings, public.reset_requests
  to service_role;
grant usage on sequence public.reset_requests_id_seq to service_role;

-- ---------------------------------------------------------------------
-- 3. notify(): the one way to tell someone something
-- ---------------------------------------------------------------------

-- Where a person's email goes: staff contact email, the parent email for
-- students. Null when there is none.
create or replace function public.email_of(p_user uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case p.role
    when 'student' then (select s.parent_email from public.students s where s.id = p.id)
    else p.contact_email
  end
  from public.profiles p
  where p.id = p_user;
$$;

-- Inbox row, plus an email row when there is an address and a push row
-- when the person has a device, unless they muted this kind. Returns the
-- notification id, or null for people who cannot sign in.
create or replace function public.notify(
  p_user uuid,
  p_kind text,
  p_title text,
  p_body text,
  p_data jsonb default '{}'::jsonb,
  p_branch uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_id uuid;
  muted boolean;
begin
  if not exists (
    select 1 from public.profiles p
    where p.id = p_user and p.is_active and p.deleted_at is null and p.anonymised_at is null
  ) then
    return null;
  end if;

  insert into public.notifications (user_id, branch_id, kind, title, body, data)
  values (p_user, p_branch, p_kind, btrim(p_title), p_body, coalesce(p_data, '{}'::jsonb))
  returning id into new_id;

  muted := p_kind = 'announcement' and coalesce(
    (select s.mute_announcements from public.notification_settings s where s.user_id = p_user),
    false);
  if muted then
    return new_id;
  end if;

  if public.email_of(p_user) is not null then
    insert into public.notification_outbox (notification_id, user_id, channel)
    values (new_id, p_user, 'email');
  end if;
  if exists (select 1 from public.push_tokens t where t.user_id = p_user) then
    insert into public.notification_outbox (notification_id, user_id, channel)
    values (new_id, p_user, 'push');
  end if;
  return new_id;
end;
$$;

revoke execute on function public.email_of(uuid) from public, anon, authenticated;
grant execute on function public.email_of(uuid) to service_role;
revoke execute on function public.notify(uuid, text, text, text, jsonb, uuid)
  from public, anon, authenticated;
grant execute on function public.notify(uuid, text, text, text, jsonb, uuid) to service_role;

-- ---------------------------------------------------------------------
-- 4. The dispatcher's side (service role)
-- ---------------------------------------------------------------------

-- Takes up to p_limit due rows (and rows stuck in sending for 10
-- minutes), marks them sending and returns what is needed to send them.
create or replace function public.claim_outbox(p_limit integer default 50)
returns table (
  id uuid,
  channel text,
  user_id uuid,
  first_name text,
  kind text,
  title text,
  body text,
  data jsonb,
  email text,
  tokens text[]
)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  return query
  with due as (
    select o.id
    from public.notification_outbox o
    where (o.status = 'pending' and o.next_attempt_at <= now())
       or (o.status = 'sending' and o.locked_at < now() - interval '10 minutes')
    order by o.next_attempt_at
    limit greatest(1, least(coalesce(p_limit, 50), 200))
    for update skip locked
  ),
  taken as (
    update public.notification_outbox o
       set status = 'sending', attempts = least(o.attempts + 1, 5), locked_at = now()
      from due
     where o.id = due.id
    returning o.id, o.channel, o.user_id, o.notification_id
  )
  select t.id, t.channel, t.user_id,
         split_part(p.full_name, ' ', 1),
         n.kind, n.title, n.body, n.data,
         case when t.channel = 'email' then public.email_of(t.user_id) end,
         case when t.channel = 'push' then
           array(select pt.token from public.push_tokens pt where pt.user_id = t.user_id
                 order by pt.last_seen_at desc)
         end
  from taken t
  join public.notifications n on n.id = t.notification_id
  join public.profiles p on p.id = t.user_id;
end;
$$;

-- Sent, or failed: retry after 1, 5, 15, 60 minutes; failed after 5 tries.
create or replace function public.finish_outbox(p_id uuid, p_ok boolean, p_error text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.notification_outbox o
     set status = case
           when p_ok then 'sent'
           when o.attempts >= 5 then 'failed'
           else 'pending'
         end,
         sent_at = case when p_ok then now() end,
         locked_at = null,
         last_error = case when p_ok then null else left(p_error, 500) end,
         next_attempt_at = case
           when p_ok or o.attempts >= 5 then o.next_attempt_at
           else now() + (array[1, 5, 15, 60])[least(o.attempts, 4)] * interval '1 minute'
         end
   where o.id = p_id and o.status = 'sending';
end;
$$;

-- Push tokens that Expo reports as no longer valid.
create or replace function public.drop_push_tokens(p_tokens text[])
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.push_tokens where token = any (p_tokens);
$$;

revoke execute on function public.claim_outbox(integer) from public, anon, authenticated;
revoke execute on function public.finish_outbox(uuid, boolean, text) from public, anon, authenticated;
revoke execute on function public.drop_push_tokens(text[]) from public, anon, authenticated;
grant execute on function public.claim_outbox(integer) to service_role;
grant execute on function public.finish_outbox(uuid, boolean, text) to service_role;
grant execute on function public.drop_push_tokens(text[]) to service_role;

-- ---------------------------------------------------------------------
-- 5. The person's side
-- ---------------------------------------------------------------------

-- This device should get push for me (called after sign-in and consent).
create or replace function public.register_push_token(
  p_token text,
  p_platform text,
  p_device text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.current_user_id();
begin
  if me is null or public.my_role() is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  insert into public.push_tokens (user_id, token, platform, device_name)
  values (me, p_token, p_platform, nullif(btrim(p_device), ''))
  on conflict (user_id, token) do update
    set platform = excluded.platform, device_name = excluded.device_name,
        last_seen_at = now();
end;
$$;

-- Signing out on this device: no more push for me here.
create or replace function public.remove_push_token(p_token text)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.push_tokens
  where user_id = public.current_user_id() and token = p_token;
$$;

create or replace function public.mark_all_read()
returns void
language sql
security definer
set search_path = ''
as $$
  update public.notifications set read_at = now()
  where user_id = public.current_user_id() and read_at is null;
$$;

revoke execute on function public.register_push_token(text, text, text) from public, anon;
revoke execute on function public.remove_push_token(text) from public, anon;
revoke execute on function public.mark_all_read() from public, anon;
grant execute on function public.register_push_token(text, text, text) to authenticated;
grant execute on function public.remove_push_token(text) to authenticated;
grant execute on function public.mark_all_read() to authenticated;

-- ---------------------------------------------------------------------
-- 6. Waking the dispatcher every minute
-- ---------------------------------------------------------------------

create extension if not exists pg_net;

-- Calls dispatch-notifications when rows are due. The URL and the shared
-- secret are Vault secrets (dispatch_url, dispatch_secret) set per client
-- by the onboarding script; without them nothing is sent. Also clears
-- sent and failed rows older than a week.
create or replace function public.kick_dispatch()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  url text;
  secret text;
begin
  delete from public.notification_outbox
   where status in ('sent', 'failed') and coalesce(sent_at, next_attempt_at) < now() - interval '7 days';

  if not exists (
    select 1 from public.notification_outbox o
    where (o.status = 'pending' and o.next_attempt_at <= now())
       or (o.status = 'sending' and o.locked_at < now() - interval '10 minutes')
  ) then
    return;
  end if;

  select s.decrypted_secret into url from vault.decrypted_secrets s where s.name = 'dispatch_url';
  select s.decrypted_secret into secret from vault.decrypted_secrets s where s.name = 'dispatch_secret';
  if url is null or secret is null then
    return;
  end if;

  perform net.http_post(
    url := url,
    body := '{}'::jsonb,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-dispatch-secret', secret),
    timeout_milliseconds := 10000
  );
end;
$$;

revoke execute on function public.kick_dispatch() from public, anon, authenticated;

do $$
begin
  perform cron.schedule('dispatch-notifications', '* * * * *', 'select public.kick_dispatch()');
end
$$;
