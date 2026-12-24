-- M5a: office staff permission levels (SaaS, roles doc "Office staff presets").
--
-- Office staff (role 'admin') get one level per permission:
--   0 none, 1 view, 2 edit, 3 full (full = edit plus delete and archive).
-- The 13 permissions are the rows of the roles doc's presets table:
--   enquiries, students, teachers, attendance, timetable, content (syllabus,
--   content library, exams, results, report cards), leave, announcements,
--   fees_record, fees_adjust (refund, reverse, waive fines, discounts and
--   fee plans), teacher_pay, reports, setup (batches, rooms, holidays).
--
-- The old seven on/off switches (admin_permissions) stay as a derived table:
-- set_staff_levels() rewrites them from the levels (set_admin_permissions()
-- now goes through it too), so every existing
-- has_perm('accounts') / can_act('fees', ...) keeps working and the app's
-- session still reads them. has_perm() now also takes the new names
-- ('<name>' = edit or more, '<name>:view', '<name>:full'); a later migration
-- (20261224100200) moves existing checks onto the finer names.
--
-- A staff member with no level rows yet (made before this migration, or by
-- create-account before the app saved levels) is read from their old
-- switches: a switch that is on counts as Full on the permissions it covered.

create table public.staff_permission_levels (
  user_id uuid not null references public.profiles (id) on delete restrict,
  permission text not null check (permission in (
    'enquiries', 'students', 'teachers', 'attendance', 'timetable', 'content',
    'leave', 'announcements', 'fees_record', 'fees_adjust', 'teacher_pay',
    'reports', 'setup'
  )),
  level smallint not null check (level between 0 and 3),
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles (id) on delete set null,
  primary key (user_id, permission)
);

comment on table public.staff_permission_levels is
  'Office staff levels per permission (0 none, 1 view, 2 edit, 3 full). Written only by set_staff_levels().';

create index staff_permission_levels_updated_by_idx on public.staff_permission_levels (updated_by);

create policy staff_permission_levels_select on public.staff_permission_levels
  for select to authenticated
  using (user_id = (select public.current_user_id()) or (select public.my_role()) = 'super_admin');

select internal.tenant_table('public.staff_permission_levels');

create trigger staff_permission_levels_audit
  after insert or update or delete on public.staff_permission_levels
  for each row execute function public.audit_row();

revoke all on table public.staff_permission_levels from anon, authenticated;
grant select on table public.staff_permission_levels to authenticated;
grant select on table public.staff_permission_levels to service_role;

-- Which new permissions an old switch covered (for staff without levels).
create or replace function public.staff_legacy_covers(p_switch text)
returns text[]
language sql
immutable
set search_path = ''
as $$
  select case p_switch
    when 'fees' then array['fees_record', 'fees_adjust']
    when 'teacher_pay' then array['teacher_pay']
    when 'accounts' then array['students', 'teachers']
    when 'academics' then array['attendance', 'timetable', 'content', 'leave', 'setup']
    when 'enquiries' then array['enquiries']
    when 'reports' then array['reports']
    when 'announcements' then array['announcements']
    else '{}'::text[]
  end;
$$;

-- A user's level for one permission (0-3). Centre heads are always 3.
create or replace function public.staff_level(p_permission text, p_user uuid default null)
returns smallint
language sql
stable
security definer
set search_path = ''
as $$
  with u as (select coalesce(p_user, public.current_user_id()) as id)
  select coalesce((
    select case
      when p.role = 'super_admin' then 3::smallint
      when p.role <> 'admin' then 0::smallint
      when exists (select 1 from public.staff_permission_levels l where l.user_id = p.id) then
        coalesce((select l.level from public.staff_permission_levels l
                  where l.user_id = p.id and l.permission = p_permission), 0::smallint)
      when exists (select 1 from public.admin_permissions ap
                   where ap.user_id = p.id and p_permission = any (public.staff_legacy_covers(ap.permission))) then
        3::smallint
      else 0::smallint
    end
    from public.profiles p, u
    where p.id = u.id and p.is_active and p.deleted_at is null
  ), 0::smallint);
