-- Unit 22a: announcements. See context/specs/22-announcements.md.
--   * Audience = where (all branches, a branch, a class of a branch, or a
--     batch) + who (everyone, students, teachers). Only the SuperAdmin
--     posts to all branches.
--   * Admins with the Announcements switch (and the SuperAdmin) save a
--     draft, send now or schedule; pg_cron publishes scheduled posts each
--     minute. Teachers write for one of their batches (students) and send
--     it for approval; an Admin approves (it goes out), edits and sends,
--     or rejects with a reason.
--   * Feeds show published posts only; a teacher's post is never visible
--     to students before an Admin approves it.
--   * Publishing tells every recipient (inbox; push and email unless they
--     muted announcements). Written only by the functions below.

-- ---------------------------------------------------------------------
-- 1. Table
-- ---------------------------------------------------------------------

create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  -- Null: all branches (SuperAdmin only).
  branch_id uuid references public.branches (id) on delete restrict,
  -- Set for a class or batch audience (class: every batch of the class).
  class_id uuid references public.classes (id) on delete restrict,
  batch_id uuid references public.batches (id) on delete restrict,
  audience_role text not null default 'everyone'
    check (audience_role in ('everyone', 'students', 'teachers')),
  -- The year it was written in (for the past-year guard and reports).
  academic_year_id uuid not null references public.academic_years (id) on delete restrict,
  title text not null check (length(btrim(title)) between 1 and 120),
  body text not null check (length(btrim(body)) between 1 and 4000),
  file_id uuid unique references public.files (id) on delete restrict,
  status text not null default 'draft'
    check (status in ('draft', 'pending', 'scheduled', 'published', 'rejected')),
  publish_at timestamptz,
  published_at timestamptz,
  reject_reason text check (reject_reason is null or length(btrim(reject_reason)) between 3 and 300),
  decided_by uuid references public.profiles (id) on delete set null,
  decided_at timestamptz,
  created_by uuid not null references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint announcements_scope_check check (
    (batch_id is null or (branch_id is not null and class_id is null))
    and (class_id is null or branch_id is not null)
  ),
  constraint announcements_schedule_check check ((status = 'scheduled') = (publish_at is not null)),
  constraint announcements_published_check check ((status = 'published') = (published_at is not null)),
  constraint announcements_rejected_check check ((status = 'rejected') = (reject_reason is not null))
);

comment on table public.announcements is
  'Posts to students and teachers. Written only by save_announcement(), decide_announcement(), delete_announcement() and publish_due_announcements().';

create index announcements_branch_status_idx on public.announcements (branch_id, status, created_at desc);
create index announcements_published_idx on public.announcements (published_at desc) where status = 'published';
create index announcements_due_idx on public.announcements (publish_at) where status = 'scheduled';
create index announcements_class_id_idx on public.announcements (class_id);
create index announcements_batch_id_idx on public.announcements (batch_id);
create index announcements_academic_year_id_idx on public.announcements (academic_year_id);
create index announcements_created_by_idx on public.announcements (created_by);
create index announcements_decided_by_idx on public.announcements (decided_by);

create trigger announcements_set_updated_at before update on public.announcements
  for each row execute function public.set_updated_at();
create trigger announcements_30_past_year before insert or update or delete on public.announcements
  for each row execute function public.guard_past_year();
create trigger announcements_audit after insert or update or delete on public.announcements
  for each row execute function public.audit_row();

-- Staff screens and feeds listen for changes.
alter publication supabase_realtime add table public.announcements;

-- ---------------------------------------------------------------------
-- 2. Audience
-- ---------------------------------------------------------------------

