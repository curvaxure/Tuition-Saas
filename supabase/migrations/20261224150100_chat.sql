-- M4 chat (context/specs/M4-chat.md): one-to-one and group chats inside a
-- centre, with text, photos, documents and links, read ticks, unread
-- counts, push and realtime. Everything the app does goes through the
-- chat_* functions below; the tables are read only through them.
--
--   1. Tables (conversations, members, messages, reports, push outbox)
--   2. Who may message whom (roles doc guardrails and centre policies)
--   3. Realtime (Broadcast to a private topic per person)
--   4. Reading: list, conversation, messages, members, people, requests
--   5. Writing: open, send, read, flags, clear, delete, block, leave,
--      report, groups (create, decide, add, remove, rename)
--   6. Files (area chat)
--   7. Push (outbox, claim, finish, wake the dispatcher)

-- ---------------------------------------------------------------------
-- 1. Tables
-- ---------------------------------------------------------------------

create table public.chat_conversations (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('direct', 'group')),
  -- Groups only.
  name text check (name is null or length(btrim(name)) between 1 and 60),
  -- Groups: the branch whose staff approve it. Direct chats: none.
  branch_id uuid references public.branches (id) on delete set null,
  status text not null default 'active' check (status in ('pending', 'active', 'rejected')),
  -- Direct chats: both people's ids, smaller first, so a pair has one chat.
  direct_key text,
  created_by uuid not null references public.profiles (id) on delete restrict,
  decided_by uuid references public.profiles (id) on delete set null,
  decided_at timestamptz,
  last_message_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chat_conversations_direct_key check ((kind = 'direct') = (direct_key is not null)),
  constraint chat_conversations_group_name check ((kind = 'group') = (name is not null)),
  constraint chat_conversations_direct_active check (kind = 'group' or status = 'active')
);

comment on table public.chat_conversations is
  'M4 chat: a one-to-one chat (one per pair) or a group. Read and written only through chat_* functions.';

create table public.chat_members (
  conversation_id uuid not null references public.chat_conversations (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  is_admin boolean not null default false,
  joined_at timestamptz not null default clock_timestamp(),
  -- Set when the person left or was removed; history up to then stays readable.
  left_at timestamptz,
  last_read_at timestamptz not null default clock_timestamp(),
  -- Messages before this are hidden for this person (Clear chat, Delete chat).
  cleared_at timestamptz,
  -- Delete chat: off this person's list until a newer message arrives.
  hidden_at timestamptz,
  is_pinned boolean not null default false,
  is_favourite boolean not null default false,
  is_muted boolean not null default false,
  -- Direct chats: this person blocked the other one.
  has_blocked boolean not null default false,
  primary key (conversation_id, user_id)
);

comment on table public.chat_members is
  'M4 chat: who is in each chat, with their own read point and settings (pin, favourite, mute, clear, block).';

create index chat_members_user_idx on public.chat_members (user_id);

create table public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.chat_conversations (id) on delete cascade,
  sender_id uuid references public.profiles (id) on delete set null,
  kind text not null check (kind in ('text', 'image', 'file', 'link', 'system')),
  -- Text, photo caption, link title, or the new name for a rename line.
  body text check (body is null or length(body) between 1 and 4000),
  file_id uuid unique references public.files (id) on delete set null,
  link_url text check (link_url is null or (length(link_url) <= 2000 and link_url ~* '^https?://[^[:space:]]+$')),
  -- System lines only.
  event text check (event is null or event in ('created', 'approved', 'added', 'removed', 'left', 'renamed')),
  target_id uuid references public.profiles (id) on delete set null,
  -- Sent by the app so a retried send does not post twice.
  client_id uuid,
  created_at timestamptz not null default clock_timestamp(),
  constraint chat_messages_shape check (
    case kind
      when 'text' then body is not null and file_id is null and link_url is null and event is null
      when 'image' then file_id is not null and link_url is null and event is null
      when 'file' then file_id is not null and link_url is null and event is null
      when 'link' then link_url is not null and file_id is null and event is null
      else event is not null and file_id is null and link_url is null
    end
  ),
  unique (sender_id, client_id)
);

comment on table public.chat_messages is
  'M4 chat: messages. Never updated; a file appears in one message only.';

create index chat_messages_conversation_idx on public.chat_messages (conversation_id, created_at desc);
create index chat_messages_sender_idx on public.chat_messages (sender_id, created_at desc);

create table public.chat_reports (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.chat_conversations (id) on delete cascade,
  reported_by uuid not null references public.profiles (id) on delete cascade,
  -- Direct chats: the other person. Groups: none (the group is reported).
  reported_user uuid references public.profiles (id) on delete set null,
  -- Copy of the last 5 messages the reporter could see.
  messages jsonb not null,
  -- The reporter's branches then: office staff of these review it.
  branch_ids uuid[] not null default '{}',
  status text not null default 'open' check (status in ('open', 'closed')),
  closed_by uuid references public.profiles (id) on delete set null,
  closed_at timestamptz,
  created_at timestamptz not null default now(),
  constraint chat_reports_closed check ((status = 'closed') = (closed_at is not null))
);

comment on table public.chat_reports is
  'M4 chat: reports (guardrail: any message can be reported). Seen by the Centre head and office staff.';

create index chat_reports_conversation_idx on public.chat_reports (conversation_id);
create index chat_reports_reported_by_idx on public.chat_reports (reported_by, created_at desc);

create table public.chat_push_outbox (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.chat_messages (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'sending', 'sent', 'failed')),
  attempts integer not null default 0 check (attempts between 0 and 5),
  next_attempt_at timestamptz not null default now(),
  locked_at timestamptz,
  last_error text check (last_error is null or length(last_error) <= 500),
  sent_at timestamptz,
  created_at timestamptz not null default now()
);

comment on table public.chat_push_outbox is
  'M4 chat: pushes waiting for dispatch-notifications. Chats never use the inbox or email. Service role only.';

create index chat_push_outbox_due_idx on public.chat_push_outbox (next_attempt_at)
  where status in ('pending', 'sending');
create index chat_push_outbox_message_idx on public.chat_push_outbox (message_id);
create index chat_push_outbox_user_idx on public.chat_push_outbox (user_id);

-- Tenancy: centre_id, its index and fill trigger, the restrictive policy.
select internal.tenant_table('public.chat_conversations');
select internal.tenant_table('public.chat_members');
select internal.tenant_table('public.chat_messages');
select internal.tenant_table('public.chat_reports');
select internal.tenant_table('public.chat_push_outbox');

create unique index chat_conversations_direct_key_idx
  on public.chat_conversations (centre_id, direct_key) where direct_key is not null;
create index chat_conversations_branch_idx on public.chat_conversations (branch_id);
create index chat_conversations_created_by_idx on public.chat_conversations (created_by);
create index chat_conversations_pending_idx on public.chat_conversations (centre_id) where status = 'pending';

create trigger chat_conversations_set_updated_at before update on public.chat_conversations
  for each row execute function public.set_updated_at();
create trigger chat_conversations_audit after insert or update or delete on public.chat_conversations
  for each row execute function public.audit_row();
create trigger chat_reports_audit after insert or update or delete on public.chat_reports
  for each row execute function public.audit_row('id', 'none');

