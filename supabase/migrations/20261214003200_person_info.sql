-- Date of birth and address for staff (students keep theirs in students).
-- The SuperAdmin, who has nobody to ask, can edit their own details.

alter table public.profiles
  add column date_of_birth date check (date_of_birth >= date '1900-01-01'),
  add column address text check (char_length(address) <= 300);

create or replace function public.can_edit_details(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.can_manage_person(p_user, 'edit')
    or coalesce(p_user = public.current_user_id() and public.my_account_role() = 'super_admin', false);
$$;
revoke execute on function public.can_edit_details(uuid) from public, anon, authenticated;

create or replace function public.update_person_details(
  p_user uuid,
  p_full_name text,
  p_contact_email text default null,
  p_contact_phone text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.can_edit_details(p_user) then
    raise exception 'Not allowed' using errcode = 'insufficient_privilege';
  end if;
  update public.profiles set
    full_name = btrim(p_full_name),
    contact_email = nullif(lower(btrim(p_contact_email)), ''),
    contact_phone = nullif(btrim(p_contact_phone), '')
  where id = p_user and anonymised_at is null;
  if not found then
    raise exception 'Person not found' using errcode = 'no_data_found';
  end if;
end;
$$;

create or replace function public.set_person_info(
  p_user uuid,
  p_date_of_birth date default null,
  p_address text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.can_edit_details(p_user) then
    raise exception 'Not allowed' using errcode = 'insufficient_privilege';
  end if;
  if p_date_of_birth > current_date then
    raise exception 'Date of birth is in the future' using errcode = 'check_violation';
  end if;
  update public.profiles set
    date_of_birth = p_date_of_birth,
    address = nullif(btrim(p_address), '')
  where id = p_user and anonymised_at is null and role <> 'student';
  if not found then
    raise exception 'Person not found' using errcode = 'no_data_found';
  end if;
end;
$$;
revoke execute on function public.set_person_info(uuid, date, text) from public, anon;
grant execute on function public.set_person_info(uuid, date, text) to authenticated;

create or replace function public.clear_person_info()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.date_of_birth := null;
  new.address := null;
  return new;
end;
$$;
create trigger profiles_clear_info
  before update of anonymised_at on public.profiles
  for each row when (new.anonymised_at is not null)
  execute function public.clear_person_info();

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
    'date_of_birth', p.date_of_birth,
    'address', p.address,
    'joined_on', (p.created_at at time zone 'Asia/Kolkata')::date,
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