-- Whether a user is in an audience (published posts reach them).
create or replace function public.in_audience(
  p_user uuid, p_branch uuid, p_class uuid, p_batch uuid, p_role text
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case (select p.role from public.profiles p
               where p.id = p_user and p.is_active and p.deleted_at is null)
    when 'student' then p_role in ('everyone', 'students') and exists (
      select 1 from public.enrolments e
      join public.batches b on b.id = e.batch_id
      where e.student_id = p_user and e.status = 'active'
        and (p_branch is null or b.branch_id = p_branch)
        and (p_class is null or b.class_id = p_class)
        and (p_batch is null or b.id = p_batch))
    when 'teacher' then p_role in ('everyone', 'teachers') and (
      case
        when p_class is null and p_batch is null then
          p_branch is null or exists (
            select 1 from public.staff_branches sb
            where sb.user_id = p_user and sb.branch_id = p_branch)
        else exists (
          select 1 from public.teacher_assignments a
          join public.batches b on b.id = a.batch_id
          where a.teacher_id = p_user
            and coalesce(a.ends_on, 'infinity'::date) >= public.today_ist()
            and (p_class is null or b.class_id = p_class)
            and (p_batch is null or b.id = p_batch))
      end)
    else false
  end;
$$;

revoke execute on function public.in_audience(uuid, uuid, uuid, uuid, text) from public, anon, authenticated;

-- Everyone a published post reaches (active students and teachers).
create or replace function public.audience_members(
  p_branch uuid, p_class uuid, p_batch uuid, p_role text
)
returns table (user_id uuid, role text)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.role from public.profiles p
  where p.role in ('student', 'teacher') and p.is_active and p.deleted_at is null
    and public.in_audience(p.id, p_branch, p_class, p_batch, p_role);
$$;

revoke execute on function public.audience_members(uuid, uuid, uuid, text) from public, anon, authenticated;

-- How many people an audience reaches now (composer preview).
create or replace function public.audience_count(
  p_branch uuid, p_class uuid, p_batch uuid, p_role text
)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when public.my_role() = 'super_admin'
      or (public.my_role() = 'admin' and p_branch = any (public.my_branches()))
      or (public.my_role() = 'teacher' and p_batch = any (public.my_batches()))
    then (select count(*)::int from public.audience_members(p_branch, p_class, p_batch, p_role))
    else 0
  end;
$$;

revoke execute on function public.audience_count(uuid, uuid, uuid, text) from public, anon;
grant execute on function public.audience_count(uuid, uuid, uuid, text) to authenticated;

-- Who may read a post: its author; Admins of its branch (any status;
-- all-branch posts once published) and the SuperAdmin; students and
-- teachers in its audience once published.
create or replace function public.can_read_announcement(
  p_status text, p_author uuid, p_branch uuid, p_class uuid, p_batch uuid, p_role text
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_author = public.current_user_id()
    or public.my_role() = 'super_admin'
    or (public.my_role() = 'admin'
        and (p_branch = any (public.my_branches()) or (p_branch is null and p_status = 'published')))
    or (p_status = 'published' and public.my_role() in ('student', 'teacher')
        and public.in_audience(public.current_user_id(), p_branch, p_class, p_batch, p_role));
$$;

revoke execute on function public.can_read_announcement(text, uuid, uuid, uuid, uuid, text) from public, anon;
grant execute on function public.can_read_announcement(text, uuid, uuid, uuid, uuid, text) to authenticated;

alter table public.announcements enable row level security;
revoke all on table public.announcements from anon, authenticated;
grant select on table public.announcements to authenticated;
grant select, insert, update, delete on table public.announcements to service_role;
create policy announcements_select on public.announcements
  for select to authenticated
  using (deleted_at is null
         and public.can_read_announcement(status, created_by, branch_id, class_id, batch_id, audience_role));

-- ---------------------------------------------------------------------
-- 3. Attachments (area 'announcement')
-- ---------------------------------------------------------------------

alter table public.files drop constraint files_area_check;
alter table public.files add constraint files_area_check
  check (area in ('logo', 'org_logo', 'receipt', 'content', 'submission', 'announcement'));

create or replace function public.can_upload_file(p_area text, p_branch uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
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
    else false
  end;
$$;

create or replace function public.can_view_announcement_file(p_file uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.announcements a
    where a.file_id = p_file and a.deleted_at is null
      and public.can_read_announcement(a.status, a.created_by, a.branch_id, a.class_id,
                                       a.batch_id, a.audience_role)
  );
$$;

revoke execute on function public.can_view_announcement_file(uuid) from public, anon;
grant execute on function public.can_view_announcement_file(uuid) to authenticated;

-- The whole policy (latest: 20261211001400_assignments) plus attachments.
drop policy files_select on public.files;
create policy files_select on public.files
  for select to authenticated
  using (
    deleted_at is null
    and (
      (status = 'ready' and public.can_view_file(area, branch_id))
      or (status = 'ready' and area = 'receipt' and public.my_role() = 'student' and exists (
        select 1 from public.receipts r
        where r.file_id = files.id and r.student_id = public.current_user_id()
      ))
      or (status = 'ready' and area = 'content'
          and (created_by = public.current_user_id() or public.can_view_content_file(id)))
      or (status = 'ready' and area = 'submission'
          and (created_by = public.current_user_id() or public.can_view_submission_file(id)))
      or (status = 'ready' and area = 'announcement'
          and (created_by = public.current_user_id() or public.can_view_announcement_file(id)))
      or (status = 'pending' and created_by = public.current_user_id())
    )
  );

-- ---------------------------------------------------------------------
-- 4. Publishing
-- ---------------------------------------------------------------------

-- Marks a post published and tells its audience. Internal.
create or replace function public.publish_announcement(p_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.announcements;
  v_sent integer;
begin
  update public.announcements
  set status = 'published', published_at = now(), publish_at = null
  where id = p_id and status <> 'published'
  returning * into v_row;
  if not found then
    return 0;
  end if;
  perform public.notify(m.user_id, 'announcement', v_row.title, left(v_row.body, 200),
    jsonb_build_object('screen', '/' || m.role || '/announcements'), v_row.branch_id)
  from public.audience_members(v_row.branch_id, v_row.class_id, v_row.batch_id, v_row.audience_role) m;
  get diagnostics v_sent = row_count;
  return v_sent;
end;
$$;

revoke execute on function public.publish_announcement(uuid) from public, anon, authenticated;

-- pg_cron: publishes scheduled posts whose time has come.
create or replace function public.publish_due_announcements()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_count integer := 0;
begin
  for v_id in
    select a.id from public.announcements a
    where a.status = 'scheduled' and a.publish_at <= now() and a.deleted_at is null
    order by a.publish_at
    for update skip locked
  loop
    perform public.publish_announcement(v_id);
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

revoke execute on function public.publish_due_announcements() from public, anon, authenticated;

do $$
begin
  perform cron.schedule('publish-announcements', '* * * * *', 'select public.publish_due_announcements()');
end
$$;

-- ---------------------------------------------------------------------
-- 5. Write
-- ---------------------------------------------------------------------

-- Saves a post and does p_action:
--   'draft'    keep it (anyone who may post)
--   'submit'   teacher: send for approval (Admins are told)
--   'publish'  Admin: send now (also "edit then approve" a teacher's post)
--   'schedule' Admin: publish at p_publish_at (5 minutes to 60 days ahead)
-- p_id null makes a new post. Audience: p_branch (null = all branches,
-- SuperAdmin), p_class or p_batch (at most one), p_role. Teachers: one
-- of their batches, students only. Published posts cannot change.
create or replace function public.save_announcement(
  p_id uuid,
  p_branch uuid,
  p_class uuid,
  p_batch uuid,
  p_role text,
  p_title text,
  p_body text,
  p_file uuid,
  p_action text,
  p_publish_at timestamptz
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.current_user_id();
  v_role text := public.my_role();
  v_row public.announcements;
  v_branch uuid := p_branch;
  v_title text := btrim(coalesce(p_title, ''));
  v_body text := btrim(coalesce(p_body, ''));
  v_year uuid := (select y.id from public.academic_years y where y.is_current);
  v_status text;
begin
  if me is null or v_role not in ('super_admin', 'admin', 'teacher') then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_action is null or p_action not in ('draft', 'submit', 'publish', 'schedule')
     or (v_role = 'teacher' and p_action not in ('draft', 'submit'))
     or (v_role <> 'teacher' and p_action = 'submit') then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if length(v_title) not between 1 and 120 or length(v_body) not between 1 and 4000 then
    raise exception 'bad title or message' using errcode = '23514', hint = 'text';
  end if;
  if p_role is null or p_role not in ('everyone', 'students', 'teachers')
     or (p_class is not null and p_batch is not null) then
    raise exception 'bad audience' using errcode = '23514', hint = 'audience';
  end if;

  -- The batch or class decides the branch.
  if p_batch is not null then
    select b.branch_id into v_branch from public.batches b where b.id = p_batch and b.is_active;
  elsif p_class is not null then
    select c.branch_id into v_branch from public.classes c where c.id = p_class;
  end if;
  if (p_batch is not null or p_class is not null) and v_branch is null then
    raise exception 'bad audience' using errcode = '23514', hint = 'audience';
  end if;

  -- Who may address this audience.
  if v_role = 'teacher' then
    if p_batch is null or not (p_batch = any (public.my_batches())) or p_role <> 'students' then
      raise exception 'teachers post to one of their batches' using errcode = '23514', hint = 'audience';
    end if;
  elsif v_branch is null then
    if v_role <> 'super_admin' then
      raise exception 'not allowed' using errcode = '42501';
    end if;
  elsif not public.can_act('announcements', v_branch) then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  if p_action = 'schedule'
     and (p_publish_at is null or p_publish_at < now() + interval '5 minutes'
          or p_publish_at > now() + interval '60 days') then
    raise exception 'bad time' using errcode = '23514', hint = 'publish_at';
  end if;

  v_status := case p_action
    when 'draft' then 'draft'
    when 'submit' then 'pending'
    when 'schedule' then 'scheduled'
    else 'draft' -- 'publish' saves first, then publishes below
  end;

  if p_id is null then
    if p_file is not null then
      perform public.check_announcement_file(p_file);
    end if;
    insert into public.announcements (branch_id, class_id, batch_id, audience_role, academic_year_id,
                                      title, body, file_id, status, publish_at, created_by)
    values (v_branch, case when p_batch is null then p_class end, p_batch, p_role, v_year,
            v_title, v_body, p_file, v_status,
            case when v_status = 'scheduled' then p_publish_at end, me)
    returning * into v_row;
  else
    select * into v_row from public.announcements a where a.id = p_id and a.deleted_at is null for update;
    -- The author (not once published), or an Admin who may post to the
    -- post's branch (drafts, waiting, scheduled and rejected posts).
    if not found or v_row.status = 'published'
       or not (
         (v_row.created_by = me and (v_role <> 'teacher' or v_row.status in ('draft', 'pending', 'rejected')))
         or (v_role <> 'teacher'
             and (v_role = 'super_admin' or public.can_act('announcements', v_row.branch_id)))
       ) then
      raise exception 'not allowed' using errcode = '42501';
    end if;
    if p_file is not null and p_file is distinct from v_row.file_id then
      perform public.check_announcement_file(p_file);
    end if;
    if v_row.file_id is not null and p_file is distinct from v_row.file_id then
      update public.files set deleted_at = now() where id = v_row.file_id;
    end if;
    update public.announcements
    set branch_id = v_branch, class_id = case when p_batch is null then p_class end,
        batch_id = p_batch, audience_role = p_role, title = v_title, body = v_body,
        file_id = p_file, status = v_status,
        publish_at = case when v_status = 'scheduled' then p_publish_at end,
        reject_reason = null,
        decided_by = case when p_action = 'publish' and v_row.created_by <> me then me end,
        decided_at = case when p_action = 'publish' and v_row.created_by <> me then now() end
    where id = p_id
    returning * into v_row;
  end if;

  if p_action = 'publish' then
    perform public.publish_announcement(v_row.id);
  elsif p_action = 'submit' then
    perform public.notify(sb.user_id, 'announcement_pending',
      left('Waiting for approval: ' || v_title, 120),
      (select p.full_name from public.profiles p where p.id = me) || ' wrote a post for '
        || (select b.name from public.batches b where b.id = p_batch) || '.',
      jsonb_build_object('screen', '/staff/announcements?tab=approvals'), v_branch, false)
    from public.staff_branches sb
    join public.profiles p on p.id = sb.user_id and p.role = 'admin' and p.is_active
    join public.admin_permissions ap on ap.user_id = sb.user_id and ap.permission = 'announcements'
    where sb.branch_id = v_branch;
  end if;
  return v_row.id;
end;
$$;

-- An attachment the caller uploaded, ready and not used elsewhere.
create or replace function public.check_announcement_file(p_file uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.files f
    where f.id = p_file and f.area = 'announcement' and f.status = 'ready'
      and f.deleted_at is null and f.created_by = public.current_user_id()
  ) or exists (select 1 from public.announcements a where a.file_id = p_file) then
    raise exception 'file not found' using errcode = '23514', hint = 'file';
  end if;
end;
$$;

revoke execute on function public.check_announcement_file(uuid) from public, anon, authenticated;

-- An Admin approves a waiting post (it goes out now) or rejects it with
-- a reason (the teacher is told).
create or replace function public.decide_announcement(p_id uuid, p_approve boolean, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.announcements;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  select * into v_row from public.announcements a where a.id = p_id and a.deleted_at is null for update;
  if not found or v_row.branch_id is null or not public.can_act('announcements', v_row.branch_id) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if v_row.status <> 'pending' then
    raise exception 'already decided' using errcode = '23514', hint = 'decided';
  end if;
  if p_approve then
    update public.announcements
    set decided_by = public.current_user_id(), decided_at = now()
    where id = p_id;
    perform public.publish_announcement(p_id);
  else
    if v_reason is null or length(v_reason) not between 3 and 300 then
      raise exception 'reason required' using errcode = '23514', hint = 'reason_required';
    end if;
    update public.announcements
    set status = 'rejected', reject_reason = v_reason,
        decided_by = public.current_user_id(), decided_at = now()
    where id = p_id;
    perform public.notify(v_row.created_by, 'announcement_rejected',
      left('Not approved: ' || v_row.title, 120), v_reason,
      jsonb_build_object('screen', '/teacher/announcements'), v_row.branch_id, false);
  end if;
end;
$$;

-- Deletes a post (soft): its author before it is published; Admins who
-- may post to its branch at any time (a published post disappears from
-- feeds; notifications already sent stay).
create or replace function public.delete_announcement(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.announcements;
begin
  select * into v_row from public.announcements a where a.id = p_id and a.deleted_at is null for update;
  if not found or not (
    (v_row.created_by = public.current_user_id() and v_row.status <> 'published')
    or public.my_role() = 'super_admin'
    or (v_row.branch_id is not null and public.can_act('announcements', v_row.branch_id))
  ) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  update public.announcements set deleted_at = now() where id = p_id;
  if v_row.file_id is not null then
    update public.files set deleted_at = now() where id = v_row.file_id;
  end if;
end;
$$;

-- ---------------------------------------------------------------------
-- 6. Read
-- ---------------------------------------------------------------------

-- Posts the caller can read, newest first, with the audience in words'
-- parts (branch, class, batch names) and the author. p_status filters
-- (null = all the caller can read). Students and teachers only ever get
-- published posts plus, for teachers, their own.
create or replace function public.announcement_list(
  p_status text default null,
  p_branch uuid default null,
  p_limit integer default 100
)
returns table (
  id uuid,
  branch_id uuid,
  branch_name text,
  class_id uuid,
  class_name text,
  batch_id uuid,
  batch_name text,
  audience_role text,
  title text,
  body text,
  file_id uuid,
  file_name text,
  file_mime text,
  file_size integer,
  status text,
  publish_at timestamptz,
  published_at timestamptz,
  reject_reason text,
  author_id uuid,
  author_name text,
  created_at timestamptz,
  can_edit boolean,
  can_decide boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select a.id, a.branch_id, br.name, a.class_id, c.name, a.batch_id, b.name, a.audience_role,
         a.title, a.body, a.file_id, f.original_name, f.mime_type, f.size_bytes,
         a.status, a.publish_at, a.published_at, a.reject_reason, a.created_by, p.full_name,
         a.created_at,
         a.status <> 'published' and (
           (a.created_by = public.current_user_id()
            and (public.my_role() <> 'teacher' or a.status in ('draft', 'pending', 'rejected')))
           or public.my_role() = 'super_admin'
           or (public.my_role() = 'admin' and a.branch_id is not null
               and public.can_act('announcements', a.branch_id))),
         a.status = 'pending' and a.branch_id is not null
           and public.can_act('announcements', a.branch_id)
  from public.announcements a
  join public.profiles p on p.id = a.created_by
  left join public.branches br on br.id = a.branch_id
  left join public.classes c on c.id = a.class_id
  left join public.batches b on b.id = a.batch_id
  left join public.files f on f.id = a.file_id
  where a.deleted_at is null
    and (p_status is null or a.status = p_status)
    and (p_branch is null or a.branch_id = p_branch or a.branch_id is null)
    and public.can_read_announcement(a.status, a.created_by, a.branch_id, a.class_id, a.batch_id,
                                     a.audience_role)
  order by coalesce(a.published_at, a.publish_at, a.created_at) desc
  limit least(greatest(coalesce(p_limit, 100), 1), 500);
$$;

revoke execute on function public.save_announcement(uuid, uuid, uuid, uuid, text, text, text, uuid, text, timestamptz) from public, anon;
revoke execute on function public.decide_announcement(uuid, boolean, text) from public, anon;
revoke execute on function public.delete_announcement(uuid) from public, anon;
revoke execute on function public.announcement_list(text, uuid, integer) from public, anon;
grant execute on function public.save_announcement(uuid, uuid, uuid, uuid, text, text, text, uuid, text, timestamptz) to authenticated;
grant execute on function public.decide_announcement(uuid, boolean, text) to authenticated;
grant execute on function public.delete_announcement(uuid) to authenticated;
grant execute on function public.announcement_list(text, uuid, integer) to authenticated;