-- Who reviews a chat report: the Centre head, and office staff of one of
-- the reporter's branches.
create or replace function public.chat_can_review(p_branches uuid[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    public.my_role() = 'super_admin'
    or (public.my_role() = 'admin' and p_branches && public.my_branches()),
    false);
$$;

-- Members read their chats; writes only through the functions.
create policy chat_conversations_select on public.chat_conversations
  for select to authenticated using (
    exists (select 1 from public.chat_members m
            where m.conversation_id = chat_conversations.id and m.user_id = public.current_user_id()));
create policy chat_members_select on public.chat_members
  for select to authenticated using (user_id = public.current_user_id());
create policy chat_messages_select on public.chat_messages
  for select to authenticated using (
    exists (select 1 from public.chat_members m
            where m.conversation_id = chat_messages.conversation_id
              and m.user_id = public.current_user_id()
              and chat_messages.created_at >= greatest(m.joined_at, m.cleared_at)
              and (m.left_at is null or chat_messages.created_at <= m.left_at)));
create policy chat_reports_select on public.chat_reports
  for select to authenticated using (
    reported_by = public.current_user_id() or public.chat_can_review(branch_ids));

revoke all on table public.chat_conversations, public.chat_members, public.chat_messages,
  public.chat_reports, public.chat_push_outbox from anon, authenticated;
grant select on table public.chat_conversations, public.chat_members, public.chat_messages,
  public.chat_reports to authenticated;
grant select, insert, update, delete on table public.chat_conversations, public.chat_members,
  public.chat_messages, public.chat_reports, public.chat_push_outbox to service_role;

-- ---------------------------------------------------------------------
-- 2. Who may message whom
-- ---------------------------------------------------------------------

-- A centre policy as text, from public.centre_policy (M5, centre policies
-- screen) when it exists, else the roles doc default, so this branch
-- works on its own. Keys: teacher_chat_groups (off/approval/allowed),
-- student_chat_groups, students_message_students,
-- parents_message_parents, parents_message_teachers (off/on).
create or replace function public.chat_policy(p_key text)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v text;
begin
  if to_regprocedure('public.centre_policy(text)') is not null then
    execute 'select public.centre_policy($1)' into v using p_key;
  end if;
  return coalesce(v,
    case p_key
      when 'teacher_chat_groups' then 'approval'
      when 'parents_message_teachers' then 'on'
      else 'off'
    end);
end;
$$;

-- Children of a parent login. The parent role arrives with M3, which
-- replaces this function; until then nobody has children here.
create or replace function public.chat_parent_children(p_parent uuid)
returns uuid[]
language sql
stable
security definer
set search_path = ''
as $$
  select '{}'::uuid[] where p_parent is not null;
$$;

-- The branches a person belongs to.
create or replace function public.chat_person_branches(p_user uuid)
returns uuid[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select case p.role
      when 'super_admin' then
        (select array_agg(b.id) from public.branches b where b.centre_id = p.centre_id)
      when 'student' then
        (select array_agg(s.branch_id) from public.students s where s.id = p.id)
      when 'parent' then
        (select array_agg(distinct s.branch_id) from public.students s
         where s.id = any (public.chat_parent_children(p.id)))
      else
        (select array_agg(sb.branch_id) from public.staff_branches sb where sb.user_id = p.id)
    end
    from public.profiles p where p.id = p_user
  ), '{}'::uuid[]);
$$;

-- The teacher teaches the student in one of their current batches.
create or replace function public.chat_teaches(p_teacher uuid, p_student uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.teacher_assignments a
    join public.enrolments e on e.batch_id = a.batch_id
    where a.teacher_id = p_teacher
      and e.student_id = p_student
      and e.status = 'active'
      and coalesce(a.ends_on, 'infinity'::date) >= public.today_ist()
  );
$$;

