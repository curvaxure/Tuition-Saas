-- M5c: support access (roles doc: "Support can open a centre only after its
-- Centre head grants time-limited access, and the visit is logged where the
-- Centre head can see it"), and centre-to-platform support contact.
--
-- * support_grants: the Centre head lets the platform team in for 1 to 24
--   hours, with an optional note; they can end it at any time.
-- * support_visits: each support session (15, 30 or 60 minutes, inside an
--   active grant) with the staff member's name and reason. The Centre head
--   sees every visit; their Centre heads get a notification when one starts.
-- * support_centre_overview(visit): what support sees during a session
--   (counts and setup, no payments, passwords or plan changes; canvas
--   W-P-Support). Full "see the app as the owner" mode stays with the
--   platform console (M2) and reads the same grant and visit rows.
-- * support_tickets / support_ticket_messages: a centre's questions to the
--   platform team (Contact support). The console (M2, W-P-Tickets) answers
--   with support_reply_ticket().
--
-- Functions that platform staff call work across centres, so they stay
-- owned by postgres and are listed in internal.cross_centre_functions.

create table public.support_grants (
  id uuid primary key default gen_random_uuid(),
  granted_by uuid not null references public.profiles (id) on delete restrict,
  starts_at timestamptz not null default now(),
  ends_at timestamptz not null,
  note text check (note is null or length(note) <= 300),
  revoked_at timestamptz,
  revoked_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at and ends_at <= starts_at + interval '24 hours')
);

create index support_grants_granted_by_idx on public.support_grants (granted_by);
create index support_grants_revoked_by_idx on public.support_grants (revoked_by);

create policy support_grants_select on public.support_grants
  for select to authenticated using ((select public.my_role()) = 'super_admin');

select internal.tenant_table('public.support_grants');
create index support_grants_active_idx on public.support_grants (centre_id, ends_at) where revoked_at is null;

create trigger support_grants_audit
  after insert or update or delete on public.support_grants
  for each row execute function public.audit_row();

create table public.support_visits (
  id uuid primary key default gen_random_uuid(),
  grant_id uuid not null references public.support_grants (id) on delete restrict,
  staff_user_id uuid not null references auth.users (id) on delete restrict,
  staff_name text not null check (length(btrim(staff_name)) between 1 and 120),
  reason text not null check (length(btrim(reason)) between 3 and 300),
  started_at timestamptz not null default now(),
  ends_at timestamptz not null,
  ended_at timestamptz,
  check (ends_at > started_at and ends_at <= started_at + interval '60 minutes')
);

create index support_visits_grant_idx on public.support_visits (grant_id);
create index support_visits_staff_idx on public.support_visits (staff_user_id);

create policy support_visits_select on public.support_visits
  for select to authenticated using ((select public.my_role()) = 'super_admin');

select internal.tenant_table('public.support_visits');

-- No audit trigger: the visits table is itself the log, and platform staff
-- (who write it) have no centre for the audit row.