$$;

-- Old switch names, worked out from the levels.
create or replace function public.staff_legacy_switch_on(p_switch text, p_user uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select case p_switch
    when 'fees' then greatest(public.staff_level('fees_record', p_user), public.staff_level('fees_adjust', p_user)) >= 2
    when 'accounts' then greatest(public.staff_level('students', p_user), public.staff_level('teachers', p_user)) >= 2
    when 'academics' then greatest(public.staff_level('attendance', p_user), public.staff_level('timetable', p_user),
                                   public.staff_level('content', p_user), public.staff_level('leave', p_user),
                                   public.staff_level('setup', p_user)) >= 2
    when 'reports' then public.staff_level('reports', p_user) >= 1
    when 'teacher_pay' then public.staff_level('teacher_pay', p_user) >= 2
    when 'enquiries' then public.staff_level('enquiries', p_user) >= 2
    when 'announcements' then public.staff_level('announcements', p_user) >= 2
    else false
  end;
$$;

-- has_level('fees_adjust', 2): the caller has at least that level.
create or replace function public.has_level(p_permission text, p_min integer)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.staff_level(p_permission) >= p_min;
$$;

-- has_perm(name):
--   old switch names (fees, accounts, academics, ...) as before;
--   a new name: edit or more; '<name>:view' view or more; '<name>:full' full.
--   For ':view' on an old switch name, any covered permission at view counts.
create or replace function public.has_perm(permission text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select case public.my_role()
      when 'super_admin' then true
      when 'admin' then (
        with parts as (
          select split_part(has_perm.permission, ':', 1) as name,
                 coalesce(nullif(split_part(has_perm.permission, ':', 2), ''), 'edit') as step
        )
        select case
          when parts.step not in ('view', 'edit', 'full') then false
          when parts.name in ('fees', 'accounts', 'academics') then
            case parts.step
              when 'edit' then public.staff_legacy_switch_on(parts.name, public.current_user_id())
              else (select coalesce(max(public.staff_level(c)), 0)
                    from unnest(public.staff_legacy_covers(parts.name)) c)
                   >= case parts.step when 'view' then 1 else 3 end
            end
          when parts.name = 'reports' and parts.step = 'edit' then public.staff_level('reports') >= 1
          else public.staff_level(parts.name)
               >= case parts.step when 'view' then 1 when 'edit' then 2 else 3 end
        end
        from parts
      )
      else false
    end
  ), false);
$$;

