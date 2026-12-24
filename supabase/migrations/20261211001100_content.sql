-- Unit 20a: notes, recordings and class notes. See context/specs/20-content.md.
--   * Content belongs to a batch and a subject. Teachers assigned to that
--     batch and subject (not ended) post it; so do Admins of the branch
--     with the Academics switch and the SuperAdmin. Students of the batch
--     read it. Same readers as the lecture (can_see_lecture).
--   * notes: a file (PDF, image, Word, PowerPoint, Excel; up to 10 MB)
--     with a title and an optional description.
--   * recordings: a YouTube video id only (unlisted video); the app
--     plays it embedded and never shows the link.
--   * class_notes: what was covered in one lecture: text and/or one file
--     (photo of the board). One per lecture; its teacher may write it.
--   * Written only by save_note, save_recording, save_class_note and
--     delete_content. Deleting is soft (deleted_at); past years are
--     read-only.

-- ---------------------------------------------------------------------
-- 1. Files learn area 'content'
-- ---------------------------------------------------------------------

alter table public.files drop constraint files_area_check;
alter table public.files add constraint files_area_check
  check (area in ('logo', 'org_logo', 'receipt', 'content'));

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
    else false
  end;
$$;

-- ---------------------------------------------------------------------
-- 2. Who may post
-- ---------------------------------------------------------------------