create table public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null references public.profiles (id) on delete restrict,
  subject text not null check (length(btrim(subject)) between 3 and 120),
  category text not null default 'question'
    check (category in ('question', 'problem', 'billing', 'feature')),
  status text not null default 'open' check (status in ('open', 'answered', 'closed')),
  priority text not null default 'normal' check (priority in ('low', 'normal', 'high')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index support_tickets_created_by_idx on public.support_tickets (created_by);

create table public.support_ticket_messages (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.support_tickets (id) on delete cascade,
  author_id uuid references auth.users (id) on delete set null,
  author_name text not null check (length(btrim(author_name)) between 1 and 120),
  from_platform boolean not null default false,
  is_private_note boolean not null default false,
  body text not null check (length(btrim(body)) between 1 and 4000),
  created_at timestamptz not null default now(),
  check (not is_private_note or from_platform)
);

create index support_ticket_messages_ticket_idx on public.support_ticket_messages (ticket_id, created_at);
create index support_ticket_messages_author_idx on public.support_ticket_messages (author_id);

-- A centre's Centre heads and office staff see their centre's tickets;
-- private notes of the platform team never.
create policy support_tickets_select on public.support_tickets
  for select to authenticated
  using ((select public.my_role()) in ('super_admin', 'admin'));
create policy support_ticket_messages_select on public.support_ticket_messages
  for select to authenticated
  using ((select public.my_role()) in ('super_admin', 'admin') and not is_private_note);

select internal.tenant_table('public.support_tickets');
select internal.tenant_table('public.support_ticket_messages');

create trigger support_tickets_set_updated_at
  before update on public.support_tickets
  for each row execute function public.set_updated_at();

revoke all on table public.support_grants, public.support_visits, public.support_tickets,
  public.support_ticket_messages from anon, authenticated;
grant select on table public.support_grants, public.support_visits, public.support_tickets,
  public.support_ticket_messages to authenticated;
grant select on table public.support_grants, public.support_visits, public.support_tickets,
  public.support_ticket_messages to service_role;

-- ---------------------------------------------------------------------
-- Centre head side
-- ---------------------------------------------------------------------

create or replace function public.grant_support_access(p_hours integer, p_note text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if public.my_role() is distinct from 'super_admin' then
    raise exception 'Only the Centre head lets support in' using errcode = 'insufficient_privilege';
  end if;
  if p_hours is null or p_hours < 1 or p_hours > 24 then
    raise exception 'Choose 1 to 24 hours' using errcode = 'check_violation', hint = 'support_hours';
  end if;
  update public.support_grants
  set revoked_at = now(), revoked_by = public.current_user_id()
  where revoked_at is null and ends_at > now();
  insert into public.support_grants (granted_by, ends_at, note)
  values (public.current_user_id(), now() + make_interval(hours => p_hours),
          nullif(btrim(coalesce(p_note, '')), ''))
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.end_support_access()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.my_role() is distinct from 'super_admin' then
    raise exception 'Only the Centre head ends support access' using errcode = 'insufficient_privilege';
  end if;
  update public.support_visits v
  set ended_at = now()
  where v.ended_at is null and v.ends_at > now();
  update public.support_grants
  set revoked_at = now(), revoked_by = public.current_user_id()
  where revoked_at is null and ends_at > now();
end;
$$;

-- The Centre head's screen: the grant now in force (or null) and the last
-- 50 visits.
create or replace function public.support_access()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select case when public.my_role() is distinct from 'super_admin' then null else jsonb_build_object(
    'grant', (
      select jsonb_build_object('id', g.id, 'starts_at', g.starts_at, 'ends_at', g.ends_at, 'note', g.note,
                                'granted_by', p.full_name)
      from public.support_grants g join public.profiles p on p.id = g.granted_by
      where g.revoked_at is null and g.ends_at > now()
      order by g.created_at desc limit 1),
    'visits', coalesce((
      select jsonb_agg(x order by x.started_at desc)
      from (
        select v.id, v.staff_name, v.reason, v.started_at,
               least(coalesce(v.ended_at, v.ends_at), v.ends_at) as ended_at,
               (v.ended_at is null and v.ends_at > now()
                and g.revoked_at is null and g.ends_at > now()) as is_open
        from public.support_visits v join public.support_grants g on g.id = v.grant_id
        order by v.started_at desc limit 50
      ) x), '[]'::jsonb)
  ) end;
$$;

-- ---------------------------------------------------------------------
-- Platform side (cross-centre; platform staff with the support or owner role)
-- ---------------------------------------------------------------------

create or replace function public.support_require_platform()
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_role text := public.my_platform_role();
begin
  if v_role is null or v_role not in ('owner', 'support') then
    raise exception 'Only the platform support team' using errcode = 'insufficient_privilege';
  end if;
  return v_role;
end;
$$;

-- Centres whose Centre head has let support in right now.
create or replace function public.support_centres()
returns table (centre_id uuid, code text, name text, grant_ends_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, c.code, c.name, g.ends_at
  from public.support_grants g join public.centres c on c.id = g.centre_id
  where public.support_require_platform() is not null
    and g.revoked_at is null and g.starts_at <= now() and g.ends_at > now()
  order by g.ends_at;
$$;

create or replace function public.support_start_visit(p_centre uuid, p_reason text, p_minutes integer)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_grant public.support_grants;
  v_name text;
  v_id uuid;
  v_ends timestamptz;
begin
  perform public.support_require_platform();
  if p_minutes is null or p_minutes not in (15, 30, 60) then
    raise exception 'Choose 15, 30 or 60 minutes' using errcode = 'check_violation', hint = 'support_minutes';
  end if;
  if length(btrim(coalesce(p_reason, ''))) < 3 then
    raise exception 'A reason is needed' using errcode = 'check_violation', hint = 'reason_required';
  end if;
  select * into v_grant from public.support_grants g
  where g.centre_id = p_centre and g.revoked_at is null and g.starts_at <= now() and g.ends_at > now()
  order by g.created_at desc limit 1;
  if not found then
    raise exception 'This centre has not let support in' using errcode = 'insufficient_privilege',
      hint = 'support_not_granted';
  end if;
  select s.full_name into v_name from public.platform_staff s where s.user_id = public.current_user_id();
  v_ends := least(now() + make_interval(mins => p_minutes), v_grant.ends_at);
  insert into public.support_visits (centre_id, grant_id, staff_user_id, staff_name, reason, ends_at)
  values (p_centre, v_grant.id, public.current_user_id(), v_name, btrim(p_reason), v_ends)
  returning id into v_id;

  insert into public.notifications (centre_id, user_id, kind, title, body, data)
  select p_centre, p.id, 'support_visit', 'Support signed in',
         left(v_name || ' from the support team opened your centre. Reason: ' || btrim(p_reason), 1000),
         jsonb_build_object('screen', '/staff/super/support')
  from public.profiles p
  where p.centre_id = p_centre and p.role = 'super_admin' and p.is_active and p.deleted_at is null;
  return v_id;
end;
$$;

create or replace function public.support_end_visit(p_visit uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.support_require_platform();
  update public.support_visits set ended_at = now()
  where id = p_visit and staff_user_id = public.current_user_id() and ended_at is null;
  if not found then
    raise exception 'Session not found' using errcode = 'no_data_found';
  end if;
end;
$$;

-- What support sees during an open session of their own.
create or replace function public.support_centre_overview(p_visit uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_visit public.support_visits;
  v_centre public.centres;
  v_today date := public.today_ist();
begin
  perform public.support_require_platform();
  select v.* into v_visit from public.support_visits v
  join public.support_grants g on g.id = v.grant_id
  where v.id = p_visit and v.staff_user_id = public.current_user_id()
    and v.ended_at is null and v.ends_at > now()
    and g.revoked_at is null and g.ends_at > now();
  if not found then
    raise exception 'This support session has ended' using errcode = 'insufficient_privilege',
      hint = 'support_session_ended';
  end if;
  select * into v_centre from public.centres c where c.id = v_visit.centre_id;
  return jsonb_build_object(
    'centre', jsonb_build_object('id', v_centre.id, 'code', v_centre.code, 'name', v_centre.name,
                                 'status', v_centre.status, 'plan', v_centre.plan),
    'session_ends_at', v_visit.ends_at,
    'students', (select count(*) from public.profiles p
                 where p.centre_id = v_centre.id and p.role = 'student' and p.is_active and p.deleted_at is null),
    'teachers', (select count(*) from public.profiles p
                 where p.centre_id = v_centre.id and p.role = 'teacher' and p.is_active and p.deleted_at is null),
    'office_staff', (select count(*) from public.profiles p
                     where p.centre_id = v_centre.id and p.role = 'admin' and p.is_active and p.deleted_at is null),
    'branches', (select count(*) from public.branches b where b.centre_id = v_centre.id),
    'lectures_today', (select count(*) from public.lectures l
                       where l.centre_id = v_centre.id and l.status = 'scheduled'
                         and (l.starts_at at time zone 'Asia/Kolkata')::date = v_today),
    'present_today_pct', (select round(100.0 * count(*) filter (where a.status in ('present', 'late'))
                                       / nullif(count(*) filter (where a.status <> 'on_leave'), 0))
                          from public.attendance a join public.lectures l on l.id = a.lecture_id
                          where a.centre_id = v_centre.id
                            and (l.starts_at at time zone 'Asia/Kolkata')::date = v_today),
    'fees_this_month_paise', (select coalesce(sum(pm.amount_paise), 0) from public.payments pm
                              where pm.centre_id = v_centre.id
                                and pm.paid_on >= date_trunc('month', v_today)::date),
    'open_problems', (select count(*) from public.problem_reports pr
                      where pr.centre_id = v_centre.id and pr.resolved_at is null),
    'staff', coalesce((select jsonb_agg(jsonb_build_object('name', p.full_name, 'username', p.username,
                                                         'role', p.role, 'active', p.is_active)
                                        order by p.role, p.full_name)
                       from public.profiles p
                       where p.centre_id = v_centre.id and p.role in ('super_admin', 'admin', 'teacher')
                         and p.deleted_at is null), '[]'::jsonb)
  );
end;
$$;

-- ---------------------------------------------------------------------
-- Contact support (centre side) and replies (platform side)
-- ---------------------------------------------------------------------

create or replace function public.open_support_ticket(p_subject text, p_body text, p_category text default 'question')
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_name text;
begin
  if public.my_role() not in ('super_admin', 'admin') then
    raise exception 'Only the Centre head and office staff contact support' using errcode = 'insufficient_privilege';
  end if;
  if length(btrim(coalesce(p_body, ''))) < 1 then
    raise exception 'Write your message' using errcode = 'check_violation', hint = 'body_required';
  end if;
  select full_name into v_name from public.profiles where id = public.current_user_id();
  insert into public.support_tickets (created_by, subject, category)
  values (public.current_user_id(), btrim(coalesce(p_subject, '')), coalesce(p_category, 'question'))
  returning id into v_id;
  insert into public.support_ticket_messages (ticket_id, author_id, author_name, body)
  values (v_id, public.current_user_id(), v_name, btrim(p_body));
  return v_id;
end;
$$;

create or replace function public.reply_support_ticket(p_ticket uuid, p_body text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
begin
  if public.my_role() not in ('super_admin', 'admin') then
    raise exception 'Not allowed' using errcode = 'insufficient_privilege';
  end if;
  if not exists (select 1 from public.support_tickets t where t.id = p_ticket and t.status <> 'closed') then
    raise exception 'Ticket not found' using errcode = 'no_data_found';
  end if;
  select full_name into v_name from public.profiles where id = public.current_user_id();
  insert into public.support_ticket_messages (ticket_id, author_id, author_name, body)
  values (p_ticket, public.current_user_id(), v_name, btrim(coalesce(p_body, '')));
  update public.support_tickets set status = 'open' where id = p_ticket;
end;
$$;

create or replace function public.close_support_ticket(p_ticket uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.my_role() not in ('super_admin', 'admin') then
    raise exception 'Not allowed' using errcode = 'insufficient_privilege';
  end if;
  update public.support_tickets set status = 'closed' where id = p_ticket;
  if not found then
    raise exception 'Ticket not found' using errcode = 'no_data_found';
  end if;
end;
$$;

-- Platform reply (or private note); tells the ticket's author.
create or replace function public.support_reply_ticket(p_ticket uuid, p_body text, p_private boolean default false)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ticket public.support_tickets;
  v_name text;
begin
  perform public.support_require_platform();
  select * into v_ticket from public.support_tickets t where t.id = p_ticket;
  if not found then
    raise exception 'Ticket not found' using errcode = 'no_data_found';
  end if;
  select s.full_name into v_name from public.platform_staff s where s.user_id = public.current_user_id();
  insert into public.support_ticket_messages
    (centre_id, ticket_id, author_id, author_name, from_platform, is_private_note, body)
  values (v_ticket.centre_id, p_ticket, public.current_user_id(), v_name, true,
          coalesce(p_private, false), btrim(coalesce(p_body, '')));
  if not coalesce(p_private, false) then
    update public.support_tickets set status = 'answered' where id = p_ticket;
    insert into public.notifications (centre_id, user_id, kind, title, body, data)
    values (v_ticket.centre_id, v_ticket.created_by, 'support_reply', 'Support replied',
            left(v_ticket.subject, 1000), jsonb_build_object('screen', '/staff/support'));
  end if;
end;
$$;

-- Platform list of tickets across centres (newest activity first).
create or replace function public.support_ticket_list(p_status text default null)
returns table (id uuid, centre_id uuid, centre_name text, subject text, category text, status text,
               priority text, created_by_name text, created_at timestamptz, updated_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select t.id, t.centre_id, c.name, t.subject, t.category, t.status, t.priority, p.full_name,
         t.created_at, t.updated_at
  from public.support_tickets t
  join public.centres c on c.id = t.centre_id
  join public.profiles p on p.id = t.created_by
  where public.support_require_platform() is not null
    and (p_status is null or t.status = p_status)
  order by t.updated_at desc
  limit 500;
$$;

revoke execute on function
  public.grant_support_access(integer, text), public.end_support_access(), public.support_access(),
  public.support_require_platform(), public.support_centres(), public.support_start_visit(uuid, text, integer),
  public.support_end_visit(uuid), public.support_centre_overview(uuid),
  public.open_support_ticket(text, text, text), public.reply_support_ticket(uuid, text),
  public.close_support_ticket(uuid), public.support_reply_ticket(uuid, text, boolean),
  public.support_ticket_list(text)
  from public, anon;
grant execute on function
  public.grant_support_access(integer, text), public.end_support_access(), public.support_access(),
  public.support_centres(), public.support_start_visit(uuid, text, integer),
  public.support_end_visit(uuid), public.support_centre_overview(uuid),
  public.open_support_ticket(text, text, text), public.reply_support_ticket(uuid, text),
  public.close_support_ticket(uuid), public.support_reply_ticket(uuid, text, boolean),
  public.support_ticket_list(text)
  to authenticated;

-- Platform functions read across centres: keep them owned by postgres.
insert into internal.cross_centre_functions (fn) values
  ('public.support_require_platform()'::regprocedure),
  ('public.support_centres()'::regprocedure),
  ('public.support_start_visit(uuid, text, integer)'::regprocedure),
  ('public.support_end_visit(uuid)'::regprocedure),
  ('public.support_centre_overview(uuid)'::regprocedure),
  ('public.support_reply_ticket(uuid, text, boolean)'::regprocedure),
  ('public.support_ticket_list(text)'::regprocedure)
on conflict do nothing;

select public.adopt_definer_functions();
