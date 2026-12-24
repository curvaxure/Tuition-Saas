-- Profile photo and "My profile" (owner request 2026-12-14): every
-- signed-in person (SuperAdmin, Admin, teacher, student) can add, change or
-- remove their own photo; without one the app shows the default (initials).
-- They read their own details; changes go through an Admin.
-- Who sees a photo: the person, the SuperAdmin, and Admins and teachers of
-- a branch the person belongs to (the people who already see their name).

alter table public.files drop constraint files_area_check;
alter table public.files add constraint files_area_check
  check (area in ('logo', 'org_logo', 'receipt', 'content', 'submission', 'announcement',
                  'report_card', 'doubt', 'avatar'));

-- Profile photos belong to no branch, like the organisation logo.
alter table public.files drop constraint files_org_logo_branch_check;
alter table public.files add constraint files_org_logo_branch_check
  check ((area in ('org_logo', 'avatar')) = (branch_id is null));

alter table public.profiles
  add column avatar_file_id uuid references public.files (id) on delete set null;
comment on column public.profiles.avatar_file_id is
  'Profile photo (files area avatar); null shows the default. Set only by set_my_avatar().';

-- Whether the caller may see this profile photo.
create or replace function public.can_see_avatar(p_file uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
  select exists (
    select 1 from public.profiles p
    where p.avatar_file_id = p_file and p.anonymised_at is null
      and (
        p.id = public.current_user_id()
        or public.my_role() = 'super_admin'
        or (public.my_role() in ('admin', 'teacher') and (
          exists (select 1 from public.students s
                  where s.id = p.id and s.branch_id = any (public.my_branches()))
          or exists (select 1 from public.staff_branches sb
                     where sb.user_id = p.id and sb.branch_id = any (public.my_branches()))))
      )
  )
  ), false);
$$;

revoke execute on function public.can_see_avatar(uuid) from public, anon;
grant execute on function public.can_see_avatar(uuid) to authenticated;

-- can_upload_file: from 20261214000100_gate_fail_closed.sql, plus avatars.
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
    else false
  end
  ), false);
$$;

-- begin_upload: from 20261214000100_gate_fail_closed.sql; avatars are
-- images with no branch, at people/avatar/{id}.{ext}.
create or replace function public.begin_upload(
  p_area text,
  p_branch uuid,
  p_mime text,
  p_size integer,
  p_name text
)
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
  if p_area not in ('org_logo', 'avatar')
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
  key := case when p_area = 'org_logo' then 'org/logo/'
              when p_area = 'avatar' then 'people/avatar/'
              else p_branch::text || '/' || p_area || '/' end
         || new_id::text || '.' || ext;

  insert into public.files (id, branch_id, area, object_key, mime_type, size_bytes,
                            original_name, created_by)
  values (new_id, case when p_area in ('org_logo', 'avatar') then null else p_branch end, p_area, key,
          p_mime, p_size, btrim(p_name), me);

  return query select new_id, key;
end;
$$;

-- files_select: the whole policy (latest: 20261213000600_doubt_forum) plus avatars.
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
      or (status = 'ready' and area = 'report_card'
          and exists (select 1 from public.report_cards rc where rc.file_id = files.id))
      or (status = 'ready' and area = 'doubt'
          and (created_by = public.current_user_id() or public.can_view_doubt_file(id)))
      or (status = 'ready' and area = 'avatar'
          and (created_by = public.current_user_id() or public.can_see_avatar(id)))
      or (status = 'pending' and created_by = public.current_user_id())
    )
  );

-- Sets (or with null removes) the caller's photo; the old one is deleted.
create or replace function public.set_my_avatar(p_file uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.current_user_id();
  v_old uuid;
begin
  if me is null or public.my_role() is null then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_file is not null and not exists (
    select 1 from public.files f
    where f.id = p_file and f.area = 'avatar' and f.status = 'ready' and f.deleted_at is null
      and f.created_by = me and f.mime_type in ('image/jpeg', 'image/png', 'image/webp')
  ) then
    raise exception 'file not found' using errcode = '23514', hint = 'file';
  end if;
  select p.avatar_file_id into v_old from public.profiles p where p.id = me for update;
  update public.profiles set avatar_file_id = p_file where id = me;
  if v_old is not null and v_old is distinct from p_file then
    update public.files set deleted_at = now() where id = v_old;
  end if;
end;
$$;

revoke execute on function public.set_my_avatar(uuid) from public, anon;
grant execute on function public.set_my_avatar(uuid) to authenticated;

-- The caller's own details, read-only, for the profile screen.
create or replace function public.my_profile()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', p.id,
    'role', p.role,
    'username', p.username,
    'full_name', p.full_name,
    'contact_phone', p.contact_phone,
    'contact_email', p.contact_email,
    'avatar_file_id', p.avatar_file_id,
    'branches', coalesce((
      select jsonb_agg(b.name order by b.name) from public.branches b
      where b.id in (select sb.branch_id from public.staff_branches sb where sb.user_id = p.id
                     union select s.branch_id from public.students s where s.id = p.id)), '[]'::jsonb),
    'student', (
      select jsonb_build_object(
        'admission_no', s.admission_no,
        'admitted_on', s.admitted_on,
        'date_of_birth', s.date_of_birth,
        'school_name', s.school_name,
        'student_phone', s.student_phone,
        'parent_name', s.parent_name,
        'parent_phone', s.parent_phone,
        'parent_email', s.parent_email,
        'address', s.address,
        'batch', (
          select c.name || ' · ' || bt.name
          from public.enrolments e
          join public.batches bt on bt.id = e.batch_id
          join public.classes c on c.id = bt.class_id
          where e.student_id = s.id and e.status = 'active'
          limit 1))
      from public.students s where s.id = p.id),
    'subjects', case when p.role = 'teacher' then coalesce((
      select jsonb_agg(distinct sj.name) from public.teacher_subjects ts
      join public.subjects sj on sj.id = ts.subject_id
      where ts.teacher_id = p.id), '[]'::jsonb) end,
    'permissions', case when p.role = 'admin' then coalesce((
      select jsonb_agg(ap.permission order by ap.permission) from public.admin_permissions ap
      where ap.user_id = p.id), '[]'::jsonb) end
  )
  from public.profiles p
  where p.id = public.current_user_id() and p.deleted_at is null
    and public.my_account_role() is not null;
$$;

revoke execute on function public.my_profile() from public, anon;
grant execute on function public.my_profile() to authenticated;

-- An anonymised or deleted person keeps no photo.
create or replace function public.drop_avatar_when_gone()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.avatar_file_id is not null
     and ((new.anonymised_at is not null and old.anonymised_at is null)
          or (new.deleted_at is not null and old.deleted_at is null)) then
    update public.files set deleted_at = now() where id = new.avatar_file_id;
    new.avatar_file_id := null;
  end if;
  return new;
end;
$$;

revoke execute on function public.drop_avatar_when_gone() from public, anon, authenticated;

create trigger profiles_drop_avatar before update on public.profiles
  for each row execute function public.drop_avatar_when_gone();