-- May p_from start a chat with p_to (or add them to a group)? Same centre,
-- both active; the rules are in the spec.
create or replace function public.chat_can_message(p_from uuid, p_to uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  a record;
  b record;
begin
  if p_from is null or p_to is null or p_from = p_to then
    return false;
  end if;
  select p.role, p.centre_id into a from public.profiles p
   where p.id = p_from and p.is_active and p.deleted_at is null and p.anonymised_at is null;
  select p.role, p.centre_id into b from public.profiles p
   where p.id = p_to and p.is_active and p.deleted_at is null and p.anonymised_at is null;
  if a.role is null or b.role is null or a.centre_id <> b.centre_id then
    return false;
  end if;

  case a.role
    when 'super_admin' then
      return true;
    when 'admin' then
      if b.role in ('super_admin', 'admin', 'teacher') then
        return true;
      elsif b.role in ('student', 'parent') then
        return public.chat_person_branches(p_to) && public.chat_person_branches(p_from);
      end if;
    when 'teacher' then
      if b.role in ('super_admin', 'admin', 'teacher') then
        return true;
      elsif b.role = 'student' then
        return public.chat_teaches(p_from, p_to);
      elsif b.role = 'parent' then
        return public.chat_policy('parents_message_teachers') = 'on'
          and exists (select 1 from unnest(public.chat_parent_children(p_to)) c(id)
                      where public.chat_teaches(p_from, c.id));
      end if;
    when 'student' then
      if b.role = 'admin' then
        return public.chat_person_branches(p_from) && public.chat_person_branches(p_to);
      elsif b.role = 'teacher' then
        return public.chat_teaches(p_to, p_from);
      elsif b.role = 'student' then
        return public.chat_policy('students_message_students') = 'on'
          and public.chat_person_branches(p_from) && public.chat_person_branches(p_to);
      end if;
    when 'parent' then
      if b.role = 'super_admin' then
        return true;
      elsif b.role = 'admin' then
        return public.chat_person_branches(p_from) && public.chat_person_branches(p_to);
      elsif b.role = 'teacher' then
        return public.chat_policy('parents_message_teachers') = 'on'
          and exists (select 1 from unnest(public.chat_parent_children(p_from)) c(id)
                      where public.chat_teaches(p_to, c.id));
      elsif b.role = 'student' then
        return p_to = any (public.chat_parent_children(p_from));
      elsif b.role = 'parent' then
        return public.chat_policy('parents_message_parents') = 'on'
          and public.chat_person_branches(p_from) && public.chat_person_branches(p_to);
      end if;
    else
      return false;
  end case;
  return false;
end;
$$;

-- A direct chat stays usable while either side may message the other.
create or replace function public.chat_pair_ok(p_a uuid, p_b uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.chat_can_message(p_a, p_b) or public.chat_can_message(p_b, p_a);
$$;

-- What the app shows under a person's name: batches for a student,
-- branches for staff (null for the Centre head: "All branches").
create or replace function public.chat_person_detail(p_user uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case p.role
    when 'super_admin' then null
    when 'student' then (
      select string_agg(distinct x.label, ', ')
      from (
        select bt.name || ' · ' || br.name as label
        from public.enrolments e
        join public.batches bt on bt.id = e.batch_id
        join public.branches br on br.id = bt.branch_id
        where e.student_id = p.id and e.status = 'active'
      ) x)
    else (
      select string_agg(br.name, ', ' order by br.name)
      from public.staff_branches sb join public.branches br on br.id = sb.branch_id
      where sb.user_id = p.id)
  end
  from public.profiles p where p.id = p_user;
$$;

-- Approvers of teacher groups: the Centre head, and office staff of the
-- group's branch with the Announcements permission.
create or replace function public.chat_can_decide(p_branch uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    public.my_role() = 'super_admin'
    or (public.my_role() = 'admin' and public.has_perm('announcements')
        and p_branch = any (public.my_branches())),
    false);
$$;

create or replace function public.chat_approvers(p_branch uuid)
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.id from public.profiles p
  where p.is_active and p.deleted_at is null
    and (p.role = 'super_admin'
         or (p.role = 'admin'
             and exists (select 1 from public.admin_permissions ap
                         where ap.user_id = p.id and ap.permission = 'announcements')
             and exists (select 1 from public.staff_branches sb
                         where sb.user_id = p.id and sb.branch_id = p_branch)));
$$;

-- The caller's membership row, checked. Raises when not a member.
create or replace function public.chat_my_membership(p_conversation uuid)
returns public.chat_members
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  m public.chat_members;
begin
  if public.my_role() is null then
    raise exception 'not allowed' using errcode = '42501', hint = 'chat_not_allowed';
  end if;
  select * into m from public.chat_members x
   where x.conversation_id = p_conversation and x.user_id = public.current_user_id();
  if m.user_id is null then
    raise exception 'not a member of this chat' using errcode = '42501', hint = 'chat_not_member';
  end if;
  return m;
end;
$$;

-- ---------------------------------------------------------------------
-- 3. Realtime: Broadcast to chat:<user id>, readable only by that person.
-- Payload is ids only; the app refetches. Never blocks the change.
-- ---------------------------------------------------------------------

create or replace function public.chat_broadcast(p_users uuid[], p_event text, p_conversation uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  u uuid;
begin
  foreach u in array coalesce(p_users, '{}'::uuid[]) loop
    perform realtime.send(jsonb_build_object('conversationId', p_conversation),
                          p_event, 'chat:' || u::text, true);
  end loop;
exception when others then
  -- Realtime is a nicety: push and refetch still deliver.
  return;
end;
$$;

revoke execute on function public.chat_broadcast(uuid[], text, uuid) from public, anon, authenticated;
grant execute on function public.chat_broadcast(uuid[], text, uuid) to app_definer;
insert into internal.cross_centre_functions (fn)
  values ('public.chat_broadcast(uuid[],text,uuid)'::regprocedure);

create or replace function public.chat_member_ids(p_conversation uuid)
returns uuid[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(array_agg(m.user_id), '{}'::uuid[]) from public.chat_members m
  where m.conversation_id = p_conversation and m.left_at is null;
$$;

drop policy if exists chat_topic_read on realtime.messages;
create policy chat_topic_read on realtime.messages
  for select to authenticated
  using (realtime.topic() = 'chat:' || (select auth.uid())::text
         and realtime.messages.extension = 'broadcast');

-- ---------------------------------------------------------------------
-- 4. Reading
-- ---------------------------------------------------------------------

-- The caller's chats for the list: active chats they are in (left groups
-- too), not deleted, direct chats only once they have a message.
create or replace function public.chat_list()
returns table (
  id uuid,
  kind text,
  title text,
  other_id uuid,
  other_role text,
  other_avatar_file_id uuid,
  member_count integer,
  last_kind text,
  last_body text,
  last_event text,
  last_sender_id uuid,
  last_sender_name text,
  last_target_name text,
  last_file_name text,
  last_at timestamptz,
  unread integer,
  is_pinned boolean,
  is_favourite boolean,
  is_muted boolean,
  has_left boolean,
  has_blocked boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, c.kind,
         case when c.kind = 'group' then c.name else op.full_name end,
         o.user_id, op.role, op.avatar_file_id,
         (select count(*) from public.chat_members x
          where x.conversation_id = c.id and x.left_at is null)::int,
         lm.kind, lm.body, lm.event, lm.sender_id, sp.full_name, tp.full_name, f.original_name,
         coalesce(lm.created_at, c.created_at),
         (select count(*) from public.chat_messages u
          where u.conversation_id = c.id
            and u.kind <> 'system'
            and u.sender_id is distinct from m.user_id
            and u.created_at > greatest(m.last_read_at, m.cleared_at, m.joined_at)
            and (m.left_at is null or u.created_at <= m.left_at))::int,
         m.is_pinned, m.is_favourite, m.is_muted, m.left_at is not null, m.has_blocked
  from public.chat_members m
  join public.chat_conversations c on c.id = m.conversation_id
  left join lateral (
    select x.user_id from public.chat_members x
    where x.conversation_id = c.id and x.user_id <> m.user_id limit 1
  ) o on c.kind = 'direct'
  left join public.profiles op on op.id = o.user_id
  left join lateral (
    select * from public.chat_messages z
    where z.conversation_id = c.id
      and z.created_at >= greatest(m.joined_at, m.cleared_at)
      and (m.left_at is null or z.created_at <= m.left_at)
    order by z.created_at desc
    limit 1
  ) lm on true
  left join public.profiles sp on sp.id = lm.sender_id
  left join public.profiles tp on tp.id = lm.target_id
  left join public.files f on f.id = lm.file_id
  where m.user_id = public.current_user_id()
    and public.my_role() is not null
    and c.status = 'active'
    and (lm.id is not null or c.kind = 'group')
    and (m.hidden_at is null or lm.created_at > m.hidden_at)
  order by m.is_pinned desc, coalesce(lm.created_at, c.created_at) desc;
$$;

-- Chats with something unread, for the tab badge.
create or replace function public.chat_unread_total()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::int from public.chat_list() l where l.unread > 0 and not l.is_muted;
$$;

-- One chat's header, settings and what the caller may do there.
create or replace function public.chat_conversation(p_conversation uuid)
returns table (
  id uuid,
  kind text,
  status text,
  title text,
  other_id uuid,
  other_role text,
  other_detail text,
  other_avatar_file_id uuid,
  member_names text[],
  member_count integer,
  created_by uuid,
  created_by_name text,
  created_at timestamptz,
  is_admin boolean,
  is_pinned boolean,
  is_favourite boolean,
  is_muted boolean,
  has_left boolean,
  has_blocked boolean,
  blocked_me boolean,
  can_send boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  me uuid := public.current_user_id();
  m public.chat_members := public.chat_my_membership(p_conversation);
  c public.chat_conversations;
  other uuid;
  other_m public.chat_members;
begin
  select * into c from public.chat_conversations x where x.id = p_conversation;
  if c.kind = 'direct' then
    select * into other_m from public.chat_members x
     where x.conversation_id = c.id and x.user_id <> me limit 1;
    other := other_m.user_id;
  end if;
  return query
  select c.id, c.kind, c.status,
         case when c.kind = 'group' then c.name else op.full_name end,
         other, op.role, public.chat_person_detail(other), op.avatar_file_id,
         (select array_agg(case when x.user_id = me then null else split_part(p.full_name, ' ', 1) end
                           order by (x.user_id = me), x.joined_at)
          from public.chat_members x join public.profiles p on p.id = x.user_id
          where x.conversation_id = c.id and x.left_at is null),
         (select count(*) from public.chat_members x
          where x.conversation_id = c.id and x.left_at is null)::int,
         c.created_by, cp.full_name, c.created_at,
         m.is_admin, m.is_pinned, m.is_favourite, m.is_muted, m.left_at is not null, m.has_blocked,
         coalesce(other_m.has_blocked, false),
         c.status = 'active' and m.left_at is null
           and (c.kind = 'group'
                or (not m.has_blocked and not coalesce(other_m.has_blocked, false)
                    and public.chat_pair_ok(me, other)))
  from (select 1) one
  left join public.profiles op on op.id = other
  left join public.profiles cp on cp.id = c.created_by;
end;
$$;

-- A page of messages, newest first (the app reverses). p_kinds narrows it
-- for the media screen.
create or replace function public.chat_messages_page(
  p_conversation uuid,
  p_before timestamptz default null,
  p_limit integer default 50,
  p_kinds text[] default null
)
returns table (
  id uuid,
  kind text,
  sender_id uuid,
  sender_name text,
  sender_role text,
  body text,
  file_id uuid,
  file_name text,
  file_mime text,
  file_size integer,
  link_url text,
  event text,
  target_name text,
  created_at timestamptz,
  mine boolean,
  read_by_all boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  me uuid := public.current_user_id();
  m public.chat_members := public.chat_my_membership(p_conversation);
begin
  return query
  select z.id, z.kind, z.sender_id, sp.full_name, sp.role, z.body,
         z.file_id, f.original_name, f.mime_type, f.size_bytes,
         z.link_url, z.event, tp.full_name, z.created_at,
         z.sender_id = me,
         z.sender_id = me and not exists (
           select 1 from public.chat_members x
           where x.conversation_id = z.conversation_id and x.user_id <> me
             and x.left_at is null and x.last_read_at < z.created_at)
  from public.chat_messages z
  left join public.profiles sp on sp.id = z.sender_id
  left join public.profiles tp on tp.id = z.target_id
  left join public.files f on f.id = z.file_id and f.deleted_at is null
  where z.conversation_id = p_conversation
    and z.created_at >= greatest(m.joined_at, m.cleared_at)
    and (m.left_at is null or z.created_at <= m.left_at)
    and (p_before is null or z.created_at < p_before)
    and (p_kinds is null or z.kind = any (p_kinds))
  order by z.created_at desc
  limit greatest(1, least(coalesce(p_limit, 50), 500));
end;
$$;

-- Group members (current), group admins first.
create or replace function public.chat_members_list(p_conversation uuid)
returns table (user_id uuid, full_name text, role text, detail text, avatar_file_id uuid,
               is_admin boolean, is_me boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  me uuid := public.current_user_id();
  m public.chat_members := public.chat_my_membership(p_conversation);
begin
  return query
  select x.user_id, p.full_name, p.role, public.chat_person_detail(x.user_id), p.avatar_file_id,
         x.is_admin, x.user_id = me
  from public.chat_members x join public.profiles p on p.id = x.user_id
  where x.conversation_id = p_conversation and x.left_at is null
  order by (x.user_id = me) desc, x.is_admin desc, p.full_name;
end;
$$;

-- Groups the caller and the other person of a direct chat are both in.
create or replace function public.chat_common_groups(p_conversation uuid)
returns table (id uuid, name text, member_count integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  me uuid := public.current_user_id();
  m public.chat_members := public.chat_my_membership(p_conversation);
  other uuid;
begin
  select x.user_id into other from public.chat_members x
   where x.conversation_id = p_conversation and x.user_id <> me limit 1;
  return query
  select c.id, c.name,
         (select count(*) from public.chat_members y where y.conversation_id = c.id and y.left_at is null)::int
  from public.chat_conversations c
  join public.chat_members a on a.conversation_id = c.id and a.user_id = me and a.left_at is null
       and a.hidden_at is null
  join public.chat_members b on b.conversation_id = c.id and b.user_id = other and b.left_at is null
  where c.kind = 'group' and c.status = 'active'
  order by c.name;
end;
$$;

-- People for "New chat" and "New group": everyone the caller may message,
-- plus (for students) the Centre head as a locked row, as in the canvas.
create or replace function public.chat_people(p_search text default null)
returns table (user_id uuid, full_name text, role text, detail text, avatar_file_id uuid, allowed boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  me uuid := public.current_user_id();
  my_role text := public.my_role();
  q text := nullif(btrim(coalesce(p_search, '')), '');
begin
  if my_role is null then
    raise exception 'not allowed' using errcode = '42501', hint = 'chat_not_allowed';
  end if;
  return query
  select p.id, p.full_name, p.role, public.chat_person_detail(p.id), p.avatar_file_id,
         public.chat_can_message(me, p.id)
  from public.profiles p
  where p.id <> me
    and p.is_active and p.deleted_at is null and p.anonymised_at is null
    and p.role in ('super_admin', 'admin', 'teacher', 'student', 'parent')
    and (q is null or p.full_name ilike '%' || q || '%')
    and (public.chat_can_message(me, p.id) or (my_role = 'student' and p.role = 'super_admin'))
  order by array_position(array['super_admin', 'admin', 'teacher', 'student', 'parent'], p.role),
           p.full_name
  limit 300;
end;
$$;

-- Group requests. Approvers: pending ones they can decide plus those
-- decided in the last 7 days. Everyone: their own pending or recently
-- rejected requests.
create or replace function public.chat_group_requests()
returns table (
  id uuid,
  name text,
  status text,
  created_by uuid,
  creator_name text,
  created_at timestamptz,
  decided_by_name text,
  decided_at timestamptz,
  member_count integer,
  members jsonb,
  mine boolean,
  can_decide boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, c.name, c.status, c.created_by, cp.full_name, c.created_at, dp.full_name, c.decided_at,
         (select count(*) from public.chat_members x where x.conversation_id = c.id)::int,
         (select jsonb_agg(jsonb_build_object('name', p.full_name, 'role', p.role)
                           order by (x.user_id = c.created_by) desc, p.full_name)
          from public.chat_members x join public.profiles p on p.id = x.user_id
          where x.conversation_id = c.id),
         c.created_by = public.current_user_id(),
         c.status = 'pending' and public.chat_can_decide(c.branch_id)
  from public.chat_conversations c
  join public.profiles cp on cp.id = c.created_by
  left join public.profiles dp on dp.id = c.decided_by
  where public.my_role() is not null
    and c.kind = 'group'
    and (
      (c.created_by = public.current_user_id()
       and (c.status = 'pending' or (c.status = 'rejected' and c.decided_at > now() - interval '7 days')))
      or (public.chat_can_decide(c.branch_id)
          and (c.status = 'pending' or c.decided_at > now() - interval '7 days'))
    )
  order by (c.status = 'pending') desc, coalesce(c.decided_at, c.created_at) desc;
$$;

-- What the caller may do on the Chat screens: create groups (and whether
-- an admin approves them first), approve teachers' groups.
create or replace function public.chat_my_abilities()
returns table (can_create_group boolean, group_needs_approval boolean, can_approve boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  r text := public.my_role();
  rule text := public.chat_policy('teacher_chat_groups');
begin
  return query select
    case r
      when 'super_admin' then true
      when 'admin' then true
      when 'teacher' then rule <> 'off'
      when 'student' then public.chat_policy('student_chat_groups') <> 'off'
      else false
    end,
    r = 'teacher' and rule = 'approval',
    coalesce(r = 'super_admin' or (r = 'admin' and public.has_perm('announcements')), false);
end;
$$;

-- ---------------------------------------------------------------------
-- 5. Writing
-- ---------------------------------------------------------------------

-- The direct chat with p_other: the existing one, or a new one when the
-- caller may message them. Returns its id.
create or replace function public.chat_open_direct(p_other uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.current_user_id();
  key text;
  found_id uuid;
begin
  if public.my_role() is null or me is null then
    raise exception 'not allowed' using errcode = '42501', hint = 'chat_not_allowed';
  end if;
  if p_other is null or p_other = me then
    raise exception 'pick someone else' using errcode = '22023', hint = 'chat_not_allowed';
  end if;
  key := least(me::text, p_other::text) || ':' || greatest(me::text, p_other::text);
  select c.id into found_id from public.chat_conversations c
   where c.direct_key = key and c.centre_id = public.my_centre();
  if found_id is not null then
    if not public.chat_pair_ok(me, p_other) then
      raise exception 'you cannot message this person' using errcode = '42501', hint = 'chat_not_allowed';
    end if;
    update public.chat_members set hidden_at = null
     where conversation_id = found_id and user_id = me;
    return found_id;
  end if;
  if not public.chat_can_message(me, p_other) then
    raise exception 'you cannot message this person' using errcode = '42501', hint = 'chat_not_allowed';
  end if;
  insert into public.chat_conversations (kind, direct_key, created_by)
  values ('direct', key, me)
  on conflict (centre_id, direct_key) where direct_key is not null do nothing
  returning id into found_id;
  if found_id is null then
    select c.id into found_id from public.chat_conversations c
     where c.direct_key = key and c.centre_id = public.my_centre();
    return found_id;
  end if;
  insert into public.chat_members (conversation_id, user_id) values (found_id, me), (found_id, p_other);
  return found_id;
end;
$$;

-- Queue pushes for a new message: members other than the sender who have
-- not left or muted it, did not block, and have a device.
create or replace function public.chat_queue_push(p_message uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.chat_push_outbox (message_id, user_id)
  select z.id, x.user_id
  from public.chat_messages z
  join public.chat_members x on x.conversation_id = z.conversation_id
  where z.id = p_message
    and x.user_id is distinct from z.sender_id
    and x.left_at is null
    and not x.is_muted
    and not x.has_blocked
    and exists (select 1 from public.push_tokens t where t.user_id = x.user_id);
$$;

-- Send a message. Returns its id (the same id again for a retried send).
create or replace function public.chat_send(
  p_conversation uuid,
  p_kind text,
  p_body text default null,
  p_file uuid default null,
  p_link_url text default null,
  p_client_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.current_user_id();
  m public.chat_members := public.chat_my_membership(p_conversation);
  c public.chat_conversations;
  other public.chat_members;
  body text := nullif(btrim(coalesce(p_body, '')), '');
  new_id uuid;
  v_at timestamptz;
begin
  if p_client_id is not null then
    select z.id into new_id from public.chat_messages z
     where z.sender_id = me and z.client_id = p_client_id;
    if new_id is not null then
      return new_id;
    end if;
  end if;

  select * into c from public.chat_conversations x where x.id = p_conversation;
  if c.status <> 'active' then
    raise exception 'this group is not open yet' using errcode = '42501', hint = 'chat_pending';
  end if;
  if m.left_at is not null then
    raise exception 'you are no longer in this group' using errcode = '42501', hint = 'chat_left';
  end if;
  if c.kind = 'direct' then
    select * into other from public.chat_members x
     where x.conversation_id = c.id and x.user_id <> me limit 1;
    if m.has_blocked or other.has_blocked then
      raise exception 'messages are blocked in this chat' using errcode = '42501', hint = 'chat_blocked';
    end if;
    if not public.chat_pair_ok(me, other.user_id) then
      raise exception 'you cannot message this person' using errcode = '42501', hint = 'chat_not_allowed';
    end if;
  end if;

  if p_kind not in ('text', 'image', 'file', 'link') then
    raise exception 'unknown message kind' using errcode = '22023', hint = 'chat_body';
  end if;
  if p_kind = 'text' and body is null then
    raise exception 'write a message' using errcode = '23514', hint = 'chat_body';
  end if;
  if body is not null and length(body) > 4000 then
    raise exception 'message too long' using errcode = '23514', hint = 'chat_body';
  end if;
  if p_kind in ('image', 'file') then
    if p_file is null or not exists (
      select 1 from public.files f
      where f.id = p_file and f.created_by = me and f.area = 'chat' and f.status = 'ready'
        and f.deleted_at is null
        and (p_kind = 'file' or f.mime_type in ('image/jpeg', 'image/png', 'image/webp'))
    ) or exists (select 1 from public.chat_messages z where z.file_id = p_file) then
      raise exception 'file not found' using errcode = '23514', hint = 'chat_file';
    end if;
  elsif p_file is not null then
    raise exception 'file not expected' using errcode = '23514', hint = 'chat_file';
  end if;
  if p_kind = 'link' and (p_link_url is null or btrim(p_link_url) !~* '^https?://[^[:space:]]+$'
                          or length(btrim(p_link_url)) > 2000) then
    raise exception 'enter a web address starting with https://' using errcode = '23514', hint = 'chat_link';
  end if;

  if (select count(*) from public.chat_messages z
      where z.sender_id = me and z.created_at > now() - interval '1 minute') >= 60 then
    raise exception 'too many messages, wait a moment' using errcode = 'P0429';
  end if;

  insert into public.chat_messages (conversation_id, sender_id, kind, body, file_id, link_url, client_id)
  values (c.id, me, p_kind, body, case when p_kind in ('image', 'file') then p_file end,
          case when p_kind = 'link' then btrim(p_link_url) end, p_client_id)
  returning id, created_at into new_id, v_at;

  update public.chat_conversations set last_message_at = v_at where id = c.id;
  update public.chat_members set last_read_at = greatest(last_read_at, v_at)
   where conversation_id = c.id and user_id = me;

  perform public.chat_queue_push(new_id);
  perform public.chat_broadcast(public.chat_member_ids(c.id), 'message', c.id);
  return new_id;
end;
$$;

-- Everything up to now is read; tells the other members (for ticks).
create or replace function public.chat_mark_read(p_conversation uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.current_user_id();
  m public.chat_members := public.chat_my_membership(p_conversation);
  had_unread boolean;
begin
  if m.left_at is not null then
    return;
  end if;
  had_unread := exists (
    select 1 from public.chat_messages z
    where z.conversation_id = p_conversation and z.created_at > m.last_read_at
      and z.sender_id is distinct from me);
  if not had_unread then
    return;
  end if;
  update public.chat_members set last_read_at = clock_timestamp()
   where conversation_id = p_conversation and user_id = me;
  perform public.chat_broadcast(
    array(select x from unnest(public.chat_member_ids(p_conversation)) x where x <> me),
    'read', p_conversation);
end;
$$;

-- Pin, favourite, mute (nulls leave a setting as it is).
create or replace function public.chat_set_flags(
  p_conversation uuid,
  p_pinned boolean default null,
  p_favourite boolean default null,
  p_muted boolean default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  m public.chat_members := public.chat_my_membership(p_conversation);
begin
  update public.chat_members
     set is_pinned = coalesce(p_pinned, is_pinned),
         is_favourite = coalesce(p_favourite, is_favourite),
         is_muted = coalesce(p_muted, is_muted)
   where conversation_id = p_conversation and user_id = m.user_id;
end;
$$;

-- Clear chat: every message so far disappears for the caller only.
create or replace function public.chat_clear(p_conversation uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  m public.chat_members := public.chat_my_membership(p_conversation);
  v_at timestamptz := clock_timestamp();
begin
  update public.chat_members
     set cleared_at = v_at, last_read_at = greatest(last_read_at, v_at)
   where conversation_id = p_conversation and user_id = m.user_id;
end;
$$;

-- Delete chat: cleared and off the caller's list until a new message.
create or replace function public.chat_hide(p_conversation uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  m public.chat_members := public.chat_my_membership(p_conversation);
  v_at timestamptz := clock_timestamp();
begin
  update public.chat_members
     set cleared_at = v_at, hidden_at = v_at, last_read_at = greatest(last_read_at, v_at),
         is_pinned = false, is_favourite = false
   where conversation_id = p_conversation and user_id = m.user_id;
end;
$$;

-- Block or unblock the other person of a direct chat.
create or replace function public.chat_set_block(p_conversation uuid, p_blocked boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  m public.chat_members := public.chat_my_membership(p_conversation);
begin
  if (select c.kind from public.chat_conversations c where c.id = p_conversation) <> 'direct' then
    raise exception 'only one-to-one chats can be blocked' using errcode = '22023', hint = 'chat_not_allowed';
  end if;
  update public.chat_members set has_blocked = coalesce(p_blocked, false)
   where conversation_id = p_conversation and user_id = m.user_id;
  perform public.chat_broadcast(public.chat_member_ids(p_conversation), 'conversation', p_conversation);
end;
$$;

-- When a group has no admin left, its longest-standing member becomes one.
create or replace function public.chat_ensure_admin(p_conversation uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.chat_members set is_admin = true
   where conversation_id = p_conversation
     and user_id = (select x.user_id from public.chat_members x
                    where x.conversation_id = p_conversation and x.left_at is null
                    order by x.joined_at, x.user_id limit 1)
     and not exists (select 1 from public.chat_members y
                     where y.conversation_id = p_conversation and y.left_at is null and y.is_admin);
$$;

-- A system line in a chat (created, approved, added, removed, left, renamed).
create or replace function public.chat_system_line(
  p_conversation uuid, p_actor uuid, p_event text, p_target uuid default null, p_body text default null)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_at timestamptz;
begin
  insert into public.chat_messages (conversation_id, sender_id, kind, event, target_id, body)
  values (p_conversation, p_actor, 'system', p_event, p_target, p_body)
  returning created_at into v_at;
  update public.chat_conversations set last_message_at = v_at where id = p_conversation;
  return v_at;
end;
$$;

-- Exit group.
create or replace function public.chat_leave(p_conversation uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.current_user_id();
  m public.chat_members := public.chat_my_membership(p_conversation);
  v_at timestamptz;
begin
  if (select c.kind from public.chat_conversations c where c.id = p_conversation) <> 'group' then
    raise exception 'only groups can be left' using errcode = '22023', hint = 'chat_not_allowed';
  end if;
  if m.left_at is not null then
    return;
  end if;
  v_at := public.chat_system_line(p_conversation, me, 'left');
  update public.chat_members set left_at = v_at, is_admin = false, is_pinned = false
   where conversation_id = p_conversation and user_id = me;
  perform public.chat_ensure_admin(p_conversation);
  perform public.chat_broadcast(public.chat_member_ids(p_conversation) || me, 'conversation', p_conversation);
end;
$$;

-- Report a chat: the last 5 messages the caller can see go to the Centre
-- head and the office staff of the caller's branches. Nobody in the chat
-- is told.
create or replace function public.chat_report(p_conversation uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.current_user_id();
  m public.chat_members := public.chat_my_membership(p_conversation);
  c public.chat_conversations;
  other uuid;
  snapshot jsonb;
  new_id uuid;
  reporter text;
  staff uuid;
  my_branches uuid[] := public.chat_person_branches(me);
begin
  if (select count(*) from public.chat_reports r
      where r.reported_by = me and r.created_at > now() - interval '1 hour') >= 10 then
    raise exception 'too many reports' using errcode = 'P0429';
  end if;
  select * into c from public.chat_conversations x where x.id = p_conversation;
  if c.kind = 'direct' then
    select x.user_id into other from public.chat_members x
     where x.conversation_id = c.id and x.user_id <> me limit 1;
  end if;
  select coalesce(jsonb_agg(jsonb_build_object(
           'at', z.created_at, 'sender', z.sender_name, 'role', z.sender_role,
           'kind', z.kind, 'body', z.body, 'file', z.file_name, 'link', z.link_url)
           order by z.created_at), '[]'::jsonb)
    into snapshot
  from public.chat_messages_page(p_conversation, null, 5, array['text', 'image', 'file', 'link']) z;

  insert into public.chat_reports (conversation_id, reported_by, reported_user, messages, branch_ids)
  values (c.id, me, other, snapshot, my_branches)
  returning id into new_id;

  select p.full_name into reporter from public.profiles p where p.id = me;
  for staff in
    select p.id from public.profiles p
    where p.is_active and p.deleted_at is null and p.id <> me
      and (p.role = 'super_admin'
           or (p.role = 'admin' and exists (
                 select 1 from public.staff_branches sb
                 where sb.user_id = p.id and sb.branch_id = any (my_branches))))
  loop
    perform public.notify(
      staff, 'chat_report', 'Chat reported',
      reporter || ' reported ' || case when c.kind = 'group' then 'the group ' || c.name else 'a chat' end
        || '. Open the report to see the last messages.',
      jsonb_build_object('reportId', new_id, 'screen', '/staff/chat-reports/' || new_id::text));
  end loop;
  return new_id;
end;
$$;

-- Chat reports for the Centre head and office staff (list, one report,
-- close or reopen).
create or replace function public.chat_report_list(p_status text default null, p_id uuid default null)
returns table (
  id uuid,
  status text,
  created_at timestamptz,
  conversation_id uuid,
  conversation_kind text,
  conversation_name text,
  reporter_name text,
  reporter_role text,
  reported_name text,
  reported_role text,
  message_count integer,
  closed_by_name text,
  closed_at timestamptz,
  messages jsonb
)
language sql
stable
security definer
set search_path = ''
as $$
  select r.id, r.status, r.created_at, c.id, c.kind, c.name,
         rp.full_name, rp.role, up.full_name, up.role,
         jsonb_array_length(r.messages), cp.full_name, r.closed_at, r.messages
  from public.chat_reports r
  join public.chat_conversations c on c.id = r.conversation_id
  join public.profiles rp on rp.id = r.reported_by
  left join public.profiles up on up.id = r.reported_user
  left join public.profiles cp on cp.id = r.closed_by
  where public.chat_can_review(r.branch_ids)
    and (p_status is null or r.status = p_status)
    and (p_id is null or r.id = p_id)
  order by r.created_at desc
  limit 500;
$$;

create or replace function public.chat_set_report_status(p_report uuid, p_closed boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.chat_reports;
begin
  select * into r from public.chat_reports x where x.id = p_report;
  if r.id is null or not public.chat_can_review(r.branch_ids) then
    raise exception 'not allowed' using errcode = '42501', hint = 'chat_not_allowed';
  end if;
  update public.chat_reports
     set status = case when p_closed then 'closed' else 'open' end,
         closed_by = case when p_closed then public.current_user_id() end,
         closed_at = case when p_closed then now() end
   where id = p_report;
end;
$$;

-- New group. Staff: open at once. Teachers: per policy teacher_chat_groups.
-- Students: only if student_chat_groups is not off. Returns the id and status.
create or replace function public.chat_create_group(p_name text, p_members uuid[])
returns table (id uuid, status text)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  me uuid := public.current_user_id();
  my_role text := public.my_role();
  v_name text := btrim(coalesce(p_name, ''));
  people uuid[];
  rule text;
  st text;
  branch uuid;
  new_id uuid;
  u uuid;
begin
  if my_role is null or me is null then
    raise exception 'not allowed' using errcode = '42501', hint = 'chat_not_allowed';
  end if;
  if my_role in ('super_admin', 'admin') then
    st := 'active';
  elsif my_role = 'teacher' then
    rule := public.chat_policy('teacher_chat_groups');
    if rule = 'off' then
      raise exception 'teachers cannot create groups here' using errcode = '42501', hint = 'chat_policy_off';
    end if;
    st := case when rule = 'allowed' then 'active' else 'pending' end;
  elsif my_role = 'student' and public.chat_policy('student_chat_groups') <> 'off' then
    st := 'active';
  else
    raise exception 'you cannot create groups' using errcode = '42501', hint = 'chat_policy_off';
  end if;

  if length(v_name) not between 1 and 60 then
    raise exception 'name the group (up to 60 characters)' using errcode = '23514', hint = 'chat_name';
  end if;
  people := array(select distinct x from unnest(coalesce(p_members, '{}'::uuid[])) x where x is not null and x <> me);
  if cardinality(people) not between 1 and 255 then
    raise exception 'add 1 to 255 members' using errcode = '23514', hint = 'chat_members';
  end if;
  foreach u in array people loop
    if not public.chat_can_message(me, u) then
      raise exception 'you cannot add one of these people' using errcode = '42501', hint = 'chat_members';
    end if;
  end loop;

  -- The branch most of its students are in, else the creator's first one.
  select s.branch_id into branch from public.students s
   where s.id = any (people) group by s.branch_id order by count(*) desc, s.branch_id limit 1;
  if branch is null then
    branch := (public.chat_person_branches(me))[1];
  end if;

  insert into public.chat_conversations (kind, name, branch_id, status, created_by)
  values ('group', v_name, branch, st, me)
  returning id into new_id;
  insert into public.chat_members (conversation_id, user_id, is_admin) values (new_id, me, true);
  insert into public.chat_members (conversation_id, user_id)
  select new_id, x from unnest(people) x;

  if st = 'active' then
    perform public.chat_system_line(new_id, me, 'created');
    perform public.chat_broadcast(public.chat_member_ids(new_id), 'conversation', new_id);
  else
    for u in select public.chat_approvers(branch) loop
      perform public.notify(
        u, 'chat_group_request', 'Group request',
        (select p.full_name from public.profiles p where p.id = me)
          || ' wants to start the group ' || v_name || ' (' || (cardinality(people) + 1) || ' members).',
        jsonb_build_object('conversationId', new_id), branch);
      perform public.chat_broadcast(array[u], 'conversation', new_id);
    end loop;
  end if;
  return query select new_id, st;
end;
$$;

-- Approve or reject a teacher's group.
create or replace function public.chat_decide_group(p_conversation uuid, p_approve boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.current_user_id();
  c public.chat_conversations;
  v_at timestamptz;
begin
  select * into c from public.chat_conversations x where x.id = p_conversation and x.kind = 'group';
  if c.id is null or not public.chat_can_decide(c.branch_id) then
    raise exception 'not allowed' using errcode = '42501', hint = 'chat_not_allowed';
  end if;
  if c.status <> 'pending' then
    raise exception 'this request was already decided' using errcode = '23514', hint = 'chat_pending';
  end if;
  update public.chat_conversations
     set status = case when p_approve then 'active' else 'rejected' end,
         decided_by = me, decided_at = now()
   where id = c.id;
  if p_approve then
    v_at := clock_timestamp();
    update public.chat_members set joined_at = v_at, last_read_at = v_at where conversation_id = c.id;
    perform public.chat_system_line(c.id, c.created_by, 'created');
    perform public.chat_system_line(c.id, me, 'approved');
    perform public.chat_broadcast(public.chat_member_ids(c.id), 'conversation', c.id);
  end if;
  perform public.notify(
    c.created_by, 'chat_group_decision',
    case when p_approve then 'Group approved' else 'Group request rejected' end,
    case when p_approve then 'Your group ' || c.name || ' is open.'
         else 'Your request for the group ' || c.name || ' was rejected.' end,
    jsonb_build_object('conversationId', c.id), c.branch_id);
  perform public.chat_broadcast(array[c.created_by], 'conversation', c.id);
end;
$$;

-- Group admins: add members (same rules as creating), remove a member,
-- rename the group.
create or replace function public.chat_group_admin(p_conversation uuid)
returns public.chat_conversations
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  m public.chat_members := public.chat_my_membership(p_conversation);
  c public.chat_conversations;
begin
  select * into c from public.chat_conversations x where x.id = p_conversation;
  if c.kind <> 'group' or c.status <> 'active' or not m.is_admin or m.left_at is not null then
    raise exception 'only group admins can do this' using errcode = '42501', hint = 'chat_not_allowed';
  end if;
  return c;
end;
$$;

create or replace function public.chat_add_members(p_conversation uuid, p_members uuid[])
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.current_user_id();
  c public.chat_conversations := public.chat_group_admin(p_conversation);
  people uuid[];
  u uuid;
  v_at timestamptz;
begin
  people := array(
    select distinct x from unnest(coalesce(p_members, '{}'::uuid[])) x
    where x is not null and x <> me
      and not exists (select 1 from public.chat_members y
                      where y.conversation_id = c.id and y.user_id = x and y.left_at is null));
  if cardinality(people) = 0 then
    raise exception 'pick people to add' using errcode = '23514', hint = 'chat_members';
  end if;
  if cardinality(public.chat_member_ids(c.id)) + cardinality(people) > 256 then
    raise exception 'a group has at most 256 members' using errcode = '23514', hint = 'chat_members';
  end if;
  foreach u in array people loop
    if not public.chat_can_message(me, u) then
      raise exception 'you cannot add one of these people' using errcode = '42501', hint = 'chat_members';
    end if;
  end loop;
  foreach u in array people loop
    v_at := clock_timestamp();
    insert into public.chat_members (conversation_id, user_id, joined_at, last_read_at)
    values (c.id, u, v_at, v_at)
    on conflict (conversation_id, user_id) do update
      set left_at = null, joined_at = excluded.joined_at, last_read_at = excluded.last_read_at,
          cleared_at = null, hidden_at = null, is_admin = false;
    perform public.chat_system_line(c.id, me, 'added', u);
  end loop;
  perform public.chat_broadcast(public.chat_member_ids(c.id), 'conversation', c.id);
  return cardinality(people);
end;
$$;

create or replace function public.chat_remove_member(p_conversation uuid, p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.current_user_id();
  c public.chat_conversations := public.chat_group_admin(p_conversation);
  v_at timestamptz;
begin
  if p_user is null or p_user = me or not exists (
    select 1 from public.chat_members y
    where y.conversation_id = c.id and y.user_id = p_user and y.left_at is null) then
    raise exception 'not a member of this group' using errcode = '23514', hint = 'chat_members';
  end if;
  v_at := public.chat_system_line(c.id, me, 'removed', p_user);
  update public.chat_members set left_at = v_at, is_admin = false, is_pinned = false
   where conversation_id = c.id and user_id = p_user;
  perform public.chat_broadcast(public.chat_member_ids(c.id) || p_user, 'conversation', c.id);
end;
$$;

create or replace function public.chat_rename_group(p_conversation uuid, p_name text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.current_user_id();
  c public.chat_conversations := public.chat_group_admin(p_conversation);
  v_name text := btrim(coalesce(p_name, ''));
begin
  if length(v_name) not between 1 and 60 then
    raise exception 'name the group (up to 60 characters)' using errcode = '23514', hint = 'chat_name';
  end if;
  if v_name = c.name then
    return;
  end if;
  update public.chat_conversations set name = v_name where id = c.id;
  perform public.chat_system_line(c.id, me, 'renamed', null, v_name);
  perform public.chat_broadcast(public.chat_member_ids(c.id), 'conversation', c.id);
end;
$$;

-- ---------------------------------------------------------------------
-- 6. Files: area chat, no branch; seen by the uploader and by members of
-- the chat its message is in.
-- ---------------------------------------------------------------------

alter table public.files drop constraint files_area_check;
alter table public.files add constraint files_area_check check (area in (
  'logo', 'org_logo', 'receipt', 'content', 'submission', 'announcement', 'report_card',
  'doubt', 'avatar', 'chat'));
alter table public.files drop constraint files_org_logo_branch_check;
alter table public.files add constraint files_org_logo_branch_check
  check ((area in ('org_logo', 'avatar', 'chat')) = (branch_id is null));

create or replace function public.can_view_chat_file(p_file uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.chat_messages z
    join public.chat_members m on m.conversation_id = z.conversation_id
    where z.file_id = p_file
      and m.user_id = public.current_user_id()
      and z.created_at >= greatest(m.joined_at, m.cleared_at)
      and (m.left_at is null or z.created_at <= m.left_at)
  ) and public.my_role() is not null;
$$;

create or replace function public.can_upload_file(p_area text, p_branch uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
  select case p_area
    -- Logos are branding: SuperAdmin only.
    when 'logo' then public.my_role() = 'super_admin'
    when 'org_logo' then public.my_role() = 'super_admin'
    -- Content: teachers of the branch and Academics Admins. Which batch
    -- and subject is checked when the file is attached.
    when 'content' then public.can_act('academics', p_branch)
      or (public.my_role() = 'teacher' and public.is_staff_of(p_branch))
    -- Answers: students of the branch. Which assignment is checked when
    -- they submit.
    when 'submission' then public.my_role() = 'student' and exists (
      select 1 from public.students s
      where s.id = public.current_user_id() and s.branch_id = p_branch)
    -- Announcement attachments: Announcements Admins and teachers of the
    -- branch.
    when 'announcement' then public.can_act('announcements', p_branch)
      or (public.my_role() = 'teacher' and public.is_staff_of(p_branch))
    -- Doubts: students, teachers and Academics Admins of the branch.
    -- Which doubt is checked when the file is attached.
    when 'doubt' then public.feature_on('doubtForum') and (
      public.can_act('academics', p_branch)
      or (public.my_role() = 'teacher' and public.is_staff_of(p_branch))
      or (public.my_role() = 'student' and exists (
        select 1 from public.students s
        where s.id = public.current_user_id() and s.branch_id = p_branch)))
    -- Profile photos: anyone signed in, for themselves (set_my_avatar).
    when 'avatar' then public.my_role() is not null
    -- Chat photos and documents (M4): anyone signed in; which chat is
    -- checked when the message is sent.
    when 'chat' then public.my_role() is not null
    else false
  end
  ), false);
$$;

create or replace function public.begin_upload(p_area text, p_branch uuid, p_mime text, p_size integer, p_name text)
returns table (id uuid, object_key text)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  me uuid := public.current_user_id();
  ext text := public.file_extension(p_mime);
  new_id uuid := gen_random_uuid();
  key text;
begin
  if public.my_role() is null then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if me is null or not public.can_upload_file(p_area, p_branch) then
    raise exception 'not allowed to upload here' using errcode = '42501';
  end if;
  if p_area not in ('org_logo', 'avatar', 'chat')
     and not exists (select 1 from public.branches b where b.id = p_branch and b.is_active) then
    raise exception 'branch not found' using errcode = '42501';
  end if;
  if ext is null
     or (p_area in ('logo', 'org_logo', 'avatar') and p_mime not in ('image/jpeg', 'image/png', 'image/webp')) then
    raise exception 'file type not allowed' using errcode = '23514';
  end if;
  if p_size is null or p_size not between 1 and 10485760 then
    raise exception 'file too large' using errcode = '23514';
  end if;
  if p_name is null or length(btrim(p_name)) not between 1 and 200 then
    raise exception 'bad file name' using errcode = '23514';
  end if;
  if (select count(*) from public.files f
      where f.created_by = me and f.created_at > now() - interval '1 hour') >= 30 then
    raise exception 'too many uploads' using errcode = 'P0429';
  end if;

  -- Logos have no year; areas tied to a year will use
  -- {branch}/{year}/{area}/{id}.{ext}.
  -- The organisation logo belongs to no branch: org/logo/{id}.{ext}.
  -- Chat files belong to a chat, not a branch: chat/{id}.{ext}.
  key := case when p_area = 'org_logo' then 'org/logo/'
              when p_area = 'avatar' then 'people/avatar/'
              when p_area = 'chat' then 'chat/'
              else p_branch::text || '/' || p_area || '/' end
         || new_id::text || '.' || ext;

  insert into public.files (id, branch_id, area, object_key, mime_type, size_bytes,
                            original_name, created_by)
  values (new_id, case when p_area in ('org_logo', 'avatar', 'chat') then null else p_branch end, p_area, key,
          p_mime, p_size, btrim(p_name), me);

  return query select new_id, key;
end;
$$;

drop policy files_select on public.files;
create policy files_select on public.files
  for select to authenticated using (
    deleted_at is null and (
      (status = 'ready' and public.can_view_file(area, branch_id))
      or (status = 'ready' and area = 'receipt' and public.my_role() = 'student'
          and exists (select 1 from public.receipts r
                      where r.file_id = files.id and r.student_id = public.current_user_id()))
      or (status = 'ready' and area = 'content'
          and (created_by = public.current_user_id() or public.can_view_content_file(id)))
      or (status = 'ready' and area = 'submission'
          and (created_by = public.current_user_id() or public.can_view_submission_file(id)))
      or (status = 'ready' and area = 'announcement'
          and (created_by = public.current_user_id() or public.can_view_announcement_file(id)))
      or (status = 'ready' and area = 'report_card'
          and exists (select 1 from public.report_cards rc where rc.file_id = files.id))
      or (status = 'ready' and area = 'doubt'
          and (created_by = public.current_user_id() or public.can_view_doubt_file(id)))
      or (status = 'ready' and area = 'avatar'
          and (created_by = public.current_user_id() or public.can_see_avatar(id)))
      or (status = 'ready' and area = 'chat'
          and (created_by = public.current_user_id() or public.can_view_chat_file(id)))
      or (status = 'pending' and created_by = public.current_user_id())
    )
  );

-- ---------------------------------------------------------------------
-- 7. Push: claimed and finished by dispatch-notifications (service role).
-- A new row wakes the dispatcher at once (at most every 2 seconds);
-- pg_cron retries every minute.
-- ---------------------------------------------------------------------

create or replace function public.claim_chat_push(p_limit integer default 50)
returns table (
  id uuid,
  user_id uuid,
  first_name text,
  is_student boolean,
  title text,
  body text,
  data jsonb,
  tokens text[]
)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  -- Already read (on another device, or the chat was open): nothing to send.
  update public.chat_push_outbox o
     set status = 'sent', sent_at = now(), locked_at = null
    from public.chat_messages z, public.chat_members x
   where o.status = 'pending' and z.id = o.message_id
     and x.conversation_id = z.conversation_id and x.user_id = o.user_id
     and (x.last_read_at >= z.created_at or x.left_at is not null or x.is_muted);

  return query
  with due as (
    select o.id from public.chat_push_outbox o
    where (o.status = 'pending' and o.next_attempt_at <= now())
       or (o.status = 'sending' and o.locked_at < now() - interval '10 minutes')
    order by o.next_attempt_at
    limit greatest(1, least(coalesce(p_limit, 50), 200))
    for update skip locked
  ),
  taken as (
    update public.chat_push_outbox o
       set status = 'sending', attempts = least(o.attempts + 1, 5), locked_at = now()
      from due where o.id = due.id
    returning o.id, o.user_id, o.message_id
  )
  select t.id, t.user_id, split_part(p.full_name, ' ', 1), p.role = 'student',
         left(case when c.kind = 'group' then c.name else coalesce(sp.full_name, '') end, 120),
         left(
           case when c.kind = 'group' then split_part(coalesce(sp.full_name, ''), ' ', 1) || ': ' else '' end
           || case z.kind
                when 'image' then 'Photo' || coalesce(' · ' || z.body, '')
                when 'file' then 'Document · ' || coalesce(f.original_name, '')
                when 'link' then coalesce(z.body, z.link_url)
                else coalesce(z.body, '')
              end, 240),
         jsonb_build_object(
           'screen', '/chat/' || c.id::text,
           'conversationId', c.id),
         array(select pt.token from public.push_tokens pt where pt.user_id = t.user_id
               order by pt.last_seen_at desc)
  from taken t
  join public.chat_messages z on z.id = t.message_id
  join public.chat_conversations c on c.id = z.conversation_id
  join public.profiles p on p.id = t.user_id
  left join public.profiles sp on sp.id = z.sender_id
  left join public.files f on f.id = z.file_id;
end;
$$;

create or replace function public.finish_chat_push(p_id uuid, p_ok boolean, p_error text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.chat_push_outbox o
     set status = case when p_ok then 'sent' when o.attempts >= 5 then 'failed' else 'pending' end,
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

revoke execute on function public.claim_chat_push(integer), public.finish_chat_push(uuid, boolean, text)
  from public, anon, authenticated;
grant execute on function public.claim_chat_push(integer), public.finish_chat_push(uuid, boolean, text)
  to service_role;

create table internal.chat_push_kick (
  id boolean primary key default true check (id),
  kicked_at timestamptz not null default '-infinity'
);
insert into internal.chat_push_kick default values;

-- Wakes dispatch-notifications when chat pushes are due. p_now: called
-- from the insert trigger (throttled to every 2 seconds); otherwise from
-- pg_cron. URL and secret: the same Vault secrets as kick_dispatch.
create or replace function public.kick_chat_push(p_now boolean default false)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  url text;
  secret text;
begin
  if p_now then
    update internal.chat_push_kick set kicked_at = clock_timestamp()
     where kicked_at < clock_timestamp() - interval '2 seconds';
    if not found then
      return;
    end if;
  else
    delete from public.chat_push_outbox
     where status in ('sent', 'failed') and coalesce(sent_at, next_attempt_at) < now() - interval '2 days';
    if not exists (
      select 1 from public.chat_push_outbox o
      where (o.status = 'pending' and o.next_attempt_at <= now())
         or (o.status = 'sending' and o.locked_at < now() - interval '10 minutes')
    ) then
      return;
    end if;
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
exception when others then
  -- A failed wake-up is retried by pg_cron; never block the message.
  return;
end;
$$;

revoke execute on function public.kick_chat_push(boolean) from public, anon, authenticated;
grant execute on function public.kick_chat_push(boolean) to app_definer;
insert into internal.cross_centre_functions (fn) values ('public.kick_chat_push(boolean)'::regprocedure);

create or replace function public.chat_push_outbox_kick()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.kick_chat_push(true);
  return null;
end;
$$;

create trigger chat_push_outbox_kick after insert on public.chat_push_outbox
  for each statement execute function public.chat_push_outbox_kick();

do $$
begin
  perform cron.schedule('dispatch-chat-push', '* * * * *', 'select public.kick_chat_push(false)');
end
$$;

-- ---------------------------------------------------------------------
-- Grants: the app calls the chat_* functions; helpers stay internal.
-- ---------------------------------------------------------------------

revoke execute on function
  public.chat_policy(text),
  public.chat_parent_children(uuid),
  public.chat_person_branches(uuid),
  public.chat_teaches(uuid, uuid),
  public.chat_can_message(uuid, uuid),
  public.chat_pair_ok(uuid, uuid),
  public.chat_person_detail(uuid),
  public.chat_can_decide(uuid),
  public.chat_can_review(uuid[]),
  public.chat_approvers(uuid),
  public.chat_my_membership(uuid),
  public.chat_member_ids(uuid),
  public.chat_queue_push(uuid),
  public.chat_ensure_admin(uuid),
  public.chat_system_line(uuid, uuid, text, uuid, text),
  public.chat_group_admin(uuid),
  public.chat_push_outbox_kick(),
  public.chat_list(),
  public.chat_unread_total(),
  public.chat_conversation(uuid),
  public.chat_messages_page(uuid, timestamptz, integer, text[]),
  public.chat_members_list(uuid),
  public.chat_common_groups(uuid),
  public.chat_people(text),
  public.chat_group_requests(),
  public.chat_my_abilities(),
  public.chat_report_list(text, uuid),
  public.chat_set_report_status(uuid, boolean),
  public.chat_open_direct(uuid),
  public.chat_send(uuid, text, text, uuid, text, uuid),
  public.chat_mark_read(uuid),
  public.chat_set_flags(uuid, boolean, boolean, boolean),
  public.chat_clear(uuid),
  public.chat_hide(uuid),
  public.chat_set_block(uuid, boolean),
  public.chat_leave(uuid),
  public.chat_report(uuid),
  public.chat_create_group(text, uuid[]),
  public.chat_decide_group(uuid, boolean),
  public.chat_add_members(uuid, uuid[]),
  public.chat_remove_member(uuid, uuid),
  public.chat_rename_group(uuid, text),
  public.can_view_chat_file(uuid)
  from public, anon;

grant execute on function
  public.chat_list(),
  public.chat_unread_total(),
  public.chat_conversation(uuid),
  public.chat_messages_page(uuid, timestamptz, integer, text[]),
  public.chat_members_list(uuid),
  public.chat_common_groups(uuid),
  public.chat_people(text),
  public.chat_group_requests(),
  public.chat_my_abilities(),
  public.chat_report_list(text, uuid),
  public.chat_set_report_status(uuid, boolean),
  public.chat_open_direct(uuid),
  public.chat_send(uuid, text, text, uuid, text, uuid),
  public.chat_mark_read(uuid),
  public.chat_set_flags(uuid, boolean, boolean, boolean),
  public.chat_clear(uuid),
  public.chat_hide(uuid),
  public.chat_set_block(uuid, boolean),
  public.chat_leave(uuid),
  public.chat_report(uuid),
  public.chat_create_group(text, uuid[]),
  public.chat_decide_group(uuid, boolean),
  public.chat_add_members(uuid, uuid[]),
  public.chat_remove_member(uuid, uuid),
  public.chat_rename_group(uuid, text),
  public.can_view_chat_file(uuid),
  -- Used by the chat_reports policy.
  public.chat_can_review(uuid[])
  to authenticated;

revoke execute on function
  public.chat_policy(text),
  public.chat_parent_children(uuid),
  public.chat_person_branches(uuid),
  public.chat_teaches(uuid, uuid),
  public.chat_can_message(uuid, uuid),
  public.chat_pair_ok(uuid, uuid),
  public.chat_person_detail(uuid),
  public.chat_can_decide(uuid),
  public.chat_approvers(uuid),
  public.chat_my_membership(uuid),
  public.chat_member_ids(uuid),
  public.chat_queue_push(uuid),
  public.chat_ensure_admin(uuid),
  public.chat_system_line(uuid, uuid, text, uuid, text),
  public.chat_group_admin(uuid),
  public.chat_push_outbox_kick()
  from authenticated;

select public.adopt_definer_functions();