-- Academics Admins of the branch, the SuperAdmin, and teachers with an
-- assignment (current or upcoming) for this batch and subject.
create or replace function public.can_post_content(p_branch uuid, p_batch uuid, p_subject uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.can_act('academics', p_branch)
    or (
      public.my_role() = 'teacher'
      and exists (
        select 1 from public.teacher_assignments a
        where a.teacher_id = public.current_user_id()
          and a.batch_id = p_batch
          and a.subject_id = p_subject
          and coalesce(a.ends_on, 'infinity'::date) >= public.today_ist()
      )
    );
$$;

revoke execute on function public.can_post_content(uuid, uuid, uuid) from public, anon;
grant execute on function public.can_post_content(uuid, uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------
-- 3. Tables
-- ---------------------------------------------------------------------

create table public.notes (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references public.batches (id) on delete restrict,
  subject_id uuid not null references public.subjects (id) on delete restrict,
  -- Copied from the batch.
  branch_id uuid not null references public.branches (id) on delete restrict,
  academic_year_id uuid not null references public.academic_years (id) on delete restrict,
  title text not null check (length(btrim(title)) between 1 and 120),
  description text check (description is null or length(btrim(description)) between 1 and 2000),
  file_id uuid not null unique references public.files (id) on delete restrict,
  created_by uuid not null references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

comment on table public.notes is
  'Study material (one file) for a batch and subject. Written only by save_note() and delete_content().';

create table public.recordings (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references public.batches (id) on delete restrict,
  subject_id uuid not null references public.subjects (id) on delete restrict,
  branch_id uuid not null references public.branches (id) on delete restrict,
  academic_year_id uuid not null references public.academic_years (id) on delete restrict,
  -- Optional: the lecture this recording is of.
  lecture_id uuid references public.lectures (id) on delete set null,
  title text not null check (length(btrim(title)) between 1 and 120),
  -- An unlisted YouTube video; only the id is stored.
  youtube_id text not null check (youtube_id ~ '^[A-Za-z0-9_-]{11}$'),
  created_by uuid not null references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

comment on table public.recordings is
  'Lecture recordings as YouTube video ids. Written only by save_recording() and delete_content().';

create table public.class_notes (
  id uuid primary key default gen_random_uuid(),
  lecture_id uuid not null references public.lectures (id) on delete restrict,
  -- Copied from the lecture.
  batch_id uuid not null references public.batches (id) on delete restrict,
  subject_id uuid not null references public.subjects (id) on delete restrict,
  branch_id uuid not null references public.branches (id) on delete restrict,
  academic_year_id uuid not null references public.academic_years (id) on delete restrict,
  body text check (body is null or length(btrim(body)) between 1 and 4000),
  file_id uuid unique references public.files (id) on delete restrict,
  created_by uuid not null references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint class_notes_something_check check (body is not null or file_id is not null)
);

comment on table public.class_notes is
  'What was covered in one lecture (text and/or one file). Written only by save_class_note() and delete_content().';

-- One live class note per lecture.
create unique index class_notes_lecture_live_idx on public.class_notes (lecture_id)
  where deleted_at is null;

create index notes_batch_subject_idx on public.notes (batch_id, subject_id, created_at desc);
create index notes_subject_id_idx on public.notes (subject_id);
create index notes_branch_year_idx on public.notes (branch_id, academic_year_id);
create index notes_academic_year_id_idx on public.notes (academic_year_id);
create index notes_created_by_idx on public.notes (created_by);
create index recordings_batch_subject_idx on public.recordings (batch_id, subject_id, created_at desc);
create index recordings_subject_id_idx on public.recordings (subject_id);
create index recordings_branch_year_idx on public.recordings (branch_id, academic_year_id);
create index recordings_academic_year_id_idx on public.recordings (academic_year_id);
create index recordings_lecture_id_idx on public.recordings (lecture_id);
create index recordings_created_by_idx on public.recordings (created_by);
create index class_notes_batch_subject_idx on public.class_notes (batch_id, subject_id, created_at desc);
create index class_notes_subject_id_idx on public.class_notes (subject_id);
create index class_notes_branch_year_idx on public.class_notes (branch_id, academic_year_id);
create index class_notes_academic_year_id_idx on public.class_notes (academic_year_id);
create index class_notes_created_by_idx on public.class_notes (created_by);

do $$
declare
  t text;
begin
  foreach t in array array['notes', 'recordings', 'class_notes'] loop
    execute format('create trigger %1$s_set_updated_at before update on public.%1$s
      for each row execute function public.set_updated_at()', t);
    execute format('create trigger %1$s_10_scope before insert or update on public.%1$s
      for each row execute function public.set_batch_scope()', t);
    execute format('create trigger %1$s_30_past_year before insert or update or delete on public.%1$s
      for each row execute function public.guard_past_year()', t);
    execute format('create trigger %1$s_audit after insert or update or delete on public.%1$s
      for each row execute function public.audit_row()', t);
    execute format('alter table public.%1$s enable row level security', t);
    execute format('revoke all on table public.%1$s from anon, authenticated', t);
    execute format('grant select on table public.%1$s to authenticated', t);
    execute format('grant select, insert, update, delete on table public.%1$s to service_role', t);
    -- Same readers as the lecture: SuperAdmin, Admins of the branch, the
    -- author and teachers assigned to the batch and subject, students of
    -- the batch.
    execute format('create policy %1$s_select on public.%1$s
      for select to authenticated
      using (deleted_at is null
             and public.can_see_lecture(branch_id, batch_id, subject_id, created_by))', t);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------
-- 4. Files of content: readable by the readers of what they belong to
-- ---------------------------------------------------------------------

create or replace function public.can_view_content_file(p_file uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
      select 1 from public.notes n
      where n.file_id = p_file and n.deleted_at is null
        and public.can_see_lecture(n.branch_id, n.batch_id, n.subject_id, n.created_by)
    )
    or exists (
      select 1 from public.class_notes c
      where c.file_id = p_file and c.deleted_at is null
        and public.can_see_lecture(c.branch_id, c.batch_id, c.subject_id, c.created_by)
    );
$$;

revoke execute on function public.can_view_content_file(uuid) from public, anon;
grant execute on function public.can_view_content_file(uuid) to authenticated;

drop policy files_select on public.files;
create policy files_select on public.files
  for select to authenticated
  using (
    deleted_at is null
    and (
      (status = 'ready' and (
        public.can_view_file(area, branch_id)
        or (area = 'content'
            and (created_by = public.current_user_id() or public.can_view_content_file(id)))
      ))
      or (status = 'pending' and created_by = public.current_user_id())
    )
  );

-- A content file the caller uploaded to this branch, ready and not yet
-- attached to anything. Raises otherwise.
create or replace function public.check_content_file(p_file uuid, p_branch uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.files f
    where f.id = p_file and f.area = 'content' and f.status = 'ready'
      and f.deleted_at is null and f.branch_id = p_branch
      and f.created_by = public.current_user_id()
  ) then
    raise exception 'file not found' using errcode = '23514', hint = 'file';
  end if;
  if exists (select 1 from public.notes n where n.file_id = p_file)
     or exists (select 1 from public.class_notes c where c.file_id = p_file) then
    raise exception 'file already used' using errcode = '23514', hint = 'file';
  end if;
end;
$$;

revoke execute on function public.check_content_file(uuid, uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 5. Write
-- ---------------------------------------------------------------------

-- Checks the batch studies the subject and the caller may post there.
-- Returns the batch's branch.
create or replace function public.content_target(p_batch uuid, p_subject uuid)
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_branch uuid;
begin
  select bs.branch_id into v_branch
  from public.batch_subjects bs
  where bs.batch_id = p_batch and bs.subject_id = p_subject;
  if v_branch is null or not public.can_post_content(v_branch, p_batch, p_subject) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return v_branch;
end;
$$;

revoke execute on function public.content_target(uuid, uuid) from public, anon, authenticated;

-- The author (while still allowed to post there) or an Academics Admin
-- may change or delete.
create or replace function public.can_edit_content(
  p_branch uuid, p_batch uuid, p_subject uuid, p_author uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.can_act('academics', p_branch)
    or (p_author = public.current_user_id()
        and public.can_post_content(p_branch, p_batch, p_subject));
$$;

revoke execute on function public.can_edit_content(uuid, uuid, uuid, uuid) from public, anon;
grant execute on function public.can_edit_content(uuid, uuid, uuid, uuid) to authenticated;

-- Adds a note (p_id null) or changes one. A changed file replaces the
-- old one, which is soft-deleted. Batch and subject do not change.
create or replace function public.save_note(
  p_id uuid,
  p_batch uuid,
  p_subject uuid,
  p_title text,
  p_description text,
  p_file uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_note public.notes;
  v_branch uuid;
  v_title text := btrim(coalesce(p_title, ''));
  v_desc text := nullif(btrim(coalesce(p_description, '')), '');
begin
  if public.current_user_id() is null then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if length(v_title) not between 1 and 120 or length(coalesce(v_desc, '')) > 2000 then
    raise exception 'bad title or description' using errcode = '23514', hint = 'text';
  end if;

  if p_id is null then
    v_branch := public.content_target(p_batch, p_subject);
    perform public.check_content_file(p_file, v_branch);
    insert into public.notes (batch_id, subject_id, title, description, file_id, created_by)
    values (p_batch, p_subject, v_title, v_desc, p_file, public.current_user_id())
    returning * into v_note;
    return v_note.id;
  end if;

  select * into v_note from public.notes n where n.id = p_id and n.deleted_at is null for update;
  if not found
     or not public.can_edit_content(v_note.branch_id, v_note.batch_id, v_note.subject_id, v_note.created_by) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_file is distinct from v_note.file_id then
    perform public.check_content_file(p_file, v_note.branch_id);
    update public.files set deleted_at = now() where id = v_note.file_id;
  end if;
  update public.notes
  set title = v_title, description = v_desc, file_id = p_file
  where id = p_id;
  return p_id;
end;
$$;

-- The id of a YouTube video from a watch, short, embed or youtu.be link,
-- or the id itself. Null when it is none of these.
create or replace function public.youtube_id_of(p_link text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when btrim(p_link) ~ '^[A-Za-z0-9_-]{11}$' then btrim(p_link)
    else substring(btrim(p_link) from
      '^(?:https?://)?(?:www\.|m\.)?(?:youtube\.com/(?:watch\?(?:.*&)?v=|embed/|shorts/|live/)|youtu\.be/)([A-Za-z0-9_-]{11})(?:[?&#/].*)?$')
  end;
$$;

grant execute on function public.youtube_id_of(text) to authenticated;

-- Adds a recording (p_id null) or changes one. p_link is a YouTube link
-- or id. p_lecture (optional) must be a lecture of the same batch and
-- subject.
create or replace function public.save_recording(
  p_id uuid,
  p_batch uuid,
  p_subject uuid,
  p_lecture uuid,
  p_title text,
  p_link text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rec public.recordings;
  v_title text := btrim(coalesce(p_title, ''));
  v_video text := public.youtube_id_of(coalesce(p_link, ''));
begin
  if public.current_user_id() is null then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if length(v_title) not between 1 and 120 then
    raise exception 'bad title' using errcode = '23514', hint = 'text';
  end if;
  if v_video is null then
    raise exception 'not a YouTube link' using errcode = '23514', hint = 'youtube';
  end if;

  if p_id is null then
    perform public.content_target(p_batch, p_subject);
  else
    select * into v_rec from public.recordings r where r.id = p_id and r.deleted_at is null for update;
    if not found
       or not public.can_edit_content(v_rec.branch_id, v_rec.batch_id, v_rec.subject_id, v_rec.created_by) then
      raise exception 'not allowed' using errcode = '42501';
    end if;
  end if;

  if p_lecture is not null and not exists (
    select 1 from public.lectures l
    where l.id = p_lecture
      and l.batch_id = coalesce(v_rec.batch_id, p_batch)
      and l.subject_id = coalesce(v_rec.subject_id, p_subject)
  ) then
    raise exception 'lecture not found' using errcode = '23514', hint = 'lecture';
  end if;

  if p_id is null then
    insert into public.recordings (batch_id, subject_id, lecture_id, title, youtube_id, created_by)
    values (p_batch, p_subject, p_lecture, v_title, v_video, public.current_user_id())
    returning * into v_rec;
    return v_rec.id;
  end if;
  update public.recordings
  set title = v_title, youtube_id = v_video, lecture_id = p_lecture
  where id = p_id;
  return p_id;
end;
$$;

-- Writes the class note of a lecture (adds it or changes the live one).
-- The lecture must have started and not be cancelled. Its teacher, or
-- anyone who may post for its batch and subject, may write it.
create or replace function public.save_class_note(
  p_lecture uuid,
  p_body text,
  p_file uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lecture public.lectures;
  v_note public.class_notes;
  v_body text := nullif(btrim(coalesce(p_body, '')), '');
begin
  if public.current_user_id() is null then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select * into v_lecture from public.lectures l where l.id = p_lecture;
  if not found
     or not (v_lecture.teacher_id = public.current_user_id()
             or public.can_post_content(v_lecture.branch_id, v_lecture.batch_id, v_lecture.subject_id)) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if v_lecture.status = 'cancelled' or v_lecture.starts_at > now() then
    raise exception 'lecture not started' using errcode = '23514', hint = 'lecture';
  end if;
  if length(coalesce(v_body, '')) > 4000 or (v_body is null and p_file is null) then
    raise exception 'write something or add a file' using errcode = '23514', hint = 'text';
  end if;

  select * into v_note from public.class_notes c
  where c.lecture_id = p_lecture and c.deleted_at is null
  for update;

  if p_file is not null and p_file is distinct from v_note.file_id then
    perform public.check_content_file(p_file, v_lecture.branch_id);
  end if;

  if v_note.id is null then
    insert into public.class_notes (lecture_id, batch_id, subject_id, body, file_id, created_by)
    values (p_lecture, v_lecture.batch_id, v_lecture.subject_id, v_body, p_file, public.current_user_id())
    returning * into v_note;
    return v_note.id;
  end if;

  if v_note.file_id is not null and p_file is distinct from v_note.file_id then
    update public.files set deleted_at = now() where id = v_note.file_id;
  end if;
  update public.class_notes set body = v_body, file_id = p_file where id = v_note.id;
  return v_note.id;
end;
$$;

-- Soft-deletes a note, recording or class note, and its file.
create or replace function public.delete_content(p_kind text, p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
begin
  if p_kind is null or p_kind not in ('note', 'recording', 'class_note') then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_kind = 'note' then
    select n.branch_id, n.batch_id, n.subject_id, n.created_by, n.file_id, null::uuid as lecture_teacher
    into r from public.notes n where n.id = p_id and n.deleted_at is null;
  elsif p_kind = 'recording' then
    select x.branch_id, x.batch_id, x.subject_id, x.created_by, null::uuid as file_id, null::uuid as lecture_teacher
    into r from public.recordings x where x.id = p_id and x.deleted_at is null;
  elsif p_kind = 'class_note' then
    select c.branch_id, c.batch_id, c.subject_id, c.created_by, c.file_id, l.teacher_id as lecture_teacher
    into r from public.class_notes c join public.lectures l on l.id = c.lecture_id
    where c.id = p_id and c.deleted_at is null;
  end if;

  if not found
     or not (public.can_edit_content(r.branch_id, r.batch_id, r.subject_id, r.created_by)
             or (p_kind = 'class_note' and r.lecture_teacher = public.current_user_id())) then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  if p_kind = 'note' then
    update public.notes set deleted_at = now() where id = p_id;
  elsif p_kind = 'recording' then
    update public.recordings set deleted_at = now() where id = p_id;
  else
    update public.class_notes set deleted_at = now() where id = p_id;
  end if;
  if r.file_id is not null then
    update public.files set deleted_at = now() where id = r.file_id;
  end if;
end;
$$;

-- ---------------------------------------------------------------------
-- 6. Read
-- ---------------------------------------------------------------------

-- The batch-and-subject pairs the caller sees content for, with counts.
--   student: the subjects of their batch;
--   teacher: their assignments that have not ended;
--   Admin and SuperAdmin: the subjects of every batch of p_branch in
--   p_year (default the current year).
create or replace function public.content_subjects(p_branch uuid default null, p_year uuid default null)
returns table (
  batch_id uuid,
  batch_name text,
  subject_id uuid,
  subject_name text,
  notes integer,
  recordings integer,
  class_notes integer,
  last_posted_at timestamptz,
  can_post boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  with pairs as (
    select bs.batch_id, bs.subject_id, bs.branch_id
    from public.batch_subjects bs
    where (public.my_role() = 'student' and bs.batch_id = any (public.my_batches()))
       or (public.my_role() in ('admin', 'super_admin')
           and bs.branch_id = p_branch
           and (public.my_role() = 'super_admin' or p_branch = any (public.my_branches()))
           and bs.academic_year_id = coalesce(
             p_year, (select y.id from public.academic_years y where y.is_current)))
    union
    select a.batch_id, a.subject_id, a.branch_id
    from public.teacher_assignments a
    where public.my_role() = 'teacher'
      and a.teacher_id = public.current_user_id()
      and coalesce(a.ends_on, 'infinity'::date) >= public.today_ist()
  )
  select p.batch_id, b.name, p.subject_id, s.name,
    (select count(*)::int from public.notes n
     where n.batch_id = p.batch_id and n.subject_id = p.subject_id and n.deleted_at is null),
    (select count(*)::int from public.recordings r
     where r.batch_id = p.batch_id and r.subject_id = p.subject_id and r.deleted_at is null),
    (select count(*)::int from public.class_notes c
     where c.batch_id = p.batch_id and c.subject_id = p.subject_id and c.deleted_at is null),
    (select max(t.at) from (
       select max(n.created_at) as at from public.notes n
       where n.batch_id = p.batch_id and n.subject_id = p.subject_id and n.deleted_at is null
       union all
       select max(r.created_at) from public.recordings r
       where r.batch_id = p.batch_id and r.subject_id = p.subject_id and r.deleted_at is null
       union all
       select max(c.created_at) from public.class_notes c
       where c.batch_id = p.batch_id and c.subject_id = p.subject_id and c.deleted_at is null
     ) t),
    public.can_post_content(p.branch_id, p.batch_id, p.subject_id)
  from pairs p
  join public.batches b on b.id = p.batch_id
  join public.subjects s on s.id = p.subject_id
  order by b.name, s.name;
$$;

-- Everything posted for one batch and subject, newest first, when the
-- caller may read it. Author names come along (students cannot read
-- staff profiles).
create or replace function public.content_list(p_batch uuid, p_subject uuid)
returns table (
  kind text,
  id uuid,
  title text,
  body text,
  youtube_id text,
  file_id uuid,
  file_name text,
  file_mime text,
  file_size integer,
  lecture_id uuid,
  lecture_starts_at timestamptz,
  author_name text,
  created_at timestamptz,
  updated_at timestamptz,
  can_edit boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  with target as (
    select bs.branch_id from public.batch_subjects bs
    where bs.batch_id = p_batch and bs.subject_id = p_subject
  ),
  items as (
    select 'note'::text as kind, n.id, n.title, n.description as body, null::text as youtube_id,
           n.file_id, null::uuid as lecture_id, n.created_by, n.created_at, n.updated_at,
           n.branch_id, n.batch_id, n.subject_id, null::uuid as lecture_teacher
    from public.notes n
    where n.batch_id = p_batch and n.subject_id = p_subject and n.deleted_at is null
    union all
    select 'recording', r.id, r.title, null, r.youtube_id, null, r.lecture_id, r.created_by,
           r.created_at, r.updated_at, r.branch_id, r.batch_id, r.subject_id, null
    from public.recordings r
    where r.batch_id = p_batch and r.subject_id = p_subject and r.deleted_at is null
    union all
    select 'class_note', c.id, null, c.body, null, c.file_id, c.lecture_id, c.created_by,
           c.created_at, c.updated_at, c.branch_id, c.batch_id, c.subject_id, l.teacher_id
    from public.class_notes c
    join public.lectures l on l.id = c.lecture_id
    where c.batch_id = p_batch and c.subject_id = p_subject and c.deleted_at is null
  )
  select i.kind, i.id, i.title, i.body, i.youtube_id, i.file_id,
         f.original_name, f.mime_type, f.size_bytes,
         i.lecture_id, l.starts_at, p.full_name, i.created_at, i.updated_at,
         public.can_edit_content(i.branch_id, i.batch_id, i.subject_id, i.created_by)
           or (i.kind = 'class_note' and i.lecture_teacher = public.current_user_id())
  from items i
  left join public.files f on f.id = i.file_id
  left join public.lectures l on l.id = i.lecture_id
  join public.profiles p on p.id = i.created_by
  where exists (select 1 from target)
    and public.can_see_lecture(i.branch_id, i.batch_id, i.subject_id, i.created_by)
  order by coalesce(l.starts_at, i.created_at) desc, i.created_at desc;
$$;

revoke execute on function public.save_note(uuid, uuid, uuid, text, text, uuid) from public, anon;
revoke execute on function public.save_recording(uuid, uuid, uuid, uuid, text, text) from public, anon;
revoke execute on function public.save_class_note(uuid, text, uuid) from public, anon;
revoke execute on function public.delete_content(text, uuid) from public, anon;
revoke execute on function public.content_subjects(uuid, uuid) from public, anon;
revoke execute on function public.content_list(uuid, uuid) from public, anon;
grant execute on function public.save_note(uuid, uuid, uuid, text, text, uuid) to authenticated;
grant execute on function public.save_recording(uuid, uuid, uuid, uuid, text, text) to authenticated;
grant execute on function public.save_class_note(uuid, text, uuid) to authenticated;
grant execute on function public.delete_content(text, uuid) to authenticated;
grant execute on function public.content_subjects(uuid, uuid) to authenticated;
grant execute on function public.content_list(uuid, uuid) to authenticated;
