-- Chapters and topics per class subject (canvas A-Setup-Chapters,
-- W-A-Setup-Chapters, A-Chapter, S-Chapter, T-Chapter), content notes
-- filed under a chapter, and the "Recently deleted" list with restore for
-- enquiries and content notes (canvas A-Deleted, W-A-Deleted). Additive.

-- Who may read a branch's chapters: its staff and teachers, its students,
-- and parents of its students.
create or replace function public.can_read_branch(p_branch uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    public.is_staff_of(p_branch)
    or exists (select 1 from public.students s
               where s.id = public.current_user_id() and s.branch_id = p_branch)
    or exists (select 1 from public.parent_links pl
               join public.students s on s.id = pl.student_id
               where pl.parent_id = public.current_user_id() and s.branch_id = p_branch),
    false);
$$;
revoke execute on function public.can_read_branch(uuid) from public, anon;
grant execute on function public.can_read_branch(uuid) to authenticated;

create table if not exists public.chapters (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references public.branches (id) on delete cascade,
  class_id uuid not null references public.classes (id) on delete cascade,
  subject_id uuid not null references public.subjects (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  topics text[] not null default '{}' check (cardinality(topics) <= 60),
  sort integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (class_id, subject_id, name)
);
select internal.tenant_table('public.chapters');
create index if not exists chapters_class_subject on public.chapters (class_id, subject_id, sort);

-- The class and the subject belong to the chapter's branch.
create or replace function public.chapters_same_branch()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (select 1 from public.classes c where c.id = new.class_id and c.branch_id = new.branch_id)
     or not exists (select 1 from public.subjects s where s.id = new.subject_id and s.branch_id = new.branch_id) then
    raise exception 'Class and subject must be in the chapter''s branch' using errcode = 'check_violation';
  end if;
  new.name := btrim(new.name);
  new.topics := coalesce((select array_agg(btrim(t)) from unnest(new.topics) t where btrim(t) <> ''), '{}');
  return new;
end;
$$;

drop trigger if exists chapters_10_same_branch on public.chapters;
create trigger chapters_10_same_branch before insert or update on public.chapters
  for each row execute function public.chapters_same_branch();
drop trigger if exists chapters_set_updated_at on public.chapters;
create trigger chapters_set_updated_at before update on public.chapters
  for each row execute function public.set_updated_at();
drop trigger if exists chapters_11_keep_branch on public.chapters;
create trigger chapters_11_keep_branch before update on public.chapters
  for each row execute function public.keep_branch();
drop trigger if exists chapters_audit on public.chapters;
create trigger chapters_audit after insert or update or delete on public.chapters
  for each row execute function public.audit_row();

create policy chapters_select on public.chapters for select to authenticated
  using (public.can_read_branch(branch_id));
create policy chapters_insert on public.chapters for insert to authenticated
  with check (public.can_act('setup', branch_id));
create policy chapters_update on public.chapters for update to authenticated
  using (public.can_act('setup', branch_id)) with check (public.can_act('setup', branch_id));
create policy chapters_delete on public.chapters for delete to authenticated
  using (public.can_act('setup', branch_id));
grant select, insert, update, delete on public.chapters to authenticated;

-- Notes filed under a chapter (optional).
alter table public.notes add column if not exists chapter_id uuid
  references public.chapters (id) on delete set null;
create index if not exists notes_chapter on public.notes (chapter_id) where chapter_id is not null;

-- Recently deleted (30 days): enquiries and content notes of a branch.
create or replace function public.deleted_items(p_branch uuid)
returns table (kind text, id uuid, title text, detail text, deleted_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select 'enquiry', e.id, e.student_name, e.parent_name, e.deleted_at
  from public.enquiries e
  where e.branch_id = p_branch and e.deleted_at is not null
    and e.deleted_at > now() - interval '30 days'
    and public.feature_on('enquiries') and public.can_act('enquiries', p_branch)
  union all
  select 'note', n.id, n.title, s.name, n.deleted_at
  from public.notes n
  join public.subjects s on s.id = n.subject_id
  where n.branch_id = p_branch and n.deleted_at is not null
    and n.deleted_at > now() - interval '30 days'
    and public.can_act('content', p_branch)
  order by 5 desc;
$$;
revoke execute on function public.deleted_items(uuid) from public, anon;
grant execute on function public.deleted_items(uuid) to authenticated;

create or replace function public.restore_item(p_kind text, p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_branch uuid;
begin
  if p_kind = 'enquiry' then
    select e.branch_id into v_branch from public.enquiries e
    where e.id = p_id and e.deleted_at > now() - interval '30 days';
    if v_branch is null then
      raise exception 'Not found' using errcode = 'no_data_found';
    end if;
    if not (public.feature_on('enquiries') and public.can_act('enquiries', v_branch)) then
      raise exception 'Not allowed' using errcode = 'insufficient_privilege';
    end if;
    update public.enquiries set deleted_at = null where id = p_id;
  elsif p_kind = 'note' then
    select n.branch_id into v_branch from public.notes n
    where n.id = p_id and n.deleted_at > now() - interval '30 days';
    if v_branch is null then
      raise exception 'Not found' using errcode = 'no_data_found';
    end if;
    if not public.can_act('content', v_branch) then
      raise exception 'Not allowed' using errcode = 'insufficient_privilege';
    end if;
    update public.notes set deleted_at = null where id = p_id;
  else
    raise exception 'Unknown kind' using errcode = 'invalid_parameter_value';
  end if;
end;
$$;
revoke execute on function public.restore_item(text, uuid) from public, anon;
grant execute on function public.restore_item(text, uuid) to authenticated;

select public.adopt_definer_functions();
