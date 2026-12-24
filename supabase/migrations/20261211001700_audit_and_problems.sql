-- Unit 24a/24b: audit log viewer and "Report a problem".
-- See context/specs/24-hardening.md.
--   * audit_list(): the audit log for the viewer. The SuperAdmin reads
--     every row; an Admin reads the rows of their branch (rows without a
--     branch, such as profiles, stay SuperAdmin only). The table itself
--     keeps its SuperAdmin-only policy.
--   * problem_reports: anyone signed in reports a problem (with the
--     screen, platform and app version); the SuperAdmin is told in the
--     inbox, lists them and marks them resolved.

-- ---------------------------------------------------------------------
-- 1. Audit log reads
-- ---------------------------------------------------------------------

-- Newest first, 50 at a time: pass the last id seen as p_before for the
-- next page. Filters: branch, table, IST days.
create or replace function public.audit_list(
  p_branch uuid default null,
  p_table text default null,
  p_from date default null,
  p_to date default null,
  p_before bigint default null,
  p_limit integer default 50
)
returns table (
  id bigint,
  occurred_at timestamptz,
  actor_id uuid,
  actor_name text,
  table_name text,
  row_id text,
  action text,
  branch_id uuid,
  branch_name text,
  changed text[],
  before jsonb,
  after jsonb
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if coalesce(public.my_role(), '') not in ('super_admin', 'admin') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;

  return query
  select a.id, a.occurred_at, a.actor_id, p.full_name, a.table_name, a.row_id, a.action,
         a.branch_id, b.name,
         case when a.action = 'update' then
           (select coalesce(array_agg(k order by k), '{}')
            from jsonb_object_keys(coalesce(a.after, '{}'::jsonb)) k
            where k not in ('updated_at')
              and (a.before -> k) is distinct from (a.after -> k))
         end,
         a.before, a.after
  from public.audit_log a
  left join public.profiles p on p.id = a.actor_id
  left join public.branches b on b.id = a.branch_id
  where (public.my_role() = 'super_admin' or a.branch_id = any (public.my_branches()))
    and (p_branch is null or a.branch_id = p_branch)
    and (p_table is null or a.table_name = p_table)
    and (p_from is null or a.occurred_at >= (p_from::timestamp at time zone 'Asia/Kolkata'))
    and (p_to is null or a.occurred_at < ((p_to + 1)::timestamp at time zone 'Asia/Kolkata'))
    and (p_before is null or a.id < p_before)
  order by a.id desc
  limit least(greatest(coalesce(p_limit, 50), 1), 200);
end;
$$;

-- The tables that appear in the log (for the filter).
create or replace function public.audit_tables()
returns setof text
language sql
stable
security definer
set search_path = ''
as $$
  select distinct a.table_name
  from public.audit_log a
  where public.my_role() = 'super_admin'
     or (public.my_role() = 'admin' and a.branch_id = any (public.my_branches()))
  order by 1;
$$;

revoke execute on function public.audit_list(uuid, text, date, date, bigint, integer) from public, anon;
revoke execute on function public.audit_tables() from public, anon;
grant execute on function public.audit_list(uuid, text, date, date, bigint, integer) to authenticated;
grant execute on function public.audit_tables() to authenticated;

-- ---------------------------------------------------------------------
-- 2. Problem reports
-- ---------------------------------------------------------------------

create table public.problem_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete restrict,
  -- The reporter's role and branch when they reported (for the list).
  role text not null check (role in ('super_admin', 'admin', 'teacher', 'student')),
  branch_id uuid references public.branches (id) on delete restrict,
  message text not null check (length(btrim(message)) between 10 and 1000),
  -- Where they were: route, platform and app version.
  screen text check (screen is null or length(screen) <= 200),
  platform text check (platform is null or platform in ('web', 'android', 'ios')),
  app_version text check (app_version is null or length(app_version) <= 40),
  status text not null default 'open' check (status in ('open', 'resolved')),
  resolved_by uuid references public.profiles (id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint problem_reports_resolved_check check ((status = 'resolved') = (resolved_at is not null))
);

create index problem_reports_status_idx on public.problem_reports (status, created_at desc);
create index problem_reports_reporter_id_idx on public.problem_reports (reporter_id);
create index problem_reports_branch_id_idx on public.problem_reports (branch_id);
create index problem_reports_resolved_by_idx on public.problem_reports (resolved_by);

create trigger problem_reports_set_updated_at before update on public.problem_reports
  for each row execute function public.set_updated_at();
create trigger problem_reports_audit after insert or update or delete on public.problem_reports
  for each row execute function public.audit_row();

alter table public.problem_reports enable row level security;

-- Reporters see their own reports; the SuperAdmin sees all.
create policy problem_reports_select on public.problem_reports
  for select to authenticated
  using (reporter_id = public.current_user_id() or public.my_role() = 'super_admin');

grant select on table public.problem_reports to authenticated;
grant select, insert, update, delete on table public.problem_reports to service_role;

comment on table public.problem_reports is
  'Problems people reported from the app. Written only by report_problem() and resolve_problem().';

-- Saves a report and tells every active SuperAdmin (inbox and push).
-- At most 10 a day per person.
create or replace function public.report_problem(
  p_message text,
  p_screen text,
  p_platform text,
  p_version text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.current_user_id();
  v_role text := public.my_role();
  v_message text := btrim(coalesce(p_message, ''));
  v_branch uuid;
  v_id uuid;
begin
  if me is null or v_role is null then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if length(v_message) not between 10 and 1000 then
    raise exception 'message too short or long' using errcode = '23514', hint = 'text';
  end if;
  if (select count(*) from public.problem_reports r
      where r.reporter_id = me and r.created_at > now() - interval '1 day') >= 10 then
    raise exception 'too many reports' using errcode = '23514', hint = 'too_many';
  end if;

  v_branch := case v_role
    when 'student' then (select s.branch_id from public.students s where s.id = me)
    when 'super_admin' then null
    else (select sb.branch_id from public.staff_branches sb where sb.user_id = me
          order by sb.created_at limit 1)
  end;

  insert into public.problem_reports (reporter_id, role, branch_id, message, screen, platform, app_version)
  values (me, v_role, v_branch, v_message,
          left(nullif(btrim(coalesce(p_screen, '')), ''), 200),
          case when p_platform in ('web', 'android', 'ios') then p_platform end,
          left(nullif(btrim(coalesce(p_version, '')), ''), 40))
  returning id into v_id;

  perform public.notify(p.id, 'problem_report',
    'Problem reported by ' || (select q.full_name from public.profiles q where q.id = me),
    left(v_message, 200), jsonb_build_object('screen', '/staff/problems'), v_branch, false)
  from public.profiles p
  where p.role = 'super_admin' and p.is_active and p.deleted_at is null;

  return v_id;
end;
$$;

-- The SuperAdmin marks a report resolved (or open again).
create or replace function public.resolve_problem(p_id uuid, p_resolved boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.my_role() is distinct from 'super_admin' then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  update public.problem_reports
  set status = case when p_resolved then 'resolved' else 'open' end,
      resolved_by = case when p_resolved then public.current_user_id() end,
      resolved_at = case when p_resolved then now() end
  where id = p_id;
  if not found then
    raise exception 'not allowed' using errcode = '42501';
  end if;
end;
$$;

-- SuperAdmin list, newest first (p_status null = all).
create or replace function public.problem_list(p_status text default null)
returns table (
  id uuid,
  reporter_name text,
  reporter_username text,
  role text,
  branch_name text,
  message text,
  screen text,
  platform text,
  app_version text,
  status text,
  created_at timestamptz,
  resolved_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if public.my_role() is distinct from 'super_admin' then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  return query
  select r.id, p.full_name, p.username, r.role, b.name, r.message, r.screen, r.platform,
         r.app_version, r.status, r.created_at, r.resolved_at
  from public.problem_reports r
  join public.profiles p on p.id = r.reporter_id
  left join public.branches b on b.id = r.branch_id
  where p_status is null or r.status = p_status
  order by r.created_at desc
  limit 200;
end;
$$;

revoke execute on function public.report_problem(text, text, text, text) from public, anon;
revoke execute on function public.resolve_problem(uuid, boolean) from public, anon;
revoke execute on function public.problem_list(text) from public, anon;
grant execute on function public.report_problem(text, text, text, text) to authenticated;
grant execute on function public.resolve_problem(uuid, boolean) to authenticated;
grant execute on function public.problem_list(text) to authenticated;