-- Saves an office staff member's levels and rewrites their old switches.
-- Only a Centre head, never for themselves (guardrail: nobody changes
-- their own permissions). p_levels: {"enquiries": 3, "students": 2, ...};
-- a missing permission is saved as 0.
create or replace function public.set_staff_levels(p_user uuid, p_levels jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_perm text;
  v_level int;
  v_all text[] := array['enquiries', 'students', 'teachers', 'attendance', 'timetable', 'content',
                        'leave', 'announcements', 'fees_record', 'fees_adjust', 'teacher_pay',
                        'reports', 'setup'];
  v_switch text;
begin
  if public.my_role() is distinct from 'super_admin' then
    raise exception 'Only the Centre head sets office staff permissions'
      using errcode = 'insufficient_privilege';
  end if;
  if p_user = public.current_user_id() then
    raise exception 'Nobody can change their own permissions'
      using errcode = 'insufficient_privilege', hint = 'own_permissions';
  end if;
  if not exists (select 1 from public.profiles p
                 where p.id = p_user and p.role = 'admin' and p.deleted_at is null) then
    raise exception 'Permissions belong to office staff only'
      using errcode = 'check_violation', hint = 'not_office_staff';
  end if;
  if jsonb_typeof(coalesce(p_levels, '{}')) <> 'object' then
    raise exception 'Levels must be an object' using errcode = 'check_violation';
  end if;
  for v_perm in select jsonb_object_keys(coalesce(p_levels, '{}')) loop
    if not (v_perm = any (v_all)) then
      raise exception 'Unknown permission %', v_perm using errcode = 'check_violation';
    end if;
  end loop;

  foreach v_perm in array v_all loop
    v_level := coalesce((p_levels ->> v_perm)::int, 0);
    if v_level < 0 or v_level > 3 then
      raise exception 'Levels go from 0 to 3' using errcode = 'check_violation';
    end if;
    insert into public.staff_permission_levels (user_id, permission, level, updated_by)
    values (p_user, v_perm, v_level, public.current_user_id())
    on conflict (user_id, permission) do update
      set level = excluded.level, updated_at = now(), updated_by = excluded.updated_by
      where public.staff_permission_levels.level is distinct from excluded.level;
  end loop;

  foreach v_switch in array array['fees', 'teacher_pay', 'accounts', 'academics',
                                  'enquiries', 'reports', 'announcements'] loop
    if public.staff_legacy_switch_on(v_switch, p_user) then
      insert into public.admin_permissions (user_id, permission) values (p_user, v_switch)
      on conflict (user_id, permission) do nothing;
    else
      delete from public.admin_permissions ap where ap.user_id = p_user and ap.permission = v_switch;
    end if;
  end loop;
end;
$$;

-- Levels of one office staff member, for the Centre head's grid and for
-- the staff member's own session (0-3 per permission, all 13 keys).
create or replace function public.staff_levels(p_user uuid default null)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when coalesce(p_user, public.current_user_id()) <> public.current_user_id()
         and public.my_role() is distinct from 'super_admin' then null
    else (
      select jsonb_object_agg(k, public.staff_level(k, coalesce(p_user, public.current_user_id())))
      from unnest(array['enquiries', 'students', 'teachers', 'attendance', 'timetable', 'content',
                        'leave', 'announcements', 'fees_record', 'fees_adjust', 'teacher_pay',
                        'reports', 'setup']) k
    )
  end;
$$;

-- The old switch list call becomes levels: a switch that is on gives Full
-- on every permission it covered, the rest are None.
create or replace function public.set_admin_permissions(p_user uuid, p_permissions text[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_levels jsonb := '{}';
  v_switch text;
  v_perm text;
begin
  foreach v_switch in array coalesce(p_permissions, '{}') loop
    if not (v_switch = any (array['fees', 'teacher_pay', 'accounts', 'academics',
                                   'enquiries', 'reports', 'announcements'])) then
      raise exception 'Unknown switch %', v_switch using errcode = 'check_violation';
    end if;
    foreach v_perm in array public.staff_legacy_covers(v_switch) loop
      v_levels := v_levels || jsonb_build_object(v_perm, 3);
    end loop;
  end loop;
  perform public.set_staff_levels(p_user, v_levels);
end;
$$;

revoke execute on function public.staff_level(text, uuid), public.has_level(text, integer),
  public.set_staff_levels(uuid, jsonb), public.staff_levels(uuid),
  public.set_admin_permissions(uuid, text[]) from public, anon;
grant execute on function public.staff_level(text, uuid), public.has_level(text, integer),
  public.set_staff_levels(uuid, jsonb), public.staff_levels(uuid),
  public.set_admin_permissions(uuid, text[]) to authenticated;
grant execute on function public.staff_level(text, uuid), public.has_level(text, integer)
  to service_role;
revoke all on function public.staff_legacy_covers(text), public.staff_legacy_switch_on(text, uuid)
  from public, anon, authenticated;
grant execute on function public.staff_legacy_covers(text), public.staff_legacy_switch_on(text, uuid)
  to app_definer;

select public.adopt_definer_functions();
