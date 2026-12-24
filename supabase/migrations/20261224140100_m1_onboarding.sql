-- SaaS unit M1: website leads, sign up limits, onboarding wizard.
-- See context/specs/M1-website-onboarding.md. Additive only.

-- ---------------------------------------------------------------------
-- New columns
-- ---------------------------------------------------------------------

-- gstin is also added by billing (M2, migrated earlier): add it only when
-- missing, and its format check only when no check on it exists yet.
alter table public.centres
  add column if not exists gstin text,
  add column onboarding_status text not null default 'pending'
    check (onboarding_status in ('pending', 'skipped', 'done')),
  add column onboarding_steps text[] not null default '{}';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.centres'::regclass and contype = 'c'
      and pg_get_constraintdef(oid) like '%gstin%'
  ) then
    alter table public.centres add constraint centres_gstin_format
      check (gstin is null or gstin ~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$');
  end if;
end $$;

-- Centres made before the wizard existed are already set up.
update public.centres set onboarding_status = 'done';

comment on column public.centres.onboarding_status is
  'Setup wizard (M1c): pending until finished or skipped.';
comment on column public.centres.onboarding_steps is
  'Wizard steps saved so far: institute, brand, branches, academics, batch, staff, students.';

-- The usual days and times of a batch, kept from the wizard's first batch so
-- the timetable can offer them once a teacher is set (lectures need one).
alter table public.batches
  add column usual_days smallint[]
    check (usual_days is null or (usual_days <@ array[1, 2, 3, 4, 5, 6, 7]::smallint[]
                                  and cardinality(usual_days) between 1 and 7)),
  add column usual_starts_at time,
  add column usual_ends_at time,
  add column usual_room_id uuid references public.rooms (id) on delete set null,
  add constraint batches_usual_times_check
    check (usual_starts_at is null or usual_ends_at is null
           or usual_ends_at - usual_starts_at between interval '15 minutes' and interval '4 hours');

create index batches_usual_room_idx on public.batches (usual_room_id);

-- ---------------------------------------------------------------------
-- Website leads (platform wide, not a centre's data)
-- ---------------------------------------------------------------------

create table public.site_leads (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('demo', 'contact')),
  name text not null check (length(btrim(name)) between 1 and 120),
  phone text check (phone is null or phone ~ '^\+?[0-9 ]{6,20}$'),
  email text check (email is null or (length(email) <= 254
                    and email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$')),
  centre_name text check (centre_name is null or length(btrim(centre_name)) between 1 and 120),
  centre_kind text check (centre_kind is null or centre_kind in ('solo', 'institute')),
  size text check (size is null or size in ('up_to_50', 'up_to_300', 'up_to_1000', 'more')),
  best_time text check (best_time is null or best_time in ('morning', 'afternoon', 'evening')),
  topic text check (topic is null or topic in ('plans', 'moving_data', 'account', 'other')),
  message text check (message is null or length(btrim(message)) between 1 and 2000),
  created_at timestamptz not null default now(),
  constraint site_leads_contact_check check (phone is not null or email is not null)
);

comment on table public.site_leads is
  'Book-a-demo and contact requests from the public website. Platform wide; read by the platform team (M2).';

create index site_leads_created_idx on public.site_leads (created_at desc);
create index site_leads_phone_idx on public.site_leads (phone, created_at);
create index site_leads_email_idx on public.site_leads (lower(email), created_at);

alter table public.site_leads enable row level security;
revoke all on table public.site_leads from anon, authenticated, app_definer;
grant select on table public.site_leads to service_role;

-- Saves a website lead. Anyone may call it. A filled-in hidden field (bots)
-- is accepted and dropped. At most 5 leads a day per phone or email.
create or replace function public.submit_site_lead(
  p_kind text,
  p_name text,
  p_phone text default null,
  p_email text default null,
  p_centre_name text default null,
  p_centre_kind text default null,
  p_size text default null,
  p_best_time text default null,
  p_topic text default null,
  p_message text default null,
  p_website text default null
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_phone text := nullif(btrim(coalesce(p_phone, '')), '');
  v_email text := lower(nullif(btrim(coalesce(p_email, '')), ''));
begin
  if nullif(btrim(coalesce(p_website, '')), '') is not null then
    return;
  end if;
  if p_kind = 'demo' and v_phone is null then
    raise exception 'A phone number is needed' using errcode = '23514', hint = 'lead_contact';
  end if;
  if v_phone is null and v_email is null then
    raise exception 'A phone number or email is needed' using errcode = '23514', hint = 'lead_contact';
  end if;
  if p_kind = 'contact' and nullif(btrim(coalesce(p_message, '')), '') is null then
    raise exception 'A message is needed' using errcode = '23514', hint = 'lead_message';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('lead:' || coalesce(v_phone, '') || ':' || coalesce(v_email, ''), 0));
  if (select count(*) from public.site_leads l
      where l.created_at >= now() - interval '1 day'
        and ((v_phone is not null and l.phone = v_phone)
             or (v_email is not null and lower(l.email) = v_email))) >= 5 then
    raise exception 'Too many requests' using errcode = 'P0429', hint = 'lead_limit';
  end if;

  insert into public.site_leads (kind, name, phone, email, centre_name, centre_kind, size,
                                 best_time, topic, message)
  values (p_kind, btrim(p_name), v_phone, v_email, nullif(btrim(coalesce(p_centre_name, '')), ''),
          p_centre_kind, p_size, p_best_time, p_topic, nullif(btrim(coalesce(p_message, '')), ''));
end;
$$;

revoke execute on function public.submit_site_lead(text, text, text, text, text, text, text, text, text, text, text)
  from public;
grant execute on function public.submit_site_lead(text, text, text, text, text, text, text, text, text, text, text)
  to anon, authenticated, service_role;

-- ---------------------------------------------------------------------
-- Sign up starts (signup-start Edge Function, service role)
-- ---------------------------------------------------------------------

create table internal.signup_requests (
  email text not null,
  requested_at timestamptz not null default now()
);
create index signup_requests_email_idx on internal.signup_requests (email, requested_at);
create index signup_requests_time_idx on internal.signup_requests (requested_at);

-- True when another sign up code may be sent to this email: at most 5 an
-- hour per email and 300 a day in all.
create or replace function public.reserve_signup(p_email text)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
begin
  if not public.is_backend() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('signup', 0));
  if (select count(*) from internal.signup_requests r
      where r.email = v_email and r.requested_at >= now() - interval '1 hour') >= 5
     or (select count(*) from internal.signup_requests r
         where r.requested_at >= now() - interval '1 day') >= 300 then
    return false;
  end if;
  delete from internal.signup_requests where requested_at < now() - interval '2 days';
  insert into internal.signup_requests (email) values (v_email);
  return true;
end;
$$;

-- What sign up may do with this email: 'new' (no login yet), 'pending' (a
-- login without a centre: a sign up that was not finished) or 'in_use'.
create or replace function public.signup_email_state(p_email text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when u.id is null then 'new'
    when exists (select 1 from public.profiles p where p.id = u.id)
      or exists (select 1 from public.platform_staff s where s.user_id = u.id) then 'in_use'
    else 'pending'
  end
  from (select 1) one
  left join auth.users u on lower(u.email) = lower(btrim(p_email));
$$;

revoke execute on function public.reserve_signup(text), public.signup_email_state(text)
  from public, anon, authenticated, app_definer;
grant execute on function public.reserve_signup(text), public.signup_email_state(text) to service_role;

-- ---------------------------------------------------------------------
-- Centre code (web address) for a new centre
-- ---------------------------------------------------------------------

-- The first free code made from a centre's name: demotuition, demotuition2 ...
create or replace function public.suggest_centre_code(p_name text)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_base text := left(regexp_replace(lower(coalesce(p_name, '')), '[^a-z0-9]', '', 'g'), 24);
  v_try text;
begin
  if length(v_base) < 3 then
    v_base := v_base || 'centre';
  end if;
  if v_base !~ '^[a-z0-9]' then
    v_base := 'c' || v_base;
  end if;
  for i in 1..200 loop
    v_try := case when i = 1 then v_base else v_base || i end;
    if public.centre_code_available(v_try) then
      return v_try;
    end if;
  end loop;
  return v_base || (floor(random() * 90000) + 10000)::int;
end;
$$;

revoke execute on function public.suggest_centre_code(text) from public;
grant execute on function public.suggest_centre_code(text) to anon, authenticated, service_role;

insert into internal.cross_centre_functions values
  ('public.submit_site_lead(text, text, text, text, text, text, text, text, text, text, text)'::regprocedure),
  ('public.reserve_signup(text)'::regprocedure),
  ('public.signup_email_state(text)'::regprocedure),
  ('public.suggest_centre_code(text)'::regprocedure);

-- ---------------------------------------------------------------------
-- Onboarding wizard (Centre head only)
-- ---------------------------------------------------------------------

create or replace function public.onboarding_centre()
returns uuid
language plpgsql
stable
security invoker
set search_path = ''
as $$
begin
  if public.my_role() is distinct from 'super_admin' or public.my_centre() is null then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  return public.my_centre();
end;
$$;

-- Adds a step to the centre's saved steps.
create or replace function public.onboarding_step_done(p_centre uuid, p_step text)
returns void
language sql
volatile
security invoker
set search_path = ''
as $$
  update public.centres c
  set onboarding_steps = array(select distinct unnest(c.onboarding_steps || p_step) order by 1)
  where c.id = p_centre;
$$;

-- Sort order and usual subjects of the classes the wizard offers.
create or replace function public.onboarding_class_order(p_class text)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case
    when p_class ~ '^Class ([1-9]|1[0-2])$' then substring(p_class from 7)::int * 10
    when p_class = 'JEE' then 130
    when p_class = 'NEET' then 140
    else 500
  end;
$$;

create or replace function public.onboarding_default_subjects(p_class text)
returns text[]
language sql
immutable
set search_path = ''
as $$
  select case
    when p_class ~ '^Class [1-5]$' then array['English', 'Hindi', 'Mathematics', 'EVS']
    when p_class ~ '^Class ([6-9]|10)$' then array['English', 'Hindi', 'Mathematics', 'Science', 'Social Science']
    when p_class ~ '^Class 1[12]$' then array['Physics', 'Chemistry', 'Mathematics', 'Biology', 'English']
    when p_class = 'JEE' then array['Physics', 'Chemistry', 'Mathematics']
    when p_class = 'NEET' then array['Physics', 'Chemistry', 'Biology']
    else array[]::text[]
  end;
$$;

-- Makes the chosen classes and their usual subjects in one branch (kept;
-- never removes anything).
create or replace function public.onboarding_apply_academics(p_branch uuid, p_classes text[])
returns void
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  v_class text;
  v_subject text;
begin
  foreach v_class in array coalesce(p_classes, '{}') loop
    if not exists (select 1 from public.classes c
                   where c.branch_id = p_branch and lower(btrim(c.name)) = lower(v_class)) then
      insert into public.classes (branch_id, name, sort_order)
      values (p_branch, v_class, public.onboarding_class_order(v_class));
    end if;
    foreach v_subject in array public.onboarding_default_subjects(v_class) loop
      if not exists (select 1 from public.subjects s
                     where s.branch_id = p_branch and lower(btrim(s.name)) = lower(v_subject)) then
        insert into public.subjects (branch_id, name) values (p_branch, v_subject);
      end if;
    end loop;
  end loop;
end;
$$;

-- Everything the wizard shows, for the Centre head (null for anyone else).
create or replace function public.my_centre_setup()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'name', c.name,
    'code', c.code,
    'kind', c.kind,
    'city', c.city,
    'gstin', c.gstin,
    'brand_primary', c.brand_primary,
    'status', c.status,
    'plan', c.plan,
    'trial_ends_at', c.trial_ends_at,
    'branch_limit', c.branch_limit,
    'onboarding_status', c.onboarding_status,
    'onboarding_steps', to_jsonb(c.onboarding_steps),
    'code_locked', exists (select 1 from public.profiles p
                           where p.centre_id = c.id and p.id <> public.current_user_id()),
    'academics', (select s.value from public.app_settings s
                  where s.centre_id = c.id and s.key = 'onboarding'),
    'first_branch_id', (select b.id from public.branches b
                        where b.centre_id = c.id and b.is_active
                        order by b.created_at, b.id limit 1)
  )
  from public.centres c
  where c.id = public.my_centre() and public.my_role() = 'super_admin';
$$;

-- Step 1: the centre's name, type, city and GSTIN.
create or replace function public.save_centre_profile(
  p_name text,
  p_kind text,
  p_city text default null,
  p_gstin text default null
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_centre uuid := public.onboarding_centre();
  v_gstin text := upper(nullif(btrim(coalesce(p_gstin, '')), ''));
begin
  if p_kind not in ('solo', 'institute') then
    raise exception 'Pick solo tutor or coaching institute' using errcode = '23514';
  end if;
  if v_gstin is not null
     and v_gstin !~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$' then
    raise exception 'GSTIN is 15 characters, like 27ABCDE1234F1Z5'
      using errcode = '23514', hint = 'gstin_format';
  end if;
  update public.centres c
  set name = btrim(p_name),
      kind = p_kind,
      city = nullif(btrim(coalesce(p_city, '')), ''),
      gstin = v_gstin,
      -- During the trial the branch limit follows the type (Solo 1, Institute 3).
      branch_limit = case when c.plan = 'trial'
                          then case p_kind when 'solo' then 1 else 3 end
                          else c.branch_limit end
  where c.id = v_centre;
  perform public.onboarding_step_done(v_centre, 'institute');
end;
$$;

-- Step 2: brand colour and web address. The address can change only while
-- nobody but the owner has a login (a login address contains the code).
create or replace function public.save_centre_brand(p_colour text, p_code text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_centre uuid := public.onboarding_centre();
  v_code text := lower(btrim(coalesce(p_code, '')));
  v_current text;
begin
  if p_colour !~ '^#[0-9A-Fa-f]{6}$' then
    raise exception 'Pick a colour' using errcode = '23514';
  end if;
  select c.code into v_current from public.centres c where c.id = v_centre;
  if v_code <> v_current then
    if exists (select 1 from public.profiles p
               where p.centre_id = v_centre and p.id <> public.current_user_id()) then
      raise exception 'The web address is fixed once people have logins'
        using errcode = '23514', hint = 'centre_code_locked';
    end if;
    if not public.centre_code_available(v_code) then
      raise exception 'That web address is taken' using errcode = '23505', hint = 'centre_code_taken';
    end if;
  end if;
  update public.centres c
  set brand_primary = upper(p_colour), code = v_code
  where c.id = v_centre;
  perform public.onboarding_step_done(v_centre, 'brand');
end;
$$;

-- Step 3: the branches, as a list of {id?, name, address?}. Adds and renames;
-- a branch left out is removed only if nothing uses it yet.
create or replace function public.save_onboarding_branches(p_branches jsonb)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_centre uuid := public.onboarding_centre();
  v_limit integer;
  v_item jsonb;
  v_id uuid;
  v_name text;
  v_code text;
  v_base text;
  v_classes text[];
  v_old record;
begin
  if jsonb_typeof(p_branches) <> 'array' or jsonb_array_length(p_branches) = 0 then
    raise exception 'Add at least one branch' using errcode = '23514';
  end if;
  select c.branch_limit into v_limit from public.centres c where c.id = v_centre;
  if v_limit is not null and jsonb_array_length(p_branches) > v_limit then
    raise exception 'Your plan allows % branches', v_limit using errcode = '23514', hint = 'branch_limit';
  end if;
  select array(select jsonb_array_elements_text(s.value -> 'classes')) into v_classes
  from public.app_settings s where s.centre_id = v_centre and s.key = 'onboarding';

  -- A branch left out is switched off (branches are never deleted: the
  -- audit log points at them), but only while nothing uses it yet.
  for v_old in
    select b.id, b.name from public.branches b
    where b.centre_id = v_centre and b.is_active
      and b.id::text not in (select coalesce(e ->> 'id', '') from jsonb_array_elements(p_branches) e)
  loop
    if exists (select 1 from public.batches x where x.branch_id = v_old.id)
       or exists (select 1 from public.staff_branches x where x.branch_id = v_old.id)
       or exists (select 1 from public.students x where x.branch_id = v_old.id) then
      raise exception '% is in use', v_old.name using errcode = '23503', hint = 'branch_in_use';
    end if;
    update public.branches set is_active = false where id = v_old.id;
  end loop;

  for v_item in select * from jsonb_array_elements(p_branches) loop
    v_name := btrim(coalesce(v_item ->> 'name', ''));
    v_id := nullif(v_item ->> 'id', '')::uuid;
    if v_id is not null then
      update public.branches b
      set name = v_name, address = nullif(btrim(coalesce(v_item ->> 'address', '')), ''),
          is_active = true
      where b.id = v_id and b.centre_id = v_centre;
      if not found then
        raise exception 'Branch not found' using errcode = 'P0002';
      end if;
    else
      -- Four-letter code for receipts, from the name, first free one.
      v_base := rpad(left(regexp_replace(upper(v_name), '[^A-Z]', '', 'g'), 4), 4, 'X');
      v_code := v_base;
      for i in 1..26 loop
        exit when not exists (select 1 from public.branches b
                              where b.centre_id = v_centre and b.code = v_code);
        v_code := left(v_base, 3) || chr(64 + i);
      end loop;
      insert into public.branches (code, name, address)
      values (v_code, v_name, nullif(btrim(coalesce(v_item ->> 'address', '')), ''))
      returning id into v_id;
      insert into public.branding (branch_id) values (v_id) on conflict do nothing;
      perform public.onboarding_apply_academics(v_id, v_classes);
    end if;
  end loop;
  perform public.onboarding_step_done(v_centre, 'branches');
end;
$$;

-- Step 4: board, mediums and classes. Makes them (classes and usual
-- subjects in every branch) and remembers the choice for the first batch.
create or replace function public.save_onboarding_academics(
  p_board text,
  p_mediums text[],
  p_classes text[]
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_centre uuid := public.onboarding_centre();
  v_name text;
  v_branch uuid;
begin
  if nullif(btrim(coalesce(p_board, '')), '') is null
     or coalesce(cardinality(p_mediums), 0) = 0 or coalesce(cardinality(p_classes), 0) = 0 then
    raise exception 'Pick a board, a medium and at least one class' using errcode = '23514';
  end if;

  foreach v_name in array array[btrim(p_board)] loop
    if exists (select 1 from public.boards b where lower(btrim(b.name)) = lower(v_name)) then
      update public.boards b set is_active = true where lower(btrim(b.name)) = lower(v_name);
    else
      insert into public.boards (name) values (v_name);
    end if;
  end loop;
  foreach v_name in array p_mediums loop
    v_name := btrim(v_name);
    if exists (select 1 from public.mediums m where lower(btrim(m.name)) = lower(v_name)) then
      update public.mediums m set is_active = true where lower(btrim(m.name)) = lower(v_name);
    else
      insert into public.mediums (name) values (v_name);
    end if;
  end loop;
  for v_branch in select b.id from public.branches b where b.centre_id = v_centre and b.is_active loop
    perform public.onboarding_apply_academics(v_branch, p_classes);
  end loop;

  insert into public.app_settings (centre_id, key, value)
  values (v_centre, 'onboarding', jsonb_build_object(
    'board', btrim(p_board), 'mediums', to_jsonb(p_mediums), 'classes', to_jsonb(p_classes)))
  on conflict (centre_id, key) do update set value = excluded.value, updated_at = now();
  perform public.onboarding_step_done(v_centre, 'academics');
end;
$$;

-- Step 5: the first batch, in the first branch and the current year, with
-- the board and first medium from step 4. Saving again with the same name
-- updates that batch.
create or replace function public.save_onboarding_batch(
  p_name text,
  p_class text,
  p_days smallint[],
  p_starts time,
  p_ends time,
  p_room text default null
)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_centre uuid := public.onboarding_centre();
  v_choice jsonb;
  v_branch uuid;
  v_year uuid;
  v_class uuid;
  v_board uuid;
  v_medium uuid;
  v_room uuid;
  v_batch uuid;
  v_shift text := case when p_starts < time '12:00' then 'morning' else 'evening' end;
begin
  select s.value into v_choice from public.app_settings s
  where s.centre_id = v_centre and s.key = 'onboarding';
  select b.id into v_branch from public.branches b
  where b.centre_id = v_centre and b.is_active order by b.created_at, b.id limit 1;
  select y.id into v_year from public.academic_years y
  where y.centre_id = v_centre and y.is_current;
  select c.id into v_class from public.classes c
  where c.branch_id = v_branch and lower(btrim(c.name)) = lower(btrim(coalesce(p_class, '')));
  select b.id into v_board from public.boards b
  where lower(btrim(b.name)) = lower(v_choice ->> 'board');
  select m.id into v_medium from public.mediums m
  where lower(btrim(m.name)) = lower(v_choice -> 'mediums' ->> 0);
  if v_choice is null or v_branch is null or v_year is null or v_class is null
     or v_board is null or v_medium is null then
    raise exception 'Set up branches, board and classes first'
      using errcode = '23514', hint = 'onboarding_class_missing';
  end if;

  if nullif(btrim(coalesce(p_room, '')), '') is not null then
    select r.id into v_room from public.rooms r
    where r.branch_id = v_branch and lower(btrim(r.name)) = lower(btrim(p_room));
    if v_room is null then
      insert into public.rooms (branch_id, name, capacity) values (v_branch, btrim(p_room), 30)
      returning id into v_room;
    end if;
  end if;

  select b.id into v_batch from public.batches b
  where b.branch_id = v_branch and b.academic_year_id = v_year
    and lower(btrim(b.name)) = lower(btrim(p_name));
  if v_batch is null then
    insert into public.batches (branch_id, academic_year_id, class_id, board_id, medium_id, shift, name,
                                usual_days, usual_starts_at, usual_ends_at, usual_room_id)
    values (v_branch, v_year, v_class, v_board, v_medium, v_shift, btrim(p_name),
            p_days, p_starts, p_ends, v_room)
    returning id into v_batch;
  else
    update public.batches b
    set class_id = v_class, board_id = v_board, medium_id = v_medium, shift = v_shift,
        usual_days = p_days, usual_starts_at = p_starts, usual_ends_at = p_ends, usual_room_id = v_room
    where b.id = v_batch;
  end if;

  insert into public.batch_subjects (batch_id, subject_id)
  select v_batch, s.id
  from public.subjects s
  where s.branch_id = v_branch and s.is_active
    and lower(s.name) in (select lower(x) from unnest(public.onboarding_default_subjects(
                            (select c.name from public.classes c where c.id = v_class))) x)
  on conflict do nothing;

  perform public.onboarding_step_done(v_centre, 'batch');
  return v_batch;
end;
$$;

-- Steps 6 and 7 save through create-account and import-students; the app
-- marks them done here afterwards.
create or replace function public.mark_onboarding_step(p_step text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_centre uuid := public.onboarding_centre();
begin
  if p_step not in ('staff', 'students') then
    raise exception 'Unknown step' using errcode = '23514';
  end if;
  perform public.onboarding_step_done(v_centre, p_step);
end;
$$;

-- "Skip for now" on the sign up done screen. That screen comes before the
-- owner sets a password (the first-login gate), so this checks the
-- account role rather than the gated my_role().
create or replace function public.skip_onboarding()
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if public.my_account_role() is distinct from 'super_admin' then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  update public.centres c set onboarding_status = 'skipped'
  where c.id = public.my_centre() and c.onboarding_status = 'pending';
end;
$$;

create or replace function public.finish_onboarding()
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_centre uuid := public.onboarding_centre();
begin
  update public.centres c set onboarding_status = 'done' where c.id = v_centre;
end;
$$;

-- Helpers run as the definer functions above (app_definer), never alone.
revoke execute on function
  public.onboarding_centre(), public.onboarding_step_done(uuid, text),
  public.onboarding_apply_academics(uuid, text[]),
  public.onboarding_class_order(text), public.onboarding_default_subjects(text)
  from public, anon, authenticated;
grant execute on function
  public.onboarding_centre(), public.onboarding_step_done(uuid, text),
  public.onboarding_apply_academics(uuid, text[]),
  public.onboarding_class_order(text), public.onboarding_default_subjects(text)
  to app_definer;

revoke execute on function
  public.my_centre_setup(),
  public.save_centre_profile(text, text, text, text),
  public.save_centre_brand(text, text),
  public.save_onboarding_branches(jsonb),
  public.save_onboarding_academics(text, text[], text[]),
  public.save_onboarding_batch(text, text, smallint[], time, time, text),
  public.mark_onboarding_step(text),
  public.skip_onboarding(),
  public.finish_onboarding()
  from public, anon;
grant execute on function
  public.my_centre_setup(),
  public.save_centre_profile(text, text, text, text),
  public.save_centre_brand(text, text),
  public.save_onboarding_branches(jsonb),
  public.save_onboarding_academics(text, text[], text[]),
  public.save_onboarding_batch(text, text, smallint[], time, time, text),
  public.mark_onboarding_step(text),
  public.skip_onboarding(),
  public.finish_onboarding()
  to authenticated, service_role;

select public.adopt_definer_functions();
