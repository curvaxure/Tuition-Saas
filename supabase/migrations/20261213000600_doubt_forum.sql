-- Unit 33a: doubt forum. See context/specs/33-doubt-forum.md.
--   * Per batch and subject. Students of the batch ask (text, optional
--     photo or PDF) and read their class's doubts; the subject's assigned
--     teachers and Academics Admins answer; the student who asked can add
--     to their own doubt. Academics Admins hide (and unhide) a doubt or a
--     reply, with a reason. The student who asked can delete their doubt
--     until someone else has replied.
--   * Teachers are told of a new doubt, the student of each answer
--     (inbox and push, no email).
--   * Flag doubtForum. Written only by the functions below. Past years
--     are read-only.

create or replace function public.require_doubt_forum()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.feature_on('doubtForum') then
    raise exception 'The doubt forum is switched off' using errcode = '42501', hint = 'feature_off';
  end if;
end;
$$;
revoke execute on function public.require_doubt_forum() from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 1. Tables
-- ---------------------------------------------------------------------

create table public.doubts (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references public.batches (id) on delete restrict,
  subject_id uuid not null references public.subjects (id) on delete restrict,
  -- Copied from the batch.
  branch_id uuid not null references public.branches (id) on delete restrict,
  academic_year_id uuid not null references public.academic_years (id) on delete restrict,
  student_id uuid not null references public.students (id) on delete restrict,
  body text not null check (length(btrim(body)) between 1 and 2000),
  file_id uuid unique references public.files (id) on delete restrict,
  -- First answer by a teacher or Admin.
  answered_at timestamptz,
  last_reply_at timestamptz,
  hidden_at timestamptz,
  hidden_by uuid references public.profiles (id) on delete set null,
  hidden_reason text check (hidden_reason is null or length(btrim(hidden_reason)) between 3 and 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint doubts_hidden_check check ((hidden_at is null) = (hidden_reason is null))
);

comment on table public.doubts is
  'A student''s question in a batch and subject. Written only by ask_doubt(), hide_doubt() and delete_doubt().';

create table public.doubt_replies (
  id uuid primary key default gen_random_uuid(),
  doubt_id uuid not null references public.doubts (id) on delete cascade,
  -- Copied from the doubt (for scope and the past-year guard).
  batch_id uuid not null references public.batches (id) on delete restrict,
  branch_id uuid not null references public.branches (id) on delete restrict,
  academic_year_id uuid not null references public.academic_years (id) on delete restrict,
  author_id uuid not null references public.profiles (id) on delete restrict,
  body text not null check (length(btrim(body)) between 1 and 2000),
  file_id uuid unique references public.files (id) on delete restrict,
  hidden_at timestamptz,
  hidden_by uuid references public.profiles (id) on delete set null,
  hidden_reason text check (hidden_reason is null or length(btrim(hidden_reason)) between 3 and 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint doubt_replies_hidden_check check ((hidden_at is null) = (hidden_reason is null))
);

comment on table public.doubt_replies is
  'An answer to a doubt (teacher or Admin) or a follow-up by the student who asked. Written only by reply_doubt() and hide_doubt_reply().';

create index doubts_batch_subject_idx on public.doubts (batch_id, subject_id, created_at desc);
create index doubts_subject_id_idx on public.doubts (subject_id);
create index doubts_student_id_idx on public.doubts (student_id);
create index doubts_branch_year_idx on public.doubts (branch_id, academic_year_id);
create index doubts_academic_year_id_idx on public.doubts (academic_year_id);
create index doubts_hidden_by_idx on public.doubts (hidden_by);
create index doubt_replies_doubt_idx on public.doubt_replies (doubt_id, created_at);
create index doubt_replies_batch_id_idx on public.doubt_replies (batch_id);
create index doubt_replies_branch_year_idx on public.doubt_replies (branch_id, academic_year_id);
create index doubt_replies_academic_year_id_idx on public.doubt_replies (academic_year_id);
create index doubt_replies_author_id_idx on public.doubt_replies (author_id);
create index doubt_replies_hidden_by_idx on public.doubt_replies (hidden_by);

create trigger doubts_set_updated_at before update on public.doubts
  for each row execute function public.set_updated_at();
create trigger doubts_10_scope before insert or update on public.doubts
  for each row execute function public.set_batch_scope();
create trigger doubts_30_past_year before insert or update or delete on public.doubts
  for each row execute function public.guard_past_year();
create trigger doubts_audit after insert or update or delete on public.doubts
  for each row execute function public.audit_row();

create trigger doubt_replies_set_updated_at before update on public.doubt_replies
  for each row execute function public.set_updated_at();
create trigger doubt_replies_10_scope before insert or update on public.doubt_replies
  for each row execute function public.set_batch_scope();
create trigger doubt_replies_30_past_year before insert or update or delete on public.doubt_replies
  for each row execute function public.guard_past_year();
create trigger doubt_replies_audit after insert or update or delete on public.doubt_replies
  for each row execute function public.audit_row();

alter table public.doubts enable row level security;
alter table public.doubt_replies enable row level security;
revoke all on table public.doubts, public.doubt_replies from anon, authenticated;
grant select on table public.doubts, public.doubt_replies to authenticated;
grant select, insert, update, delete on table public.doubts, public.doubt_replies to service_role;

-- Staff who can read the subject; students of the batch. A hidden doubt
-- is left only to staff and the student who asked.
create or replace function public.can_see_doubt(p_doubt uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.feature_on('doubtForum') and exists (
    select 1 from public.doubts d
    where d.id = p_doubt and d.deleted_at is null
      and (
        (public.my_role() = 'student' and d.batch_id = any (public.my_batches())
         and (d.hidden_at is null or d.student_id = public.current_user_id()))
        or (public.my_role() in ('teacher', 'admin', 'super_admin')
            and public.can_see_lecture(d.branch_id, d.batch_id, d.subject_id, null))
      )
  );
$$;
revoke execute on function public.can_see_doubt(uuid) from public, anon;
grant execute on function public.can_see_doubt(uuid) to authenticated;

create policy doubts_select on public.doubts
  for select to authenticated
  using (public.can_see_doubt(id));

-- Students do not see hidden replies.
create policy doubt_replies_select on public.doubt_replies
  for select to authenticated
  using (public.can_see_doubt(doubt_id)
         and (hidden_at is null or public.my_role() <> 'student'));

-- ---------------------------------------------------------------------
-- 2. Files of area 'doubt' (a photo or PDF with a doubt or reply)
-- ---------------------------------------------------------------------

alter table public.files drop constraint files_area_check;
alter table public.files add constraint files_area_check
  check (area in ('logo', 'org_logo', 'receipt', 'content', 'submission', 'announcement',
                  'report_card', 'doubt'));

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
    -- Doubts: students, teachers and Academics Admins of the branch.
    -- Which doubt is checked when the file is attached.
    when 'doubt' then public.feature_on('doubtForum') and (
      public.can_act('academics', p_branch)
      or (public.my_role() = 'teacher' and public.is_staff_of(p_branch))
      or (public.my_role() = 'student' and exists (
        select 1 from public.students s
        where s.id = public.current_user_id() and s.branch_id = p_branch)))
    else false
  end;
$$;

create or replace function public.can_view_doubt_file(p_file uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.doubts d
    where d.file_id = p_file and public.can_see_doubt(d.id)
  ) or exists (
    select 1 from public.doubt_replies r
    where r.file_id = p_file and public.can_see_doubt(r.doubt_id)
      and (r.hidden_at is null or public.my_role() <> 'student')
  );
$$;
revoke execute on function public.can_view_doubt_file(uuid) from public, anon;
grant execute on function public.can_view_doubt_file(uuid) to authenticated;

-- The whole policy (latest: 20261213000500_report_cards) plus doubts.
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
      or (status = 'pending' and created_by = public.current_user_id())
    )
  );

-- A ready 'doubt' file of the caller in the branch, not used yet.
create or replace function public.check_doubt_file(p_file uuid, p_branch uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.files f
    where f.id = p_file and f.area = 'doubt' and f.status = 'ready'
      and f.deleted_at is null and f.branch_id = p_branch
      and f.created_by = public.current_user_id()
  ) or exists (select 1 from public.doubts d where d.file_id = p_file)
    or exists (select 1 from public.doubt_replies r where r.file_id = p_file) then
    raise exception 'file not found' using errcode = '23514', hint = 'file';
  end if;
end;
$$;
revoke execute on function public.check_doubt_file(uuid, uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 3. Asking, answering, moderating
-- ---------------------------------------------------------------------

-- A student of the batch asks. At most 10 doubts a day. Tells the
-- subject's assigned teachers.
create or replace function public.ask_doubt(
  p_batch uuid,
  p_subject uuid,
  p_body text,
  p_file uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.current_user_id();
  v_body text := btrim(coalesce(p_body, ''));
  v_branch uuid;
  v_id uuid;
  v_name text;
begin
  perform public.require_doubt_forum();
  if public.my_role() <> 'student' or not (p_batch = any (public.my_batches()))
     or not exists (select 1 from public.batch_subjects bs
                    where bs.batch_id = p_batch and bs.subject_id = p_subject) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if length(v_body) not between 1 and 2000 then
    raise exception 'bad text' using errcode = '23514', hint = 'text';
  end if;
  if (select count(*) from public.doubts d
      where d.student_id = v_me and d.created_at > now() - interval '1 day') >= 10 then
    raise exception 'too many doubts' using errcode = 'P0429';
  end if;
  select b.branch_id into v_branch from public.batches b where b.id = p_batch;
  if p_file is not null then
    perform public.check_doubt_file(p_file, v_branch);
  end if;
  insert into public.doubts (batch_id, subject_id, student_id, body, file_id)
  values (p_batch, p_subject, v_me, v_body, p_file)
  returning id into v_id;

  select pr.full_name into v_name from public.profiles pr where pr.id = v_me;
  perform public.notify(a.teacher_id, 'doubt_new',
    left('New doubt in ' || s.name || ', ' || b.name, 120),
    left(v_name || ': ' || v_body, 200),
    jsonb_build_object('screen', '/teacher/classes/doubt/' || v_id),
    v_branch, false)
  from (select distinct ta.teacher_id from public.teacher_assignments ta
        where ta.batch_id = p_batch and ta.subject_id = p_subject
          and coalesce(ta.ends_on, 'infinity'::date) >= public.today_ist()) a,
       public.subjects s, public.batches b
  where s.id = p_subject and b.id = p_batch;
  return v_id;
end;
$$;

-- A teacher of the subject or an Academics Admin answers; the student
-- who asked adds to their own doubt (not once it is hidden). Answers tell
-- the student; the student's follow-ups tell the staff who answered.
create or replace function public.reply_doubt(p_doubt uuid, p_body text, p_file uuid default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.current_user_id();
  v_body text := btrim(coalesce(p_body, ''));
  v_doubt public.doubts;
  v_staff boolean;
  v_id uuid;
  v_name text;
  v_subject text;
begin
  perform public.require_doubt_forum();
  select * into v_doubt from public.doubts d where d.id = p_doubt and d.deleted_at is null for update;
  if not found or not public.can_see_doubt(p_doubt) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  v_staff := public.my_role() <> 'student'
    and public.can_post_content(v_doubt.branch_id, v_doubt.batch_id, v_doubt.subject_id);
  if not v_staff and not (v_doubt.student_id = v_me and v_doubt.hidden_at is null) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if length(v_body) not between 1 and 2000 then
    raise exception 'bad text' using errcode = '23514', hint = 'text';
  end if;
  if p_file is not null then
    perform public.check_doubt_file(p_file, v_doubt.branch_id);
  end if;
  insert into public.doubt_replies (doubt_id, batch_id, author_id, body, file_id)
  values (p_doubt, v_doubt.batch_id, v_me, v_body, p_file)
  returning id into v_id;
  update public.doubts
  set last_reply_at = now(),
      answered_at = case when v_staff then coalesce(answered_at, now()) else answered_at end
  where id = p_doubt;

  select pr.full_name into v_name from public.profiles pr where pr.id = v_me;
  select s.name into v_subject from public.subjects s where s.id = v_doubt.subject_id;
  if v_staff then
    perform public.notify(v_doubt.student_id, 'doubt_answer',
      left(v_name || ' answered your ' || v_subject || ' doubt', 120),
      left(v_body, 200),
      jsonb_build_object('screen', '/student/classroom/doubt/' || p_doubt),
      v_doubt.branch_id, false);
  else
    perform public.notify(x.author_id, 'doubt_followup',
      left(v_name || ' added to their ' || v_subject || ' doubt', 120),
      left(v_body, 200),
      jsonb_build_object('screen', '/' || x.role || '/' ||
        case x.role when 'teacher' then 'classes' else 'content' end || '/doubt/' || p_doubt),
      v_doubt.branch_id, false)
    from (select distinct r.author_id, case pr.role when 'teacher' then 'teacher' else 'staff' end as role
          from public.doubt_replies r join public.profiles pr on pr.id = r.author_id
          where r.doubt_id = p_doubt and r.author_id <> v_me and pr.role <> 'student') x;
  end if;
  return v_id;
end;
$$;

-- The student who asked deletes their doubt while nobody else has
-- replied.
create or replace function public.delete_doubt(p_doubt uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_doubt public.doubts;
begin
  perform public.require_doubt_forum();
  select * into v_doubt from public.doubts d where d.id = p_doubt and d.deleted_at is null for update;
  if not found or v_doubt.student_id <> public.current_user_id() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if exists (select 1 from public.doubt_replies r
             where r.doubt_id = p_doubt and r.author_id <> v_doubt.student_id) then
    raise exception 'already answered' using errcode = '23514', hint = 'doubt_answered';
  end if;
  update public.doubts set deleted_at = now() where id = p_doubt;
  if v_doubt.file_id is not null then
    update public.files set deleted_at = now() where id = v_doubt.file_id;
  end if;
end;
$$;

-- Academics Admins hide (with a reason) or unhide (p_reason null) a doubt.
create or replace function public.hide_doubt(p_doubt uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_doubt public.doubts;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  perform public.require_doubt_forum();
  select * into v_doubt from public.doubts d where d.id = p_doubt and d.deleted_at is null for update;
  if not found or not public.can_act('academics', v_doubt.branch_id) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if v_reason is not null and length(v_reason) not between 3 and 300 then
    raise exception 'bad reason' using errcode = '23514', hint = 'reason';
  end if;
  update public.doubts
  set hidden_at = case when v_reason is null then null else now() end,
      hidden_by = case when v_reason is null then null else public.current_user_id() end,
      hidden_reason = v_reason
  where id = p_doubt;
end;
$$;

create or replace function public.hide_doubt_reply(p_reply uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reply public.doubt_replies;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  perform public.require_doubt_forum();
  select * into v_reply from public.doubt_replies r where r.id = p_reply for update;
  if not found or not public.can_act('academics', v_reply.branch_id)
     or not exists (select 1 from public.doubts d where d.id = v_reply.doubt_id and d.deleted_at is null) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if v_reason is not null and length(v_reason) not between 3 and 300 then
    raise exception 'bad reason' using errcode = '23514', hint = 'reason';
  end if;
  update public.doubt_replies
  set hidden_at = case when v_reason is null then null else now() end,
      hidden_by = case when v_reason is null then null else public.current_user_id() end,
      hidden_reason = v_reason
  where id = p_reply;
end;
$$;

-- ---------------------------------------------------------------------
-- 4. Reads
-- ---------------------------------------------------------------------

-- The doubts of a batch and subject the caller can see, newest activity
-- first.
create or replace function public.doubt_list(p_batch uuid, p_subject uuid)
returns table (
  id uuid,
  body text,
  student_id uuid,
  student_name text,
  has_file boolean,
  replies integer,
  answered_at timestamptz,
  hidden boolean,
  mine boolean,
  created_at timestamptz,
  last_activity_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  perform public.require_doubt_forum();
  return query
    select d.id, d.body, d.student_id, pr.full_name, d.file_id is not null,
           (select count(*)::int from public.doubt_replies r
            where r.doubt_id = d.id and (r.hidden_at is null or public.my_role() <> 'student')),
           d.answered_at, d.hidden_at is not null, d.student_id = public.current_user_id(),
           d.created_at, greatest(d.created_at, d.last_reply_at)
    from public.doubts d
    join public.profiles pr on pr.id = d.student_id
    where d.batch_id = p_batch and d.subject_id = p_subject and d.deleted_at is null
      and public.can_see_doubt(d.id)
    order by greatest(d.created_at, d.last_reply_at) desc
    limit 300;
end;
$$;

-- One doubt with its replies (hidden ones for staff only, marked), and
-- what the caller may do.
create or replace function public.doubt_detail(p_doubt uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', d.id, 'batch_id', d.batch_id, 'subject_id', d.subject_id, 'branch_id', d.branch_id,
    'batch_name', b.name, 'subject_name', s.name,
    'body', d.body, 'file_id', d.file_id,
    'student_id', d.student_id, 'student_name', pr.full_name,
    'created_at', d.created_at, 'answered_at', d.answered_at,
    'hidden_reason', d.hidden_reason, 'hidden_at', d.hidden_at,
    'mine', d.student_id = public.current_user_id(),
    'can_reply', (public.my_role() <> 'student'
                  and public.can_post_content(d.branch_id, d.batch_id, d.subject_id))
                 or (d.student_id = public.current_user_id() and d.hidden_at is null),
    'can_moderate', public.can_act('academics', d.branch_id),
    'can_delete', d.student_id = public.current_user_id() and not exists (
      select 1 from public.doubt_replies r where r.doubt_id = d.id and r.author_id <> d.student_id),
    'replies', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id, 'body', r.body, 'file_id', r.file_id,
        'author_id', r.author_id, 'author_name', ap.full_name, 'author_role', ap.role,
        'created_at', r.created_at, 'hidden_reason', r.hidden_reason)
        order by r.created_at)
      from public.doubt_replies r
      join public.profiles ap on ap.id = r.author_id
      where r.doubt_id = d.id and (r.hidden_at is null or public.my_role() <> 'student')), '[]'::jsonb)
  )
  from public.doubts d
  join public.batches b on b.id = d.batch_id
  join public.subjects s on s.id = d.subject_id
  join public.profiles pr on pr.id = d.student_id
  where d.id = p_doubt and d.deleted_at is null and public.can_see_doubt(d.id);
$$;

revoke execute on function public.ask_doubt(uuid, uuid, text, uuid) from public, anon;
revoke execute on function public.reply_doubt(uuid, text, uuid) from public, anon;
revoke execute on function public.delete_doubt(uuid) from public, anon;
revoke execute on function public.hide_doubt(uuid, text) from public, anon;
revoke execute on function public.hide_doubt_reply(uuid, text) from public, anon;
revoke execute on function public.doubt_list(uuid, uuid) from public, anon;
revoke execute on function public.doubt_detail(uuid) from public, anon;
grant execute on function public.ask_doubt(uuid, uuid, text, uuid) to authenticated;
grant execute on function public.reply_doubt(uuid, text, uuid) to authenticated;
grant execute on function public.delete_doubt(uuid) to authenticated;
grant execute on function public.hide_doubt(uuid, text) to authenticated;
grant execute on function public.hide_doubt_reply(uuid, text) to authenticated;
grant execute on function public.doubt_list(uuid, uuid) to authenticated;
grant execute on function public.doubt_detail(uuid) to authenticated;
