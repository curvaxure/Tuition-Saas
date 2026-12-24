-- Unit 34a: enquiries (lead tracking). See context/specs/34-enquiries.md.
--   * An enquiry belongs to a branch: student and parent name, phone,
--     optional email, class and school, source, status (new, contacted,
--     trial, joined, lost), follow-up date and notes. Not tied to an
--     academic year.
--   * Admins with the Enquiries switch (and the SuperAdmin) only; flag
--     enquiries. Follow-ups due today or earlier show on the dashboard.
--   * Converting: the admission is pre-filled from the enquiry; once the
--     student is created the enquiry is linked to them and marked joined.
--   * Written only by the functions below.

create or replace function public.require_enquiries(p_branch uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.feature_on('enquiries') then
    raise exception 'Enquiries are switched off' using errcode = '42501', hint = 'feature_off';
  end if;
  if p_branch is null or not public.can_act('enquiries', p_branch) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
end;
$$;
revoke execute on function public.require_enquiries(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 1. Table
-- ---------------------------------------------------------------------

create table public.enquiries (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references public.branches (id) on delete restrict,
  student_name text not null check (length(btrim(student_name)) between 1 and 120),
  parent_name text check (parent_name is null or length(btrim(parent_name)) between 1 and 120),
  phone text not null check (phone ~ '^\+?[0-9 ]{6,20}$'),
  email text check (email is null or (length(email) <= 254 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$')),
  class_id uuid references public.classes (id) on delete set null,
  school_name text check (school_name is null or length(btrim(school_name)) between 1 and 120),
  source text not null check (source in ('walk_in', 'phone', 'website', 'referral', 'social',
                                         'newspaper', 'other')),
  status text not null default 'new' check (status in ('new', 'contacted', 'trial', 'joined', 'lost')),
  follow_up_on date,
  notes text check (notes is null or length(btrim(notes)) between 1 and 2000),
  converted_student_id uuid references public.students (id) on delete set null,
  created_by uuid not null references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  -- Closed enquiries have nothing to follow up.
  constraint enquiries_follow_up_check check (status in ('new', 'contacted', 'trial')
                                              or follow_up_on is null)
);

comment on table public.enquiries is
  'A prospective student''s enquiry at a branch. Written only by save_enquiry(), delete_enquiry() and link_enquiry_student().';

create index enquiries_branch_status_idx on public.enquiries (branch_id, status, follow_up_on);
create index enquiries_class_id_idx on public.enquiries (class_id);
create index enquiries_converted_student_id_idx on public.enquiries (converted_student_id);
create index enquiries_created_by_idx on public.enquiries (created_by);

create trigger enquiries_set_updated_at before update on public.enquiries
  for each row execute function public.set_updated_at();
create trigger enquiries_audit after insert or update or delete on public.enquiries
  for each row execute function public.audit_row();

alter table public.enquiries enable row level security;
revoke all on table public.enquiries from anon, authenticated;
grant select on table public.enquiries to authenticated;
grant select, insert, update, delete on table public.enquiries to service_role;

create policy enquiries_select on public.enquiries
  for select to authenticated
  using (deleted_at is null and public.feature_on('enquiries')
         and public.can_act('enquiries', branch_id));

-- ---------------------------------------------------------------------
-- 2. Writes
-- ---------------------------------------------------------------------

-- Adds (p_id null) or changes an enquiry. Joined and lost clear the
-- follow-up date. Returns the id.
create or replace function public.save_enquiry(
  p_id uuid,
  p_branch uuid,
  p_student_name text,
  p_parent_name text,
  p_phone text,
  p_email text,
  p_class uuid,
  p_school text,
  p_source text,
  p_status text,
  p_follow_up_on date,
  p_notes text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.enquiries;
  v_branch uuid := p_branch;
  v_status text := coalesce(p_status, 'new');
  v_id uuid;
begin
  if p_id is not null then
    select * into v_row from public.enquiries e where e.id = p_id and e.deleted_at is null for update;
    if not found then
      raise exception 'not allowed' using errcode = '42501';
    end if;
    v_branch := v_row.branch_id;
  end if;
  perform public.require_enquiries(v_branch);
  if p_class is not null and not exists (
    select 1 from public.classes c where c.id = p_class and c.branch_id = v_branch) then
    raise exception 'class of another branch' using errcode = '23514', hint = 'enquiry_class';
  end if;
  if v_status not in ('new', 'contacted', 'trial', 'joined', 'lost') then
    raise exception 'bad status' using errcode = '23514', hint = 'enquiry_status';
  end if;
  if p_follow_up_on is not null and v_status in ('new', 'contacted', 'trial')
     and p_follow_up_on > public.today_ist() + 365 then
    raise exception 'follow-up too far' using errcode = '23514', hint = 'enquiry_follow_up';
  end if;

  if p_id is null then
    insert into public.enquiries (branch_id, student_name, parent_name, phone, email, class_id,
                                  school_name, source, status, follow_up_on, notes, created_by)
    values (v_branch, btrim(p_student_name), nullif(btrim(coalesce(p_parent_name, '')), ''),
            btrim(p_phone), nullif(lower(btrim(coalesce(p_email, ''))), ''), p_class,
            nullif(btrim(coalesce(p_school, '')), ''), p_source, v_status,
            case when v_status in ('new', 'contacted', 'trial') then p_follow_up_on end,
            nullif(btrim(coalesce(p_notes, '')), ''), public.current_user_id())
    returning id into v_id;
  else
    update public.enquiries
    set student_name = btrim(p_student_name),
        parent_name = nullif(btrim(coalesce(p_parent_name, '')), ''),
        phone = btrim(p_phone),
        email = nullif(lower(btrim(coalesce(p_email, ''))), ''),
        class_id = p_class,
        school_name = nullif(btrim(coalesce(p_school, '')), ''),
        source = p_source,
        status = v_status,
        follow_up_on = case when v_status in ('new', 'contacted', 'trial') then p_follow_up_on end,
        notes = nullif(btrim(coalesce(p_notes, '')), '')
    where id = p_id
    returning id into v_id;
  end if;
  return v_id;
end;
$$;

create or replace function public.delete_enquiry(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.enquiries;
begin
  select * into v_row from public.enquiries e where e.id = p_id and e.deleted_at is null for update;
  if not found then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  perform public.require_enquiries(v_row.branch_id);
  update public.enquiries set deleted_at = now() where id = p_id;
end;
$$;

-- After an admission from an enquiry: links the new student and marks
-- the enquiry joined. The student must be of the enquiry's branch.
create or replace function public.link_enquiry_student(p_id uuid, p_student uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.enquiries;
begin
  select * into v_row from public.enquiries e where e.id = p_id and e.deleted_at is null for update;
  if not found then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  perform public.require_enquiries(v_row.branch_id);
  if not exists (select 1 from public.students s
                 where s.id = p_student and s.branch_id = v_row.branch_id) then
    raise exception 'student of another branch' using errcode = '23514', hint = 'enquiry_student';
  end if;
  update public.enquiries
  set status = 'joined', follow_up_on = null, converted_student_id = p_student
  where id = p_id;
end;
$$;

-- ---------------------------------------------------------------------
-- 3. Reads
-- ---------------------------------------------------------------------

-- Enquiries of a branch (null: every branch the caller may), or one
-- (p_id), follow-ups due first, then newest.
create or replace function public.enquiry_list(p_branch uuid default null, p_id uuid default null)
returns table (
  id uuid,
  branch_id uuid,
  branch_name text,
  student_name text,
  parent_name text,
  phone text,
  email text,
  class_id uuid,
  class_name text,
  school_name text,
  source text,
  status text,
  follow_up_on date,
  notes text,
  converted_student_id uuid,
  converted_student_name text,
  created_by_name text,
  created_at timestamptz,
  updated_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  if not public.feature_on('enquiries') then
    raise exception 'Enquiries are switched off' using errcode = '42501', hint = 'feature_off';
  end if;
  if p_branch is not null and not public.can_act('enquiries', p_branch) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return query
    select e.id, e.branch_id, b.name, e.student_name, e.parent_name, e.phone, e.email,
           e.class_id, c.name, e.school_name, e.source, e.status, e.follow_up_on, e.notes,
           e.converted_student_id, sp.full_name, cb.full_name, e.created_at, e.updated_at
    from public.enquiries e
    join public.branches b on b.id = e.branch_id
    left join public.classes c on c.id = e.class_id
    left join public.profiles sp on sp.id = e.converted_student_id
    left join public.profiles cb on cb.id = e.created_by
    where e.deleted_at is null
      and (p_branch is null or e.branch_id = p_branch)
      and (p_id is null or e.id = p_id)
      and public.can_act('enquiries', e.branch_id)
    order by (e.follow_up_on is not null and e.follow_up_on <= public.today_ist()) desc,
             e.follow_up_on nulls last, e.created_at desc
    limit 1000;
end;
$$;

-- Open enquiries with a follow-up due today or earlier, for the
-- dashboard. Zero when the flag is off or the caller has no right.
create or replace function public.enquiry_followups_due(p_branch uuid default null)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select case when not public.feature_on('enquiries') then 0 else (
    select count(*)::int from public.enquiries e
    where e.deleted_at is null
      and e.status in ('new', 'contacted', 'trial')
      and e.follow_up_on <= public.today_ist()
      and (p_branch is null or e.branch_id = p_branch)
      and public.can_act('enquiries', e.branch_id)
  ) end;
$$;

revoke execute on function public.save_enquiry(uuid, uuid, text, text, text, text, uuid, text, text, text, date, text)
  from public, anon;
revoke execute on function public.delete_enquiry(uuid) from public, anon;
revoke execute on function public.link_enquiry_student(uuid, uuid) from public, anon;
revoke execute on function public.enquiry_list(uuid, uuid) from public, anon;
revoke execute on function public.enquiry_followups_due(uuid) from public, anon;
grant execute on function public.save_enquiry(uuid, uuid, text, text, text, text, uuid, text, text, text, date, text)
  to authenticated;
grant execute on function public.delete_enquiry(uuid) to authenticated;
grant execute on function public.link_enquiry_student(uuid, uuid) to authenticated;
grant execute on function public.enquiry_list(uuid, uuid) to authenticated;
grant execute on function public.enquiry_followups_due(uuid) to authenticated;
