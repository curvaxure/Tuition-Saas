-- Unit 09a: files on R2.
-- Postgres keeps only the object key, type, size and owner; the bytes are
-- in the private R2 bucket. The sign-file-url Edge Function issues
-- 10-minute signed links after the checks below:
--   upload: begin_upload() as the caller (permission, type, size, rate
--           limit) inserts a pending row; finish_upload() (service role
--           only, after the function has checked the object in R2) marks
--           it ready with the real size.
--   view:   the caller must be able to select the row (files_select).
-- Areas: only 'logo' now; later units add theirs here and in
-- can_upload_file() / can_view_file().

-- ---------------------------------------------------------------------
-- 1. Table
-- ---------------------------------------------------------------------

create table public.files (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references public.branches (id) on delete restrict,
  -- Null for files not tied to a year (logos).
  academic_year_id uuid references public.academic_years (id) on delete restrict,
  area text not null check (area in ('logo')),
  object_key text not null unique check (length(object_key) between 1 and 300),
  mime_type text not null check (mime_type in (
    'application/pdf', 'image/jpeg', 'image/png', 'image/webp',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  )),
  -- Declared at upload; replaced by the real size when confirmed.
  size_bytes integer not null check (size_bytes between 1 and 10485760),
  -- The name shown to people and used for downloads; never part of the key.
  original_name text not null check (length(btrim(original_name)) between 1 and 200),
  status text not null default 'pending' check (status in ('pending', 'ready')),
  created_by uuid not null default auth.uid() references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

comment on table public.files is
  'Metadata of files in the private R2 bucket. Written only by begin_upload, finish_upload and the feature functions that attach files; read through the select policy.';

create index files_branch_area_idx on public.files (branch_id, area);
create index files_created_by_idx on public.files (created_by, created_at desc);

create trigger files_set_updated_at before update on public.files
  for each row execute function public.set_updated_at();
create trigger files_10_keep_branch before update on public.files
  for each row execute function public.keep_branch();
create trigger files_audit after insert or update or delete on public.files
  for each row execute function public.audit_row();

alter table public.files enable row level security;

-- ---------------------------------------------------------------------
-- 2. Who may upload and view, per area
-- ---------------------------------------------------------------------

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
    else false
  end;
$$;

create or replace function public.can_view_file(p_area text, p_branch uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case p_area
    when 'logo' then public.my_role() = 'super_admin' or public.is_staff_of(p_branch)
    else false
  end;
$$;

revoke execute on function public.can_upload_file(text, uuid) from public, anon;
revoke execute on function public.can_view_file(text, uuid) from public, anon;
grant execute on function public.can_upload_file(text, uuid) to authenticated;
grant execute on function public.can_view_file(text, uuid) to authenticated;

-- Ready files the caller may see; their own pending uploads too.
create policy files_select on public.files
  for select to authenticated
  using (
    deleted_at is null
    and (
      (status = 'ready' and public.can_view_file(area, branch_id))
      or (status = 'pending' and created_by = public.current_user_id())
    )
  );

revoke all on table public.files from anon;
grant select on table public.files to authenticated;
grant select, insert, update, delete on table public.files to service_role;

-- ---------------------------------------------------------------------
-- 3. Upload
-- ---------------------------------------------------------------------

-- Extension for an allowed type; null for anything else.
create or replace function public.file_extension(p_mime text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case p_mime
    when 'application/pdf' then 'pdf'
    when 'image/jpeg' then 'jpg'
    when 'image/png' then 'png'
    when 'image/webp' then 'webp'
    when 'application/msword' then 'doc'
    when 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' then 'docx'
    when 'application/vnd.ms-powerpoint' then 'ppt'
    when 'application/vnd.openxmlformats-officedocument.presentationml.presentation' then 'pptx'
    when 'application/vnd.ms-excel' then 'xls'
    when 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' then 'xlsx'
  end;
$$;

-- Starts an upload: checks, then a pending row with a new object key.
-- Errors: 42501 not allowed, 23514 bad type, size or name,
-- P0429 more than 30 uploads started in the last hour.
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
  if me is null or not public.can_upload_file(p_area, p_branch) then
    raise exception 'not allowed to upload here' using errcode = '42501';
  end if;
  if not exists (select 1 from public.branches b where b.id = p_branch and b.is_active) then
    raise exception 'branch not found' using errcode = '42501';
  end if;
  if ext is null
     or (p_area = 'logo' and p_mime not in ('image/jpeg', 'image/png', 'image/webp')) then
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
  key := p_branch::text || '/' || p_area || '/' || new_id::text || '.' || ext;

  insert into public.files (id, branch_id, area, object_key, mime_type, size_bytes,
                            original_name, created_by)
  values (new_id, p_branch, p_area, key, p_mime, p_size, btrim(p_name), me);

  return query select new_id, key;
end;
$$;

-- Marks an upload ready with the size R2 reports. Service role only: the
-- Edge Function calls it after checking the object, so nobody can claim
-- an upload without the bytes being there.
create or replace function public.finish_upload(p_file uuid, p_user uuid, p_size integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.files f
     set status = 'ready', size_bytes = p_size
   where f.id = p_file and f.created_by = p_user
     and f.status = 'pending' and f.deleted_at is null;
  if not found then
    raise exception 'pending upload not found' using errcode = 'P0002';
  end if;
end;
$$;

revoke execute on function public.begin_upload(text, uuid, text, integer, text) from public, anon;
grant execute on function public.begin_upload(text, uuid, text, integer, text) to authenticated;
revoke execute on function public.finish_upload(uuid, uuid, integer) from public, anon, authenticated;
grant execute on function public.finish_upload(uuid, uuid, integer) to service_role;

-- ---------------------------------------------------------------------
-- 4. Branch logo
-- ---------------------------------------------------------------------

alter table public.branding
  add column logo_file_id uuid references public.files (id) on delete set null;

-- Sets (or with null removes) a branch's logo. The old logo file row is
-- soft-deleted. SuperAdmin only, like the other branding writes.
create or replace function public.set_branch_logo(p_branch uuid, p_file uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  old_file uuid;
  new_key text;
begin
  if public.my_role() is distinct from 'super_admin' then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if not exists (select 1 from public.branches b where b.id = p_branch) then
    raise exception 'branch not found' using errcode = 'P0002';
  end if;
  if p_file is not null then
    select f.object_key into new_key from public.files f
     where f.id = p_file and f.branch_id = p_branch and f.area = 'logo'
       and f.status = 'ready' and f.deleted_at is null;
    if new_key is null then
      raise exception 'logo file not found' using errcode = 'P0002';
    end if;
  end if;

  select br.logo_file_id into old_file from public.branding br where br.branch_id = p_branch;

  insert into public.branding (branch_id, logo_file_id, logo_key)
  values (p_branch, p_file, new_key)
  on conflict (branch_id) do update
    set logo_file_id = excluded.logo_file_id, logo_key = excluded.logo_key;

  if old_file is not null and old_file is distinct from p_file then
    update public.files set deleted_at = now() where id = old_file;
  end if;
end;
$$;

revoke execute on function public.set_branch_logo(uuid, uuid) from public, anon;
grant execute on function public.set_branch_logo(uuid, uuid) to authenticated;
