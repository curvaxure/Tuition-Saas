-- Demo data for the staging project only: a tuition business that has
-- been running since June 2026, so every screen has something real to
-- show. Never run against a client's database.
--
-- Run after seed.sql:  npm run db:seed-demo
-- Runs once: each part stops if its data already exists. All or nothing.
-- Run it again after a new part is added (e.g. teacher pay).
--
-- What it adds
--   Branches   Pune Central (PUNE), Kothrud (KOTH), Aundh (AUND, new),
--              with full addresses and phone numbers.
--   People     1 SuperAdmin (demo.owner26, now "Vikram Joshi"),
--              3 Admins (priya.kulkarni26 PUNE, sandeep.kale26 KOTH,
--              anjali.bhide26 AUND), 5 Teachers (rahul.deshmukh26,
--              sneha.patil26, amit.joshi26, kavita.deshpande26,
--              nikhil.gokhale26), 34 more students (37 in all) with
--              date of birth, school, full address and a parent.
--   Teaching   6 batches, weekly timetable from 15 June 2026 to the end
--              of the year, holidays, attendance for every past lecture,
--              class notes for the last weeks, assignments (graded,
--              waiting to grade, open), student and teacher leave (one
--              with substitutes), announcements.
--   Fees       Fee plans for every student; payments by UPI, cash, bank
--              and cheque with receipts; some paid in full, some with the
--              second installment overdue, a few with discounts.
--   Dashboard  Monthly snapshots June to December.
--
-- Every login uses the seed password (copied from priya.kulkarni26);
-- nobody has to change it at first sign-in. Every email address is
-- @example.com, and no email or push is queued. The leftover test
-- accounts (E2E, Mail Test, Test Admit, Reset Test) are deactivated.

-- act_as(null) goes back to the backend (no claims), so the centre
-- isolation policy lets the seed see every row of the demo centre.
create or replace function pg_temp.act_as(p_user uuid)
returns void
language sql
as $$
  select set_config(
    'request.jwt.claims',
    case when p_user is null then ''
         else json_build_object('sub', p_user, 'role', 'authenticated')::text end,
    true
  );
$$;

-- A login (auth user + identity) with the seed password.
create or replace function pg_temp.add_login(p_id uuid, p_username text, p_joined date)
returns void
language plpgsql
as $$
begin
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change
  )
  select '00000000-0000-0000-0000-000000000000', p_id, 'authenticated', 'authenticated',
         lower(p_username) || '@demo.login.tuition.test', u.encrypted_password, now(),
         '{"provider":"email","providers":["email"]}', '{}', p_joined::timestamptz, now(),
         '', '', '', ''
  from auth.users u
  where u.id = '00000000-0000-4000-8000-00000000c002';
  if not found then
    raise exception 'Run seed.sql first (priya.kulkarni26 is missing)';
  end if;
  insert into auth.identities (
    id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at
  ) values (
    gen_random_uuid(), p_id, p_id::text, 'email',
    jsonb_build_object('sub', p_id::text, 'email', lower(p_username) || '@demo.login.tuition.test',
                       'email_verified', true),
    now(), p_joined::timestamptz, now()
  );
end;
$$;

-- Every date of a weekly lecture, past ones too (series_slots skips the
-- past, as the app only ever adds lectures from now on).
create or replace function pg_temp.all_slots(
  p_weekday smallint, p_starts_at time, p_ends_at time, p_from date, p_to date
)
returns table (series_date date, starts_at timestamptz, ends_at timestamptz)
language sql
stable
as $$
  select d::date,
         (d::date + p_starts_at) at time zone 'Asia/Kolkata',
         (d::date + p_ends_at) at time zone 'Asia/Kolkata'
  from generate_series(p_from::timestamp, p_to::timestamp, interval '1 day') d
  where extract(isodow from d) = p_weekday;
$$;

-- A weekly lecture from 15 June 2026 to the end of the year, with all
-- its lectures (past ones too, unlike save_series).
create or replace function pg_temp.add_series(
  p_batch uuid, p_subject uuid, p_teacher uuid, p_room uuid,
  p_weekday smallint, p_starts time, p_ends time, p_by uuid
)
returns uuid
language plpgsql
as $$
declare
  v_id uuid;
begin
  insert into public.lecture_series (
    batch_id, subject_id, teacher_id, room_id, branch_id, academic_year_id,
    weekday, starts_at, ends_at, starts_on, ends_on, created_by, created_at
  )
  select p_batch, p_subject, p_teacher, p_room, b.branch_id, b.academic_year_id,
         p_weekday, p_starts, p_ends, '2026-06-15', y.ends_on, p_by, '2026-06-08'
  from public.batches b join public.academic_years y on y.id = b.academic_year_id
  where b.id = p_batch
  returning id into v_id;

  insert into public.lectures (
    series_id, series_date, batch_id, subject_id, teacher_id, room_id,
    branch_id, academic_year_id, starts_at, ends_at
  )
  select s.id, sl.series_date, s.batch_id, s.subject_id, s.teacher_id, s.room_id,
         s.branch_id, s.academic_year_id, sl.starts_at, sl.ends_at
  from public.lecture_series s
  cross join lateral pg_temp.all_slots(s.weekday, s.starts_at, s.ends_at, s.starts_on, s.ends_on) sl
  where s.id = v_id
  on conflict (series_id, series_date) do nothing;
  return v_id;
end;
$$;

-- A number from 0 to 99 that is always the same for the same text.
create or replace function pg_temp.roll(p_text text)
returns integer
language sql
immutable
as $$
  select (((hashtext(p_text))::bigint % 100 + 100) % 100)::integer;
$$;

create or replace function pg_temp.pay(
  p_plan uuid, p_amount bigint, p_mode text, p_paid_on date, p_n integer
)
returns void
language plpgsql
as $$
begin
  if p_amount <= 0 then
    return;
  end if;
  perform public.record_payment(
    p_plan,
    p_amount,
    p_mode,
    case p_mode
      when 'cheque' then 'Cheque ' || (204100 + p_n * 7)::text || ', SBI Deccan'
      when 'upi' then 'UPI ' || (630112450000 + p_n * 7919)::text
      when 'bank' then 'NEFT SBIN' || (2600000 + p_n * 311)::text
    end,
    p_paid_on
  );
end;
$$;

do $seed$
declare
  y constant uuid := '00000000-0000-4000-8000-00000000a001';
  pune constant uuid := '00000000-0000-4000-8000-00000000b001';
  koth constant uuid := '00000000-0000-4000-8000-00000000b002';
  aund constant uuid := '00000000-0000-4000-8000-0000000eb003';
  owner constant uuid := '00000000-0000-4000-8000-00000000c001';
  priya constant uuid := '00000000-0000-4000-8000-00000000c002';
  rahul constant uuid := '00000000-0000-4000-8000-00000000c003';
  sandeep constant uuid := '00000000-0000-4000-8000-0000000ec101';
  anjali constant uuid := '00000000-0000-4000-8000-0000000ec102';
  sneha constant uuid := '00000000-0000-4000-8000-0000000ec201';
  amit constant uuid := '00000000-0000-4000-8000-0000000ec202';
  kavita constant uuid := '00000000-0000-4000-8000-0000000ec203';
  nikhil constant uuid := '00000000-0000-4000-8000-0000000ec204';
  -- Subjects (per branch), classes, batches, rooms.
  p_maths constant uuid := '00000000-0000-4000-8000-00000000d401';
  p_sci constant uuid := '00000000-0000-4000-8000-00000000d402';
  p_eng constant uuid := '00000000-0000-4000-8000-00000000d403';
  k_maths constant uuid := '00000000-0000-4000-8000-00000000d404';
  k_sci constant uuid := '00000000-0000-4000-8000-0000000ed405';
  k_eng constant uuid := '00000000-0000-4000-8000-0000000ed406';
  a_maths constant uuid := '00000000-0000-4000-8000-0000000ed407';
  a_sci constant uuid := '00000000-0000-4000-8000-0000000ed408';
  a_eng constant uuid := '00000000-0000-4000-8000-0000000ed409';
  b_p10 constant uuid := '00000000-0000-4000-8000-00000000d501';
  b_p9 constant uuid := '00000000-0000-4000-8000-00000000d502';
  b_k10 constant uuid := '00000000-0000-4000-8000-00000000d503';
  b_k9 constant uuid := '00000000-0000-4000-8000-0000000ed504';
  b_a8 constant uuid := '00000000-0000-4000-8000-0000000ed505';
  b_a10 constant uuid := '00000000-0000-4000-8000-0000000ed506';
  c_a10 constant uuid := '00000000-0000-4000-8000-0000000ed306';
  r_p1 constant uuid := '00000000-0000-4000-8000-00000000d201';
  r_p2 constant uuid := '00000000-0000-4000-8000-00000000d202';
  r_khall constant uuid := '00000000-0000-4000-8000-00000000d203';
  r_k2 constant uuid := '00000000-0000-4000-8000-0000000ed202';
  r_aa constant uuid := '00000000-0000-4000-8000-0000000ed204';
  r_ab constant uuid := '00000000-0000-4000-8000-0000000ed205';
  st record;
  v_id uuid;
  v_no text;
  v_plan uuid;
  v_admin uuid;
  v_fee public.batch_fees;
  v_paid1 date;
  v_series uuid;
  v_leave uuid;
  v_lecture uuid;
  v_month date;
  a record;
  v_asg uuid;
  v_titles text[];
  n integer := 0;
begin
  if exists (select 1 from public.profiles where id = sandeep) then
    raise notice 'Demo data is already loaded; nothing to do.';
    return;
  end if;

  -- Test accounts left over from earlier checks: switched off, so they
  -- get no attendance, fees or homework below.
  update public.profiles set is_active = false
  where username in ('e2e.newmznkl', 'mail.test1jqo5', 'test.admit.zz', 'e2e.tchmznkl', 'reset.testribz');

  ---------------------------------------------------------------------
  -- Branches, rooms, classes, subjects, batches, fees, holidays
  ---------------------------------------------------------------------
  update public.branches set
    address = '2nd Floor, Sai Plaza, 1186/A Fergusson College Road, Shivajinagar, Pune, Maharashtra 411005',
    phone = '+91 20 2553 4410'
  where id = pune;
  update public.branches set
    address = 'Shop 5-8, Shreeji Arcade, Karve Road, near Kothrud Bus Depot, Kothrud, Pune, Maharashtra 411038',
    phone = '+91 20 2546 7781'
  where id = koth;
  insert into public.branches (id, code, name, address, phone)
  values (aund, 'AUND', 'Aundh',
          '1st Floor, Westend Square, ITI Road, Aundh, Pune, Maharashtra 411007', '+91 20 2588 3092');
  insert into public.branding (branch_id, receipt_footer)
  values (aund, 'Fees once paid are not refundable except as per the centre''s refund policy.');

  update public.rooms set name = 'Room 1 (Ground floor)' where id = r_p1;
  update public.rooms set name = 'Room 2 (Lab)' where id = r_p2;
  insert into public.rooms (id, branch_id, name, capacity) values
    (r_k2, koth, 'Room 2', 30),
    (r_aa, aund, 'Room A', 35),
    (r_ab, aund, 'Room B', 30);

  insert into public.classes (id, branch_id, name, sort_order) values
    ('00000000-0000-4000-8000-0000000ed304', koth, 'Class 9', 9),
    ('00000000-0000-4000-8000-0000000ed305', aund, 'Class 8', 8),
    (c_a10, aund, 'Class 10', 10);

  insert into public.subjects (id, branch_id, name) values
    (k_sci, koth, 'Science'),
    (k_eng, koth, 'English'),
    (a_maths, aund, 'Mathematics'),
    (a_sci, aund, 'Science'),
    (a_eng, aund, 'English');

  insert into public.batches (id, branch_id, academic_year_id, class_id, board_id, medium_id, shift, name) values
    (b_k9, koth, y, '00000000-0000-4000-8000-0000000ed304',
     '00000000-0000-4000-8000-00000000d001', '00000000-0000-4000-8000-00000000d101',
     'evening', '9 CBSE Evening'),
    (b_a8, aund, y, '00000000-0000-4000-8000-0000000ed305',
     '00000000-0000-4000-8000-00000000d001', '00000000-0000-4000-8000-00000000d101',
     'morning', '8 CBSE Morning'),
    (b_a10, aund, y, c_a10,
     '00000000-0000-4000-8000-00000000d002', '00000000-0000-4000-8000-00000000d102',
     'evening', '10 State Semi-English Evening');

  insert into public.batch_subjects (batch_id, subject_id) values
    (b_k10, k_sci), (b_k10, k_eng),
    (b_k9, k_maths), (b_k9, k_sci),
    (b_a8, a_maths), (b_a8, a_sci), (b_a8, a_eng),
    (b_a10, a_maths), (b_a10, a_sci)
  on conflict do nothing;

  insert into public.batch_fees (
    batch_id, installment_1_paise, installment_1_due_on, installment_2_paise, installment_2_due_on
  ) values
    (b_k9, 1600000, '2026-06-15', 1400000, '2026-11-15'),
    (b_a8, 1400000, '2026-06-15', 1100000, '2026-11-15'),
    (b_a10, 2000000, '2026-06-15', 1700000, '2026-11-15')
  on conflict do nothing;

  insert into public.batch_holidays (batch_id, starts_on, ends_on, reason)
  select b, h.starts_on, h.ends_on, h.reason
  from unnest(array[b_p10, b_p9, b_k10, b_k9, b_a8, b_a10]) as b
  cross join (values
    ('2026-08-15'::date, '2026-08-15'::date, 'Independence Day'),
    ('2026-09-14', '2026-09-14', 'Ganesh Chaturthi'),
    ('2026-10-02', '2026-10-02', 'Gandhi Jayanti'),
    ('2026-12-25', '2026-12-25', 'Christmas')
  ) as h (starts_on, ends_on, reason)
  where not exists (
    select 1 from public.batch_holidays x
    where x.batch_id = b and daterange(x.starts_on, x.ends_on, '[]') && daterange(h.starts_on, h.ends_on, '[]')
  );
  insert into public.batch_holidays (batch_id, starts_on, ends_on, reason)
  select b, '2026-11-07', '2026-11-11', 'Diwali break'
  from unnest(array[b_k10, b_k9, b_a8, b_a10]) as b
  where not exists (
    select 1 from public.batch_holidays x
    where x.batch_id = b and daterange(x.starts_on, x.ends_on, '[]') && daterange('2026-11-07', '2026-11-11', '[]')
  );

  ---------------------------------------------------------------------
  -- Staff
  ---------------------------------------------------------------------
  update public.profiles set full_name = 'Vikram Joshi', contact_email = 'vikram.joshi@example.com',
    contact_phone = '+91 98220 41100'
  where id = owner;
  update public.profiles set contact_email = 'priya.kulkarni@example.com', contact_phone = '+91 98220 41101'
  where id = priya;
  update public.profiles set contact_email = 'rahul.deshmukh@example.com', contact_phone = '+91 98220 41201'
  where id = rahul;

  perform pg_temp.add_login(sandeep, 'sandeep.kale26', '2026-05-20');
  perform pg_temp.add_login(anjali, 'anjali.bhide26', '2026-05-25');
  perform pg_temp.add_login(sneha, 'sneha.patil26', '2026-05-28');
  perform pg_temp.add_login(amit, 'amit.joshi26', '2026-05-28');
  perform pg_temp.add_login(kavita, 'kavita.deshpande26', '2026-06-01');
  perform pg_temp.add_login(nikhil, 'nikhil.gokhale26', '2026-06-02');

  insert into public.profiles (id, role, username, full_name, must_change_password, contact_email, contact_phone, created_at)
  values
    (sandeep, 'admin', 'sandeep.kale26', 'Sandeep Kale', false, 'sandeep.kale@example.com', '+91 98220 41102', '2026-05-20'),
    (anjali, 'admin', 'anjali.bhide26', 'Anjali Bhide', false, 'anjali.bhide@example.com', '+91 98220 41103', '2026-05-25'),
    (sneha, 'teacher', 'sneha.patil26', 'Sneha Patil', false, 'sneha.patil@example.com', '+91 98220 41202', '2026-05-28'),
    (amit, 'teacher', 'amit.joshi26', 'Amit Joshi', false, 'amit.joshi@example.com', '+91 98220 41203', '2026-05-28'),
    (kavita, 'teacher', 'kavita.deshpande26', 'Kavita Deshpande', false, 'kavita.deshpande@example.com', '+91 98220 41204', '2026-06-01'),
    (nikhil, 'teacher', 'nikhil.gokhale26', 'Nikhil Gokhale', false, 'nikhil.gokhale@example.com', '+91 98220 41205', '2026-06-02');

  insert into public.staff_branches (user_id, branch_id) values
    (sandeep, koth), (anjali, aund),
    (sneha, pune), (sneha, aund),
    (amit, pune), (amit, koth), (amit, aund),
    (kavita, koth),
    (nikhil, aund);

  -- Sandeep has every switch; Anjali runs Aundh without teacher pay and reports.
  insert into public.admin_permissions (user_id, permission)
  select sandeep, p from unnest(array[
    'fees', 'teacher_pay', 'accounts', 'academics', 'enquiries', 'reports', 'announcements'
  ]) as p
  union all
  select anjali, p from unnest(array['fees', 'accounts', 'academics', 'announcements']) as p;

  insert into public.teachers (id, pay_model, rate_paise) values
    (sneha, 'per_lecture', 55000),
    (amit, 'per_hour', 50000),
    (kavita, 'fixed_monthly', 3500000),
    (nikhil, 'per_lecture', 50000);

  insert into public.teacher_subjects (teacher_id, subject_id) values
    (sneha, p_sci), (sneha, a_sci),
    (amit, p_eng), (amit, k_eng), (amit, a_eng),
    (kavita, k_maths), (kavita, k_sci),
    (nikhil, a_maths), (nikhil, a_sci)
  on conflict do nothing;

  ---------------------------------------------------------------------
  -- Who teaches what, and the weekly timetable
  ---------------------------------------------------------------------
  insert into public.teacher_assignments (teacher_id, batch_id, subject_id, branch_id, academic_year_id, starts_on)
  select t, b, s, bt.branch_id, y, '2026-06-15'
  from (values
    (rahul, b_p10, p_maths), (sneha, b_p10, p_sci), (amit, b_p10, p_eng),
    (sneha, b_p9, p_sci),
    (rahul, b_k10, k_maths), (kavita, b_k10, k_sci), (amit, b_k10, k_eng),
    (kavita, b_k9, k_maths), (kavita, b_k9, k_sci),
    (nikhil, b_a8, a_maths), (sneha, b_a8, a_sci), (amit, b_a8, a_eng),
    (nikhil, b_a10, a_maths), (sneha, b_a10, a_sci)
  ) as x (t, b, s)
  join public.batches bt on bt.id = x.b
  where not exists (
    select 1 from public.teacher_assignments ta
    where ta.teacher_id = x.t and ta.batch_id = x.b and ta.subject_id = x.s
  );

  -- Rahul already teaches 9 State Evening Maths on Mondays (added while
  -- testing, from 11 December): give him the months before as well.
  if not exists (
    select 1 from public.teacher_assignments ta
    where ta.teacher_id = rahul and ta.batch_id = b_p9 and ta.subject_id = p_maths
      and ta.starts_on <= '2026-06-15'
  ) then
    insert into public.teacher_assignments (teacher_id, batch_id, subject_id, branch_id, academic_year_id, starts_on, ends_on)
    select rahul, b_p9, p_maths, pune, y, '2026-06-15',
           (select min(ta.starts_on) - 1 from public.teacher_assignments ta
            where ta.teacher_id = rahul and ta.batch_id = b_p9 and ta.subject_id = p_maths);
  end if;

  select s.id into v_series from public.lecture_series s
  where s.batch_id = b_p9 and s.subject_id = p_maths and s.teacher_id = rahul and s.weekday = 1
  limit 1;
  if v_series is null then
    perform pg_temp.add_series(b_p9, p_maths, rahul, r_p1, 1::smallint, '16:00', '17:00', priya);
  else
    insert into public.lectures (
      series_id, series_date, batch_id, subject_id, teacher_id, room_id,
      branch_id, academic_year_id, starts_at, ends_at
    )
    select s.id, sl.series_date, s.batch_id, s.subject_id, s.teacher_id, s.room_id,
           s.branch_id, s.academic_year_id, sl.starts_at, sl.ends_at
    from public.lecture_series s
    cross join lateral pg_temp.all_slots(s.weekday, s.starts_at, s.ends_at, '2026-06-15', s.starts_on - 1) sl
    where s.id = v_series
    on conflict (series_id, series_date) do nothing;
    update public.lecture_series set starts_on = '2026-06-15' where id = v_series;
  end if;

  perform pg_temp.add_series(x.b, x.s, x.t, x.r, x.w::smallint, x.f::time, x.e::time, x.by)
  from (values
    -- Pune Central, 10 CBSE Morning
    (b_p10, p_maths, rahul, r_p1, 1, '07:00', '08:00', priya),
    (b_p10, p_maths, rahul, r_p1, 4, '07:00', '08:00', priya),
    (b_p10, p_sci, sneha, r_p1, 2, '07:00', '08:00', priya),
    (b_p10, p_sci, sneha, r_p1, 5, '07:00', '08:00', priya),
    (b_p10, p_eng, amit, r_p1, 3, '07:00', '08:00', priya),
    (b_p10, p_eng, amit, r_p1, 6, '07:00', '08:00', priya),
    -- Pune Central, 9 State Evening (Monday Maths exists)
    (b_p9, p_maths, rahul, r_p1, 4, '16:00', '17:00', priya),
    (b_p9, p_sci, sneha, r_p2, 2, '16:00', '17:00', priya),
    (b_p9, p_sci, sneha, r_p2, 5, '16:00', '17:00', priya),
    -- Kothrud, 10 CBSE Evening
    (b_k10, k_maths, rahul, r_khall, 1, '18:00', '19:00', sandeep),
    (b_k10, k_maths, rahul, r_khall, 3, '18:00', '19:00', sandeep),
    (b_k10, k_sci, kavita, r_khall, 2, '18:00', '19:00', sandeep),
    (b_k10, k_sci, kavita, r_khall, 5, '18:00', '19:00', sandeep),
    (b_k10, k_eng, amit, r_khall, 4, '18:00', '19:00', sandeep),
    (b_k10, k_eng, amit, r_khall, 6, '17:00', '18:00', sandeep),
    -- Kothrud, 9 CBSE Evening
    (b_k9, k_maths, kavita, r_k2, 1, '17:00', '18:00', sandeep),
    (b_k9, k_maths, kavita, r_k2, 3, '17:00', '18:00', sandeep),
    (b_k9, k_sci, kavita, r_k2, 2, '17:00', '18:00', sandeep),
    (b_k9, k_sci, kavita, r_k2, 4, '17:00', '18:00', sandeep),
    -- Aundh, 8 CBSE Morning
    (b_a8, a_maths, nikhil, r_aa, 1, '08:00', '09:00', anjali),
    (b_a8, a_maths, nikhil, r_aa, 4, '08:00', '09:00', anjali),
    (b_a8, a_sci, sneha, r_aa, 2, '08:30', '09:30', anjali),
    (b_a8, a_sci, sneha, r_aa, 5, '08:30', '09:30', anjali),
    (b_a8, a_eng, amit, r_aa, 3, '08:30', '09:30', anjali),
    (b_a8, a_eng, amit, r_aa, 6, '08:30', '09:30', anjali),
    -- Aundh, 10 State Semi-English Evening
    (b_a10, a_maths, nikhil, r_ab, 1, '17:00', '18:00', anjali),
    (b_a10, a_maths, nikhil, r_ab, 3, '17:00', '18:00', anjali),
    (b_a10, a_maths, nikhil, r_ab, 5, '17:00', '18:00', anjali),
    (b_a10, a_sci, sneha, r_ab, 2, '19:00', '20:00', anjali),
    (b_a10, a_sci, sneha, r_ab, 4, '19:00', '20:00', anjali)
  ) as x (b, s, t, r, w, f, e, by);

  ---------------------------------------------------------------------
  -- Students
  ---------------------------------------------------------------------
  -- att: how often absent / late (in 100); fee: full, inst1 (second
  -- installment not paid yet), part (part of the first), none.
  create temp table demo_students (
    n integer primary key,
    batch_id uuid, full_name text, dob date, school text,
    parent text, relation text, parent_phone text, student_phone text,
    address text, joined date, absent_pct integer, late_pct integer,
    fee text, discount bigint, scholarship bigint, adjust_note text,
    id uuid
  ) on commit drop;

  insert into demo_students (n, batch_id, full_name, dob, school, parent, relation, parent_phone,
    student_phone, address, joined, absent_pct, late_pct, fee, discount, scholarship, adjust_note)
  values
    -- Pune Central, 10 CBSE Morning
    (1, b_p10, 'Aditya Kulkarni', '2011-03-14', 'St. Mary''s Convent School', 'Shailesh Kulkarni', 'father', '+91 98221 30411', '+91 70201 55102',
     'Flat 302, Sukhwani Heights, Model Colony, Shivajinagar, Pune, Maharashtra 411016', '2026-06-10', 3, 3, 'full', 0, 0, null),
    (2, b_p10, 'Sanika Joshi', '2011-07-22', 'Modern High School', 'Asmita Joshi', 'mother', '+91 98221 30418', null,
     '12, Prabhat Road, Lane 4, Erandwane, Pune, Maharashtra 411004', '2026-06-10', 2, 2, 'full', 0, 0, null),
    (3, b_p10, 'Rohan Mehta', '2011-01-09', 'DAV Public School', 'Hitesh Mehta', 'father', '+91 98221 30425', '+91 70201 55117',
     'B-7, Shubham Society, Bhandarkar Road, Deccan Gymkhana, Pune, Maharashtra 411004', '2026-06-11', 9, 6, 'inst1', 0, 0, null),
    (4, b_p10, 'Tanvi Deshpande', '2011-11-30', 'Abhinav Vidyalaya', 'Prachi Deshpande', 'mother', '+91 98221 30432', null,
     'Flat 11, Om Apartments, Gokhale Nagar, Pune, Maharashtra 411016', '2026-06-12', 2, 1, 'full', 0, 500000, 'Merit scholarship: 94% in Class 9'),
    (5, b_p10, 'Omkar Pawar', '2011-05-17', 'New English School', 'Sunil Pawar', 'father', '+91 98221 30439', '+91 70201 55131',
     '21/3, Ghole Road, near Shivajinagar Court, Pune, Maharashtra 411005', '2026-06-15', 22, 9, 'part', 0, 0, null),
    (6, b_p10, 'Ishita Rao', '2011-09-03', 'St. Mary''s Convent School', 'Lakshmi Rao', 'mother', '+91 98221 30446', null,
     'A-504, Kumar Pacific, Shankarsheth Road, Swargate, Pune, Maharashtra 411042', '2026-08-03', 8, 4, 'none', 0, 0, null),
    -- Pune Central, 9 State Evening
    (7, b_p9, 'Pranav Shinde', '2012-02-11', 'Saraswati Vidya Mandir', 'Ganesh Shinde', 'father', '+91 98221 30453', null,
     'Flat 4, Ganesh Apartments, Tilak Road, Sadashiv Peth, Pune, Maharashtra 411030', '2026-06-10', 3, 2, 'full', 0, 0, null),
    (8, b_p9, 'Gauri Bhosale', '2012-06-25', 'New English School', 'Vaishali Bhosale', 'mother', '+91 98221 30460', null,
     '488, Shaniwar Peth, near Omkareshwar Temple, Pune, Maharashtra 411030', '2026-06-10', 8, 5, 'inst1', 0, 0, null),
    (9, b_p9, 'Yash Jadhav', '2012-10-08', 'Modern High School', 'Rajesh Jadhav', 'father', '+91 98221 30467', '+91 70201 55166',
     'Room 7, Shivkrupa Chawl, Kasba Peth, Pune, Maharashtra 411011', '2026-06-13', 24, 10, 'part', 0, 0, null),
    (10, b_p9, 'Mrunal Kale', '2012-04-19', 'Abhinav Vidyalaya', 'Smita Kale', 'mother', '+91 98221 30474', null,
     'Flat 9, Shree Sai Residency, Karve Road, Erandwane, Pune, Maharashtra 411004', '2026-06-10', 2, 3, 'full', 180000, 0, 'Early admission discount'),
    (11, b_p9, 'Siddharth Naik', '2012-08-30', 'Saraswati Vidya Mandir', 'Prakash Naik', 'father', '+91 98221 30481', null,
     'B-12, Laxmi Narayan Society, Narayan Peth, Pune, Maharashtra 411030', '2026-07-06', 10, 6, 'inst1', 0, 0, null),
    -- Kothrud, 10 CBSE Evening
    (12, b_k10, 'Atharva Gokhale', '2011-04-02', 'Kendriya Vidyalaya', 'Mandar Gokhale', 'father', '+91 98221 30488', '+91 70201 55187',
     'Flat 203, Mayur Colony, Lane 3, Kothrud, Pune, Maharashtra 411038', '2026-06-10', 3, 2, 'full', 0, 0, null),
    (13, b_k10, 'Riya Bapat', '2011-08-16', 'Vidya Bhavan High School', 'Shilpa Bapat', 'mother', '+91 98221 30495', null,
     'C-12, Ideal Colony, Paud Road, Kothrud, Pune, Maharashtra 411038', '2026-06-10', 4, 2, 'full', 0, 0, null),
    (14, b_k10, 'Kunal Patil', '2011-12-05', 'DAV Public School', 'Sachin Patil', 'father', '+91 98221 30502', '+91 70201 55201',
     'Flat 6, Sahajanand Society, Karve Nagar, Pune, Maharashtra 411052', '2026-06-14', 9, 5, 'inst1', 0, 0, null),
    (15, b_k10, 'Anushka Limaye', '2011-02-27', 'Vidya Bhavan High School', 'Madhura Limaye', 'mother', '+91 98221 30509', null,
     'B-402, Kumar Parisar, Kothrud, Pune, Maharashtra 411038', '2026-06-11', 6, 4, 'full', 0, 0, null),
    (16, b_k10, 'Harsh Agarwal', '2011-06-13', 'Kendriya Vidyalaya', 'Rakesh Agarwal', 'father', '+91 98221 30516', '+91 70201 55215',
     'Plot 18, Dahanukar Colony, Kothrud, Pune, Maharashtra 411038', '2026-06-20', 21, 8, 'none', 0, 0, null),
    (17, b_k10, 'Shruti Kulkarni', '2011-10-21', 'Little Flower High School', 'Deepa Kulkarni', 'mother', '+91 98221 30523', null,
     'Flat 9, Shastri Nagar, near Kothrud Depot, Pune, Maharashtra 411038', '2026-06-10', 3, 3, 'part', 0, 0, null),
    -- Kothrud, 9 CBSE Evening
    (18, b_k9, 'Varad Ranade', '2012-01-15', 'Vidya Bhavan High School', 'Abhijit Ranade', 'father', '+91 98221 30530', null,
     'Flat 501, Surajya Apartments, Bhusari Colony, Kothrud, Pune, Maharashtra 411038', '2026-06-10', 3, 3, 'full', 0, 0, null),
    (19, b_k9, 'Neha Thakur', '2012-05-09', 'Little Flower High School', 'Pooja Thakur', 'mother', '+91 98221 30537', null,
     'D-3, Gandhi Bhavan Road, Kothrud, Pune, Maharashtra 411038', '2026-06-12', 9, 4, 'inst1', 0, 0, null),
    (20, b_k9, 'Arjun Nair', '2012-09-28', 'Kendriya Vidyalaya', 'Suresh Nair', 'father', '+91 98221 30544', null,
     'Flat 14, Nandanvan Society, Rambaug Colony, Kothrud, Pune, Maharashtra 411038', '2026-06-10', 2, 2, 'full', 0, 0, null),
    (21, b_k9, 'Saee Damle', '2012-03-07', 'DAV Public School', 'Rupali Damle', 'mother', '+91 98221 30551', null,
     'Flat 2, Mitra Mandal Society, Erandwane, Pune, Maharashtra 411004', '2026-08-17', 7, 4, 'inst1', 0, 0, null),
    (22, b_k9, 'Parth Sawant', '2012-11-19', 'Vidya Bhavan High School', 'Mahesh Sawant', 'father', '+91 98221 30558', null,
     'Room 12, Shivtirth Nagar, Paud Road, Kothrud, Pune, Maharashtra 411038', '2026-06-15', 20, 9, 'part', 0, 0, null),
    -- Aundh, 8 CBSE Morning
    (23, b_a8, 'Aarohi Mane', '2013-02-03', 'Sanskriti School', 'Kiran Mane', 'father', '+91 98221 30565', null,
     'Flat 702, Sindh Society, Aundh, Pune, Maharashtra 411007', '2026-06-10', 2, 3, 'full', 0, 0, null),
    (24, b_a8, 'Vihaan Chavan', '2013-07-12', 'St. Joseph''s High School', 'Neelam Chavan', 'mother', '+91 98221 30572', null,
     'B-3, Parihar Chowk, ITI Road, Aundh, Pune, Maharashtra 411007', '2026-06-10', 4, 2, 'full', 0, 0, null),
    (25, b_a8, 'Kriti Iyer', '2013-04-26', 'Sanskriti School', 'Ramesh Iyer', 'father', '+91 98221 30579', null,
     'Flat 401, Rohan Nilay, Baner Road, Aundh, Pune, Maharashtra 411007', '2026-06-11', 3, 3, 'inst1', 0, 0, null),
    (26, b_a8, 'Advait More', '2013-09-14', 'St. Joseph''s High School', 'Jyoti More', 'mother', '+91 98221 30586', null,
     'D-102, Sai Darshan, Pashan-Sus Road, Pashan, Pune, Maharashtra 411021', '2026-06-15', 9, 5, 'inst1', 0, 0, null),
    (27, b_a8, 'Myra Sethi', '2013-12-01', 'Sanskriti School', 'Gurpreet Sethi', 'father', '+91 98221 30593', null,
     'Flat 15, Sanewadi, Aundh, Pune, Maharashtra 411007', '2026-06-10', 6, 3, 'full', 250000, 0, 'Sibling studies at the Pune Central branch'),
    (28, b_a8, 'Rudra Wagh', '2013-05-20', 'Kendriya Vidyalaya', 'Dnyaneshwar Wagh', 'father', '+91 98221 30600', null,
     'A-603, Pride Purple Park, Baner, Pune, Maharashtra 411045', '2026-07-01', 18, 8, 'none', 0, 0, null),
    -- Aundh, 10 State Semi-English Evening
    (29, b_a10, 'Sakshi Gaikwad', '2011-03-28', 'New English School', 'Manisha Gaikwad', 'mother', '+91 98221 30607', '+91 70201 55306',
     'Flat 204, Shivam Residency, Bopodi, Pune, Maharashtra 411020', '2026-06-10', 3, 2, 'full', 0, 0, null),
    (30, b_a10, 'Tejas Kadam', '2011-08-09', 'Saraswati Vidya Mandir', 'Anil Kadam', 'father', '+91 98221 30614', '+91 70201 55313',
     'Room 3, Kadam Chawl, Aundh Gaon, Pune, Maharashtra 411007', '2026-06-12', 10, 6, 'inst1', 0, 0, null),
    (31, b_a10, 'Pooja Salunkhe', '2011-01-24', 'New English School', 'Vandana Salunkhe', 'mother', '+91 98221 30621', null,
     'Flat 8, Krishna Kunj, Spicer College Road, Aundh, Pune, Maharashtra 411007', '2026-06-10', 2, 2, 'full', 0, 0, null),
    (32, b_a10, 'Soham Kamble', '2011-10-11', 'Saraswati Vidya Mandir', 'Vijay Kamble', 'father', '+91 98221 30628', '+91 70201 55327',
     'B-14, Panchavati Society, Pashan Road, Pune, Maharashtra 411008', '2026-06-16', 12, 7, 'part', 0, 0, null),
    (33, b_a10, 'Aditi Bhagat', '2011-06-06', 'New English School', 'Sunita Bhagat', 'mother', '+91 98221 30635', null,
     'Flat 302, Ganga Heights, Aundh Road, Khadki, Pune, Maharashtra 411003', '2026-06-10', 1, 2, 'full', 0, 400000, 'Merit scholarship: 92% in Class 9'),
    (34, b_a10, 'Om Dhumal', '2011-12-17', 'Modern High School', 'Santosh Dhumal', 'father', '+91 98221 30642', '+91 70201 55341',
     'Room 21, Indira Vasahat, Aundh, Pune, Maharashtra 411007', '2026-06-18', 23, 9, 'inst1', 0, 0, null);

  for st in select ds.*, b.branch_id from demo_students ds join public.batches b on b.id = ds.batch_id order by ds.n loop
    v_id := ('00000000-0000-4000-8000-0000000ec' || lpad(to_hex(st.n), 3, '0'))::uuid;
    v_no := public.next_admission_no(st.branch_id, y);
    perform pg_temp.add_login(v_id, v_no, st.joined);
    insert into public.profiles (id, role, username, full_name, must_change_password, created_at)
    values (v_id, 'student', v_no, st.full_name, false, st.joined);
    insert into public.students (
      id, branch_id, admission_no, admitted_on, parent_name, parent_phone, parent_email,
      student_phone, date_of_birth, address, school_name, created_at
    ) values (
      v_id, st.branch_id, v_no, st.joined, st.parent, st.parent_phone,
      lower(replace(st.parent, ' ', '.')) || '@example.com',
      st.student_phone, st.dob, st.address, st.school, st.joined
    );
    insert into public.enrolments (student_id, batch_id, branch_id, academic_year_id, starts_on)
    values (v_id, st.batch_id, st.branch_id, y, st.joined);
    insert into public.consents (student_id, policy_version_id, method, given_by_name, relation, device)
    select v_id, v.id, 'app', st.parent, st.relation, 'Android phone'
    from public.policy_versions v where v.is_current;
    update demo_students set id = v_id where demo_students.n = st.n;
  end loop;

  -- The first seed students get full records too.
  update public.students set date_of_birth = '2012-05-04', school_name = 'Modern High School',
    address = 'Flat 6, Vrindavan Apartments, Apte Road, Deccan Gymkhana, Pune, Maharashtra 411004',
    student_phone = '+91 70201 55001'
  where id = '00000000-0000-4000-8000-00000000c004';
  update public.students set date_of_birth = '2011-02-19', school_name = 'St. Mary''s Convent School',
    address = 'B-301, Sundarban Society, Senapati Bapat Road, Pune, Maharashtra 411016'
  where id = '00000000-0000-4000-8000-00000000c005';
  update public.students set date_of_birth = '2012-12-08', school_name = 'St. Mary''s Convent School',
    address = 'B-301, Sundarban Society, Senapati Bapat Road, Pune, Maharashtra 411016'
  where id = '00000000-0000-4000-8000-00000000c006';

  ---------------------------------------------------------------------
  -- Student leave
  ---------------------------------------------------------------------
  insert into public.leave_requests (
    student_id, batch_id, branch_id, academic_year_id, from_date, to_date, reason,
    status, call_note, decided_by, decided_at, created_at
  )
  select ds.id, ds.batch_id, b.branch_id, y, l.f, l.t, l.reason, l.status, l.note, l.by, l.at, l.asked
  from (values
    (1, '2026-09-21'::date, '2026-09-23'::date, 'Going to our native place in Satara for a family function.',
     'approved', 'Spoke to his father; he will cover the Maths notes from a friend.', priya,
     '2026-09-18 11:20+05:30'::timestamptz, '2026-09-17 19:05+05:30'::timestamptz),
    (13, '2026-10-12', '2026-10-13', 'Viral fever, the doctor has advised two days of rest.',
     'approved', 'Mother called in the morning as well. Get well soon.', sandeep,
     '2026-10-12 09:40+05:30', '2026-10-12 07:55+05:30'),
    (9, '2026-11-23', '2026-11-24', 'Cousin''s wedding in Kolhapur.',
     'rejected', 'Unit test on 24th; father agreed he will attend and leave after class.', priya,
     '2026-11-20 17:10+05:30', '2026-11-19 21:30+05:30'),
    (31, '2026-12-03', '2026-12-04', 'School sports day practice in the evening.',
     'withdrawn', null, null, null, '2026-11-30 18:45+05:30'),
    (25, '2026-12-17', '2026-12-18', 'School annual day practice till late in the morning.',
     'pending', null, null, null, '2026-12-12 20:15+05:30'),
    (18, '2026-12-21', '2026-12-22', 'Family trip to Mahabaleshwar during the school break.',
     'pending', null, null, null, '2026-12-13 09:10+05:30')
  ) as l (n, f, t, reason, status, note, by, at, asked)
  join demo_students ds on ds.n = l.n
  join public.batches b on b.id = ds.batch_id;

  ---------------------------------------------------------------------
  -- Teacher leave: Kavita had fever (substitutes and one cancellation),
  -- Nikhil's request during unit tests was turned down, Amit waits.
  ---------------------------------------------------------------------
  insert into public.teacher_leaves (teacher_id, from_date, to_date, reason, status, decision_note, decided_by, decided_at, created_at)
  values (kavita, '2026-09-28', '2026-09-29', 'Viral fever; the doctor has advised rest for two days.',
          'approved', 'Get well soon. Rahul sir and Amit sir will take your Kothrud lectures.', sandeep,
          '2026-09-27 20:30+05:30', '2026-09-27 19:45+05:30')
  returning id into v_leave;

  perform set_config('app.change_reason', 'Substitute for Kavita Deshpande', true);
  for a in
    select l.id, l.batch_id, x.sub
    from public.lectures l
    join (values (b_k9, '2026-09-28'::date, rahul), (b_k9, '2026-09-29'::date, amit)) as x (b, d, sub)
      on l.batch_id = x.b and (l.starts_at at time zone 'Asia/Kolkata')::date = x.d
    where l.teacher_id = kavita
  loop
    insert into public.substitutions (lecture_id, branch_id, original_teacher_id, substitute_teacher_id, leave_id, set_by)
    values (a.id, koth, kavita, a.sub, v_leave, sandeep);
    update public.lectures set teacher_id = a.sub, is_custom = true where id = a.id;
  end loop;
  perform set_config('app.change_reason', 'Teacher on leave; extra class on Sunday 4 October', true);
  update public.lectures set status = 'cancelled', cancel_reason = 'Teacher on leave; extra class on Sunday 4 October'
  where batch_id = b_k10 and teacher_id = kavita
    and (starts_at at time zone 'Asia/Kolkata')::date = '2026-09-29';
  perform set_config('app.change_reason', '', true);

  insert into public.teacher_leaves (teacher_id, from_date, to_date, reason, status, decision_note, decided_by, decided_at, created_at)
  values
    (nikhil, '2026-11-23', '2026-11-24', 'Personal work at my home town.',
     'rejected', 'Unit tests are that week. Please take these days after 28 November.', anjali,
     '2026-11-18 12:05+05:30', '2026-11-17 22:10+05:30'),
    (amit, '2026-12-23', '2026-12-24', 'My brother''s wedding in Nashik.',
     'pending', null, null, null, '2026-12-11 21:40+05:30');

  ---------------------------------------------------------------------
  -- Attendance for every past lecture. Kothrud's Saturday English
  -- lecture of 12 December is left unmarked, as it would be in real use.
  ---------------------------------------------------------------------
  insert into public.attendance (lecture_id, student_id, batch_id, branch_id, academic_year_id, status, marked_by, marked_at)
  select l.id, r.student_id, l.batch_id, l.branch_id, l.academic_year_id,
         case
           when public.on_leave(r.student_id, l.starts_at) then 'on_leave'
           when pg_temp.roll(l.id::text || r.student_id::text) < coalesce(ds.absent_pct, 3) then 'absent'
           when pg_temp.roll(l.id::text || r.student_id::text) < coalesce(ds.absent_pct, 3) + coalesce(ds.late_pct, 3) then 'late'
           else 'present'
         end,
         l.teacher_id,
         l.starts_at + interval '8 minutes'
  from public.lectures l
  cross join lateral public.lecture_roster(l.id) r
  join public.profiles p on p.id = r.student_id and p.is_active
  left join demo_students ds on ds.id = r.student_id
  where l.academic_year_id = y
    and l.status = 'scheduled'
    and l.starts_at < now()
    and not public.lecture_on_holiday(l.batch_id, l.starts_at)
    and not (l.batch_id = b_k10 and (l.starts_at at time zone 'Asia/Kolkata')::date = '2026-12-12')
  on conflict do nothing;

  ---------------------------------------------------------------------
  -- Fees: a plan for every student without one, then payments made by
  -- the branch's Admin on the day the family paid.
  ---------------------------------------------------------------------
  for st in
    select s.id, e.batch_id, e.branch_id, e.starts_on, ds.n, coalesce(ds.fee, 'full') as fee,
           coalesce(ds.discount, 0) as discount, coalesce(ds.scholarship, 0) as scholarship, ds.adjust_note
    from public.students s
    join public.enrolments e on e.student_id = s.id and e.status = 'active' and e.academic_year_id = y
    join public.profiles p on p.id = s.id and p.is_active
    left join demo_students ds on ds.id = s.id
    where s.id in (select id from demo_students)
       or s.id in ('00000000-0000-4000-8000-00000000c004', '00000000-0000-4000-8000-00000000c005',
                   '00000000-0000-4000-8000-00000000c006')
    order by s.admission_no
  loop
    v_admin := case st.branch_id when pune then priya when koth then sandeep else anjali end;
    perform pg_temp.act_as(v_admin);
    select fp.id into v_plan from public.fee_plans fp where fp.student_id = st.id and fp.academic_year_id = y;
    if v_plan is not null then
      continue; -- made while testing; leave it as it is
    end if;
    v_plan := public.create_fee_plan(st.id, st.discount, st.scholarship, 0, st.adjust_note);
    select * into v_fee from public.batch_fees where batch_id = st.batch_id;
    n := n + 1;
    v_paid1 := greatest(st.starts_on, '2026-06-08'::date) + (n % 6);
    if st.fee = 'full' then
      perform pg_temp.pay(v_plan, least(v_fee.installment_1_paise,
        (select outstanding_paise from public.fee_plan_totals(v_plan))),
        (array['upi', 'cash', 'bank', 'cheque'])[1 + n % 4], v_paid1, n);
      perform pg_temp.pay(v_plan, (select outstanding_paise from public.fee_plan_totals(v_plan)),
        (array['upi', 'bank', 'upi', 'cash'])[1 + n % 4], ('2026-11-03'::date + (n % 11)), n + 100);
    elsif st.fee = 'inst1' then
      perform pg_temp.pay(v_plan, least(v_fee.installment_1_paise,
        (select outstanding_paise from public.fee_plan_totals(v_plan))),
        (array['upi', 'cash', 'cheque', 'bank'])[1 + n % 4], v_paid1, n);
    elsif st.fee = 'part' then
      perform pg_temp.pay(v_plan, (round(v_fee.installment_1_paise * 0.6 / 10000) * 10000)::bigint, 'cash', v_paid1, n);
      perform pg_temp.pay(v_plan, (round(v_fee.installment_1_paise * 0.25 / 10000) * 10000)::bigint, 'upi',
        '2026-09-10'::date + (n % 9), n + 100);
    end if;
  end loop;
  perform pg_temp.act_as(null);

  ---------------------------------------------------------------------
  -- Assignments: one graded, one waiting to be graded, and an open one
  -- for the Class 10 batches.
  ---------------------------------------------------------------------
  for a in
    select ta.teacher_id, ta.batch_id, ta.subject_id, b.branch_id, su.name as subject, c.sort_order as level
    from public.teacher_assignments ta
    join public.batches b on b.id = ta.batch_id
    join public.classes c on c.id = b.class_id
    join public.subjects su on su.id = ta.subject_id
    where ta.academic_year_id = y and ta.ends_on is null
      and ta.batch_id in (b_p10, b_p9, b_k10, b_k9, b_a8, b_a10)
    order by b.name, su.name
  loop
    v_titles := case
      when a.subject = 'Mathematics' and a.level = 10 then array['Quadratic equations: Exercise 4.3', 'Arithmetic progressions practice set', 'Coordinate geometry worksheet']
      when a.subject = 'Mathematics' and a.level = 9 then array['Polynomials: Exercise 2.4', 'Linear equations in two variables', 'Lines and angles problem set']
      when a.subject = 'Mathematics' then array['Rational numbers worksheet', 'Linear equations in one variable', 'Squares and square roots']
      when a.subject = 'Science' and a.level = 10 then array['Chemical reactions and equations worksheet', 'Light: reflection ray diagrams', 'Life processes short answers']
      when a.subject = 'Science' and a.level = 9 then array['Matter in our surroundings questions', 'Motion: numericals', 'Atoms and molecules: mole concept']
      when a.subject = 'Science' then array['Crop production: label the diagrams', 'Force and pressure questions', 'Microorganisms short notes']
      when a.level = 10 then array['Letter to the editor', 'Reported speech exercise', 'Summary: A Letter to God']
      else array['Diary entry: my first day at a new school', 'Tenses worksheet', 'Story writing from an outline']
    end;

    -- 1. Due 28 November, graded.
    insert into public.assignments (batch_id, subject_id, branch_id, academic_year_id, title, instructions, due_at, max_marks, created_by, created_at)
    values (a.batch_id, a.subject_id, a.branch_id, y, v_titles[1],
            'Write the answers in your classwork notebook and hand it in, or upload clear photos of every page.',
            '2026-11-28 20:00+05:30', 20, a.teacher_id, '2026-11-21 18:30+05:30')
    returning id into v_asg;
    insert into public.submissions (assignment_id, student_id, batch_id, branch_id, academic_year_id, note, submitted_at,
                                    marks, reply, graded_by, graded_at)
    select v_asg, r.student_id, a.batch_id, a.branch_id, y,
           case when pg_temp.roll(v_asg::text || r.student_id::text || 'n') < 30 then 'I was not sure about the last question.' end,
           '2026-11-26 19:00+05:30'::timestamptz + (pg_temp.roll(r.student_id::text || v_asg::text) || ' minutes')::interval * 25,
           greatest(6, 20 - (pg_temp.roll(v_asg::text || r.student_id::text || 'm') / 9) - coalesce(ds.absent_pct, 3) / 6),
           case when pg_temp.roll(v_asg::text || r.student_id::text || 'r') < 50 then 'Good work. Show the steps clearly next time.'
                else 'Well done.' end,
           a.teacher_id, '2026-11-30 21:00+05:30'
    from public.enrolments r
    join public.profiles p on p.id = r.student_id and p.is_active
    left join demo_students ds on ds.id = r.student_id
    where r.batch_id = a.batch_id and r.status = 'active'
      and pg_temp.roll(v_asg::text || r.student_id::text) >= 12 + coalesce(ds.absent_pct, 3);

    -- 2. Due 10 December, handed in, not graded yet.
    insert into public.assignments (batch_id, subject_id, branch_id, academic_year_id, title, instructions, due_at, max_marks, created_by, created_at)
    values (a.batch_id, a.subject_id, a.branch_id, y, v_titles[2],
            'Solve every question. Marks are for the method as well as the answer.',
            '2026-12-10 20:00+05:30', 25, a.teacher_id, '2026-12-03 18:30+05:30')
    returning id into v_asg;
    insert into public.submissions (assignment_id, student_id, batch_id, branch_id, academic_year_id, note, submitted_at)
    select v_asg, r.student_id, a.batch_id, a.branch_id, y,
           case when pg_temp.roll(v_asg::text || r.student_id::text || 'n') < 25 then 'Pages 3 and 4 are the corrections.' end,
           '2026-12-08 18:00+05:30'::timestamptz + (pg_temp.roll(r.student_id::text || v_asg::text) || ' minutes')::interval * 30
    from public.enrolments r
    join public.profiles p on p.id = r.student_id and p.is_active
    left join demo_students ds on ds.id = r.student_id
    where r.batch_id = a.batch_id and r.status = 'active'
      and pg_temp.roll(v_asg::text || r.student_id::text) >= 20 + coalesce(ds.absent_pct, 3);

    -- 3. Open, due next week (Class 10 only).
    if a.level = 10 then
      insert into public.assignments (batch_id, subject_id, branch_id, academic_year_id, title, instructions, due_at, max_marks, created_by, created_at)
      values (a.batch_id, a.subject_id, a.branch_id, y, v_titles[3],
              'Revision for the preliminary exam. Hand in before the lecture.',
              '2026-12-19 20:00+05:30', 30, a.teacher_id, '2026-12-12 19:00+05:30');
    end if;
  end loop;

  ---------------------------------------------------------------------
  -- Class notes for the lectures of the last three weeks
  ---------------------------------------------------------------------
  insert into public.class_notes (lecture_id, batch_id, subject_id, branch_id, academic_year_id, body, created_by, created_at)
  select l.id, l.batch_id, l.subject_id, l.branch_id, l.academic_year_id,
         'Covered: ' || (array[
           'worked examples from the textbook and two board-exam questions',
           'the remaining exercise questions; doubts cleared at the end',
           'a 15-minute quiz, then the answers discussed together',
           'revision of the previous chapter and common mistakes in the unit test',
           'the start of the next topic with notes on the board'
         ])[1 + pg_temp.roll(l.id::text) % 5]
         || '. Homework: ' || (array[
           'finish the exercise in the notebook.',
           'read the chapter again and write three questions you have.',
           'solve the worksheet given in class.',
           'learn the definitions for a short test next lecture.'
         ])[1 + pg_temp.roll(l.id::text || 'h') % 4],
         l.teacher_id, l.ends_at + interval '20 minutes'
  from public.lectures l
  where l.academic_year_id = y
    and l.status = 'scheduled'
    and l.starts_at between '2026-11-23' and now()
    and not public.lecture_on_holiday(l.batch_id, l.starts_at)
    and pg_temp.roll(l.id::text || 'note') < 70
    and not exists (select 1 from public.class_notes cn where cn.lecture_id = l.id);

  ---------------------------------------------------------------------
  -- Announcements
  ---------------------------------------------------------------------
  insert into public.announcements (branch_id, class_id, batch_id, audience_role, academic_year_id, title, body,
                                    status, publish_at, published_at, decided_by, decided_at, created_by, created_at)
  values
    (null, null, null, 'everyone', y, 'Diwali break',
     'Classes stay closed for Diwali. Kothrud and Aundh: 7 to 11 November. Pune Central: see your batch timetable. Wishing every family a very happy Diwali!',
     'published', null, '2026-10-28 10:00+05:30', null, null, owner, '2026-10-28 09:45+05:30'),
    (pune, null, null, 'everyone', y, 'Parent-teacher meeting on Saturday 19 December',
     'Parents of all Pune Central students are invited between 10 am and 1 pm. Each teacher will share unit test marks and attendance. Please bring the progress card.',
     'published', null, '2026-12-08 18:00+05:30', null, null, priya, '2026-12-08 17:40+05:30'),
    (koth, null, null, 'students', y, 'Second installment due on 15 November',
     'The second fee installment is due on 15 November. You can pay at the office by cash, UPI or cheque. Ask at the desk if you need the receipt emailed again.',
     'published', null, '2026-11-05 11:00+05:30', null, null, sandeep, '2026-11-05 10:50+05:30'),
    (aund, c_a10, null, 'everyone', y, 'Preliminary exam timetable',
     'The Class 10 preliminary exam runs from 4 to 9 January. Maths on 4 January, Science on 6 January. The full timetable is on the notice board.',
     'published', null, '2026-12-05 19:30+05:30', null, null, anjali, '2026-12-05 19:10+05:30'),
    (aund, null, b_a10, 'students', y, 'Bring your lab journal on Thursday',
     'We will complete the practicals on light. Bring the journal, a pencil and a scale.',
     'published', null, '2026-12-09 20:00+05:30', anjali, '2026-12-09 20:00+05:30', sneha, '2026-12-09 19:20+05:30'),
    (pune, null, b_p10, 'students', y, 'Extra Maths revision on Sunday 20 December',
     'An extra two-hour revision lecture for 10 CBSE Morning at 9 am in Room 1. Bring your doubts from the arithmetic progressions chapter.',
     'pending', null, null, null, null, rahul, '2026-12-12 21:05+05:30'),
    (null, null, null, 'everyone', y, 'Christmas holiday',
     'All branches are closed on Friday 25 December. Lectures resume on Saturday 26 December.',
     'scheduled', '2026-12-21 09:00+05:30', null, null, null, owner, '2026-12-11 12:00+05:30');

  ---------------------------------------------------------------------
  -- Monthly snapshots; nothing queued to send.
  ---------------------------------------------------------------------
  v_month := '2026-06-01';
  while v_month <= date_trunc('month', public.today_ist())::date loop
    perform public.snapshot_month(v_month);
    v_month := (v_month + interval '1 month')::date;
  end loop;

  delete from public.notification_outbox where created_at >= now();
  delete from public.notifications where created_at >= now();

  raise notice 'Demo data loaded: % students, % lectures, % attendance marks, % payments.',
    (select count(*) from public.students),
    (select count(*) from public.lectures),
    (select count(*) from public.attendance),
    (select count(*) from public.payments);
end
$seed$;

-- Teacher pay (Unit 28): June to November worked out and closed in every
-- branch, paid by bank transfer a few days after the month (November only
-- partly), December open. Runs once: it stops if any pay month exists.
do $pay$
declare
  v_branch record;
  v_month date;
  v_period uuid;
  v_line record;
  v_n integer := 0;
begin
  if exists (select 1 from public.pay_periods) then
    raise notice 'Teacher pay demo data is already loaded; nothing to do.';
    return;
  end if;
  if not public.feature_on('teacherPay') then
    raise notice 'Teacher pay is switched off; no pay demo data.';
    return;
  end if;

  for v_branch in
    select b.id,
           case b.code
             when 'PUNE' then '00000000-0000-4000-8000-00000000c002'::uuid
             when 'KOTH' then '00000000-0000-4000-8000-0000000ec101'::uuid
             else '00000000-0000-4000-8000-00000000c001'::uuid
           end as admin
    from public.branches b
    where b.code in ('PUNE', 'KOTH', 'AUND')
  loop
    perform pg_temp.act_as(v_branch.admin);
    v_month := '2026-06-01';
    while v_month <= date_trunc('month', public.today_ist())::date loop
      v_period := public.open_pay_period(v_branch.id, v_month);
      if v_month < date_trunc('month', public.today_ist())::date then
        perform public.close_pay_period(v_period);
        for v_line in
          select pl.id, pl.base_paise + pl.adjustment_paise as total, pl.pay_model
          from public.pay_lines pl where pl.period_id = v_period and pl.base_paise > 0
        loop
          v_n := v_n + 1;
          -- November: salaries paid, per-lecture pay half paid so far.
          if v_month < (date_trunc('month', public.today_ist()) - interval '1 month')::date
             or v_line.pay_model = 'fixed_monthly' then
            perform public.record_payout(v_line.id, v_line.total, 'bank',
              'NEFT HDFC' || (5100000 + v_n * 37)::text,
              ((v_month + interval '1 month')::date + 4), null);
          else
            perform public.record_payout(v_line.id, (round(v_line.total / 2.0 / 10000) * 10000)::bigint, 'upi',
              'UPI ' || (712004560000 + v_n * 5113)::text,
              least(public.today_ist(), (v_month + interval '1 month')::date + 6), 'First half; rest next week');
          end if;
        end loop;
      end if;
      v_month := (v_month + interval '1 month')::date;
    end loop;
  end loop;
  perform pg_temp.act_as(null);

  delete from public.notification_outbox where created_at >= now();
  delete from public.notifications where created_at >= now();
  raise notice 'Teacher pay demo data loaded: % months, % payouts.',
    (select count(*) from public.pay_periods), (select count(*) from public.payouts);
end
$pay$;

-- Late fees and refunds (Unit 29): Pune adds ₹100 seven days after a due
-- date, Kothrud ₹200 after five; Aundh has late fees off. The nightly job
-- runs once now, one Pune late fee is waived, and one Kothrud family gets
-- a refund. Runs once: it stops if any branch has a late-fee rule.
do $fines$
declare
  v_pune uuid := (select id from public.branches where code = 'PUNE');
  v_koth uuid := (select id from public.branches where code = 'KOTH');
  v_fine uuid;
  v_plan uuid;
  v_paid bigint;
begin
  if exists (select 1 from public.fee_fine_settings) then
    raise notice 'Late fee demo data is already loaded; nothing to do.';
    return;
  end if;

  perform pg_temp.act_as('00000000-0000-4000-8000-00000000c002');
  perform public.save_fine_settings(v_pune, true, 7, 10000);
  perform pg_temp.act_as('00000000-0000-4000-8000-0000000ec101');
  perform public.save_fine_settings(v_koth, true, 5, 20000);
  perform pg_temp.act_as(null);

  perform public.apply_late_fines();

  select a.id into v_fine
  from public.fee_adjustments a join public.fee_plans fp on fp.id = a.plan_id
  where a.installment_id is not null and fp.branch_id = v_pune
  order by a.created_at, a.id limit 1;
  if v_fine is not null then
    perform pg_temp.act_as('00000000-0000-4000-8000-00000000c002');
    perform public.waive_fine(v_fine, 'Paid by cheque on the due date; it cleared late');
  end if;

  select fp.id, sum(p.amount_paise) into v_plan, v_paid
  from public.fee_plans fp join public.payments p on p.plan_id = fp.id
  where fp.branch_id = v_koth
  group by fp.id having sum(p.amount_paise) >= 500000
  order by fp.id limit 1;
  if v_plan is not null then
    perform pg_temp.act_as('00000000-0000-4000-8000-0000000ec101');
    perform public.record_refund(v_plan, 250000, 'bank',
      'Dropped Chemistry after the first month', 'NEFT HDFC5209914', public.today_ist() - 9);
  end if;
  perform pg_temp.act_as(null);

  delete from public.notification_outbox where created_at >= now();
  delete from public.notifications where created_at >= now();
  raise notice 'Late fee demo data loaded: % late fees, % refunds.',
    (select count(*) from public.fee_adjustments where installment_id is not null),
    (select count(*) from public.refunds);
end
$fines$;

-- Quizzes (Unit 30): Rahul's 10 CBSE Morning Mathematics has a closed,
-- fully marked quiz, an open chapter test with written answers waiting
-- for marks, and a draft; Sneha's Science has an open multiple-choice
-- quiz. Students' answers vary. Runs once: it stops if any quiz exists.
do $quiz$
declare
  v_rahul uuid := '00000000-0000-4000-8000-00000000c003';
  v_sneha uuid := '00000000-0000-4000-8000-0000000ec201';
  v_batch uuid := '00000000-0000-4000-8000-00000000d501';
  v_maths uuid := '00000000-0000-4000-8000-00000000d401';
  v_science uuid := '00000000-0000-4000-8000-00000000d402';
  v_q1 uuid;
  v_q2 uuid;
  v_q3 uuid;
  v_s record;
  v_x uuid[];
  v_n integer := 0;
  v_att uuid;
begin
  if exists (select 1 from public.quizzes) then
    raise notice 'Quiz demo data is already loaded; nothing to do.';
    return;
  end if;
  if not public.feature_on('quizzes') then
    raise notice 'Quizzes are switched off; no quiz demo data.';
    return;
  end if;

  perform pg_temp.act_as(v_rahul);
  v_q1 := public.save_quiz(null, v_batch, v_maths, 'Quadratic equations: quick check',
    'Ten minutes. Do rough work in your notebook.', now() + interval '1 day', $j$[
      {"kind":"mcq","prompt":"The roots of x² − 5x + 6 = 0 are","options":["2 and 3","−2 and −3","1 and 6","−1 and −6"],"correct":1,"marks":1},
      {"kind":"mcq","prompt":"The discriminant of 2x² + 3x − 2 = 0 is","options":["7","25","−7","17"],"correct":2,"marks":1},
      {"kind":"mcq","prompt":"If one root of x² + kx − 8 = 0 is 2, then k is","options":["2","−2","4","−4"],"correct":1,"marks":1},
      {"kind":"written","prompt":"Solve 3x² − 5x + 2 = 0 by the quadratic formula. Show the steps.","marks":3}
    ]$j$::jsonb);
  perform public.publish_quiz(v_q1);
  v_q2 := public.save_quiz(null, v_batch, v_maths, 'Triangles: chapter test',
    'Answer all questions. Written answers need a reason for each step.', now() + interval '4 days', $j$[
      {"kind":"mcq","prompt":"In △ABC, DE ∥ BC with D on AB and E on AC. If AD = 2 cm, DB = 3 cm and AE = 4 cm, then EC is","options":["5 cm","6 cm","8 cm","4.5 cm"],"correct":2,"marks":1},
      {"kind":"mcq","prompt":"Two triangles are similar if their corresponding angles are","options":["supplementary","equal","complementary","in the ratio 1 : 2"],"correct":2,"marks":1},
      {"kind":"mcq","prompt":"The sides of a right triangle are 6 cm and 8 cm. The hypotenuse is","options":["10 cm","12 cm","14 cm","9 cm"],"correct":1,"marks":1},
      {"kind":"written","prompt":"State and prove the Basic Proportionality Theorem.","marks":5}
    ]$j$::jsonb);
  perform public.publish_quiz(v_q2);
  perform public.save_quiz(null, v_batch, v_maths, 'Statistics: revision quiz', null,
    now() + interval '10 days', $j$[
      {"kind":"mcq","prompt":"The mode of 2, 3, 3, 5, 7, 3, 8 is","options":["3","5","7","2"],"correct":1,"marks":1},
      {"kind":"written","prompt":"Find the mean of the first ten natural numbers.","marks":2}
    ]$j$::jsonb);
  perform pg_temp.act_as(v_sneha);
  v_q3 := public.save_quiz(null, v_batch, v_science, 'Light: reflection and refraction',
    'Multiple choice only. Marks show as soon as you submit.', now() + interval '3 days', $j$[
      {"kind":"mcq","prompt":"The focal length of a plane mirror is","options":["zero","infinite","25 cm","−25 cm"],"correct":2,"marks":1},
      {"kind":"mcq","prompt":"The refractive index of glass is 1.5. The speed of light in glass is","options":["3 × 10⁸ m/s","2 × 10⁸ m/s","1.5 × 10⁸ m/s","4.5 × 10⁸ m/s"],"correct":2,"marks":1},
      {"kind":"mcq","prompt":"A concave mirror forms a real, inverted image of the same size when the object is at","options":["F","C","beyond C","between F and P"],"correct":2,"marks":1},
      {"kind":"mcq","prompt":"Power of a lens of focal length 50 cm is","options":["+2 D","+0.5 D","−2 D","+50 D"],"correct":1,"marks":1},
      {"kind":"mcq","prompt":"Which colour of white light bends the most in a prism?","options":["Red","Yellow","Violet","Green"],"correct":3,"marks":1}
    ]$j$::jsonb);
  perform public.publish_quiz(v_q3);

  -- Students answer (most of the batch; a couple miss each quiz).
  for v_s in
    select e.student_id, row_number() over (order by pr.full_name) as k
    from public.enrolments e join public.profiles pr on pr.id = e.student_id
    where e.batch_id = v_batch and e.status = 'active' and pr.is_active
  loop
    perform pg_temp.act_as(v_s.student_id);
    if v_s.k <= 8 then
      select array_agg(x.id order by x.position) into v_x from public.quiz_questions x where x.quiz_id = v_q1;
      perform public.submit_quiz(v_q1, jsonb_build_array(
        jsonb_build_object('question_id', v_x[1], 'choice', case when v_s.k % 4 = 0 then 3 else 1 end),
        jsonb_build_object('question_id', v_x[2], 'choice', case when v_s.k % 3 = 0 then 1 else 2 end),
        jsonb_build_object('question_id', v_x[3], 'choice', case when v_s.k % 2 = 0 then 1 else 3 end),
        jsonb_build_object('question_id', v_x[4], 'text',
          'a = 3, b = −5, c = 2. D = 25 − 24 = 1. x = (5 ± 1) / 6, so x = 1 or x = 2/3.')));
    end if;
    if v_s.k between 2 and 6 then
      select array_agg(x.id order by x.position) into v_x from public.quiz_questions x where x.quiz_id = v_q2;
      perform public.submit_quiz(v_q2, jsonb_build_array(
        jsonb_build_object('question_id', v_x[1], 'choice', case when v_s.k = 4 then 1 else 2 end),
        jsonb_build_object('question_id', v_x[2], 'choice', 2),
        jsonb_build_object('question_id', v_x[3], 'choice', case when v_s.k = 5 then 2 else 1 end),
        jsonb_build_object('question_id', v_x[4], 'text',
          'If a line is drawn parallel to one side of a triangle meeting the other two sides at distinct points, it divides them in the same ratio. Proof: join BE and CD, compare the areas of △ADE, △BDE and △CDE; △BDE and △DEC are on the same base DE between the same parallels, so their areas are equal, hence AD/DB = AE/EC.')));
    end if;
    if v_s.k <= 9 then
      select array_agg(x.id order by x.position) into v_x from public.quiz_questions x where x.quiz_id = v_q3;
      perform public.submit_quiz(v_q3, jsonb_build_array(
        jsonb_build_object('question_id', v_x[1], 'choice', 2),
        jsonb_build_object('question_id', v_x[2], 'choice', case when v_s.k % 3 = 0 then 3 else 2 end),
        jsonb_build_object('question_id', v_x[3], 'choice', case when v_s.k % 4 = 1 then 1 else 2 end),
        jsonb_build_object('question_id', v_x[4], 'choice', case when v_s.k % 2 = 0 then 2 else 1 end),
        jsonb_build_object('question_id', v_x[5], 'choice', 3)));
    end if;
  end loop;

  -- Rahul marks the first quiz, then it closes.
  perform pg_temp.act_as(v_rahul);
  select array_agg(x.id order by x.position) into v_x from public.quiz_questions x where x.quiz_id = v_q1;
  for v_att in select a.id from public.quiz_attempts a where a.quiz_id = v_q1 order by a.id loop
    v_n := v_n + 1;
    perform public.grade_quiz_attempt(v_att,
      jsonb_build_array(jsonb_build_object('question_id', v_x[4], 'marks', (array[3, 2.5, 3, 2, 1.5, 3, 2.5, 2])[1 + (v_n - 1) % 8])),
      case when v_n % 3 = 0 then 'Check the sign of b in the formula.' end);
  end loop;
  perform pg_temp.act_as(null);
  update public.quizzes set closes_at = now() - interval '2 days',
    published_at = now() - interval '4 days', created_at = now() - interval '5 days'
  where id = v_q1;
  update public.quiz_attempts set submitted_at = now() - interval '3 days' - (random() * interval '5 hours'),
    graded_at = now() - interval '1 day'
  where quiz_id = v_q1;
  update public.quizzes set published_at = now() - interval '1 day', created_at = now() - interval '1 day'
  where id in (v_q2, v_q3);
  update public.quiz_attempts set submitted_at = now() - (random() * interval '20 hours')
  where quiz_id in (v_q2, v_q3);

  delete from public.notification_outbox where created_at >= now();
  delete from public.notifications where created_at >= now();
  raise notice 'Quiz demo data loaded: % quizzes, % attempts.',
    (select count(*) from public.quizzes), (select count(*) from public.quiz_attempts);
end
$quiz$;

-- Exams and marks (Unit 31): Pune's 10 CBSE Morning has Unit test 1 (July)
-- and the Mid-term (September), both marked with results published, and
-- Unit test 2 next week with no marks yet. Marks follow each student, so
-- strong students stay strong; one student missed one Mid-term paper.
-- Runs once: it stops if any exam exists.
do $exams$
declare
  v_priya uuid := '00000000-0000-4000-8000-00000000c002';
  v_batch uuid := '00000000-0000-4000-8000-00000000d501';
  v_subjects jsonb;
  v_exam uuid;
  v_es record;
  v_rows jsonb;
  v_e record;
begin
  if exists (select 1 from public.exams) then
    raise notice 'Exam demo data is already loaded; nothing to do.';
    return;
  end if;

  perform pg_temp.act_as(v_priya);
  for v_e in
    select * from (values
      (1, 'Unit test 1', date '2026-07-20', date '2026-07-22', 25, true),
      (2, 'Mid-term exam', date '2026-09-21', date '2026-09-26', 80, true),
      (3, 'Unit test 2', date '2026-12-21', date '2026-12-23', 25, false)
    ) as x(k, name, starts_on, ends_on, max_marks, marked)
  loop
    select jsonb_agg(jsonb_build_object(
             'subject_id', s.id, 'max_marks', v_e.max_marks,
             'pass_marks', ceil(v_e.max_marks * 0.35),
             'exam_date', v_e.starts_on + (s.n - 1) * case when v_e.k = 2 then 2 else 1 end)
           order by s.n)
      into v_subjects
    from (values ('00000000-0000-4000-8000-00000000d401'::uuid, 1),
                 ('00000000-0000-4000-8000-00000000d402'::uuid, 2),
                 ('00000000-0000-4000-8000-00000000d403'::uuid, 3)) as s(id, n);
    v_exam := public.save_exam(null, v_batch, v_e.name, v_e.starts_on, v_e.ends_on, v_subjects);
    if v_e.marked then
      for v_es in select es.id, es.subject_id, es.max_marks from public.exam_subjects es where es.exam_id = v_exam loop
        select jsonb_agg(case
                 when v_e.k = 2 and es_k.k = 3 and v_es.subject_id = '00000000-0000-4000-8000-00000000d402'
                   then jsonb_build_object('student_id', es_k.student_id, 'absent', true)
                 else jsonb_build_object('student_id', es_k.student_id, 'marks',
                   -- 45% to 98% of the maximum, in halves: the student's level plus a little per paper.
                   round(v_es.max_marks * (45 + (pg_temp.roll(es_k.student_id::text) * 40 / 99)
                     + pg_temp.roll(es_k.student_id::text || v_es.id::text) * 13 / 99) / 100.0 * 2) / 2)
               end)
          into v_rows
        from (select e.student_id, row_number() over (order by pr.full_name) as k
              from public.enrolments e join public.profiles pr on pr.id = e.student_id
              where e.batch_id = v_batch and e.status = 'active' and pr.is_active) as es_k;
        perform public.save_exam_marks(v_es.id, v_rows);
      end loop;
      perform public.publish_exam_results(v_exam);
    end if;
  end loop;
  perform pg_temp.act_as(null);
  update public.exams set results_published_at = ends_on + 10, created_at = starts_on - 14
  where results_published_at is not null;
  update public.exams set created_at = now() - interval '2 days' where results_published_at is null;

  delete from public.notification_outbox where created_at >= now();
  delete from public.notifications where created_at >= now();
  raise notice 'Exam demo data loaded: % exams, % marks.',
    (select count(*) from public.exams), (select count(*) from public.exam_marks);
end
$exams$;

-- Doubt forum (Unit 33): questions from 10 CBSE Morning in Mathematics
-- and Science over the last two weeks; most answered by Rahul or Sneha,
-- one with a follow-up, two still waiting. Runs once: it stops if any
-- doubt exists.
do $doubts$
declare
  v_rahul uuid := '00000000-0000-4000-8000-00000000c003';
  v_sneha uuid := '00000000-0000-4000-8000-0000000ec201';
  v_batch uuid := '00000000-0000-4000-8000-00000000d501';
  v_maths uuid := '00000000-0000-4000-8000-00000000d401';
  v_science uuid := '00000000-0000-4000-8000-00000000d402';
  v_students uuid[];
  v_d uuid;
  v_q record;
begin
  if exists (select 1 from public.doubts) then
    raise notice 'Doubt demo data is already loaded; nothing to do.';
    return;
  end if;
  if not public.feature_on('doubtForum') then
    raise notice 'The doubt forum is switched off; no doubt demo data.';
    return;
  end if;
  select array_agg(e.student_id order by pr.full_name) into v_students
  from public.enrolments e join public.profiles pr on pr.id = e.student_id
  where e.batch_id = v_batch and e.status = 'active' and pr.is_active;

  for v_q in
    select * from (values
      (1, v_maths, 13, 'In the quadratic formula, why do we divide by 2a and not just 2?', v_rahul,
       'Because the formula comes from completing the square on ax² + bx + c = 0. You first divide every term by a, so a stays in the denominator: x = (−b ± √D) / 2a. Try deriving it once from ax² + bx + c = 0 and you will see where 2a comes from.',
       'Got it, I tried it in my notebook. Thank you sir!'),
      (2, v_science, 11, 'Why does a pencil look bent when we put it in a glass of water?', v_sneha,
       'Light from the part of the pencil under water bends (refracts) when it comes out of water into air, because it travels faster in air. Your eye traces the light back in a straight line, so the pencil seems to be at a different place. See figure 10.10 in the textbook.',
       null),
      (3, v_maths, 9, 'For BPT, do the two triangles need to be similar first or is it the other way round?', v_rahul,
       'BPT is proved first using areas of triangles (no similarity needed). Then we use BPT to prove the AA similarity criterion. So the order is: areas → BPT → similarity.',
       null),
      (4, v_science, 6, 'Is the focal length of a concave mirror negative always? I get confused with the sign convention.', v_sneha,
       'Yes. With the New Cartesian sign convention, distances measured against the incident light (to the left of the pole) are negative. The focus of a concave mirror is in front of the mirror, so f is always negative for a concave mirror and positive for a convex one.',
       null),
      (5, v_maths, 4, 'In exercise 6.2 question 4, how do I show that the lines are parallel?', v_rahul,
       'Use the converse of BPT: if a line divides two sides of a triangle in the same ratio, it is parallel to the third side. Find AD/DB and AE/EC from the given lengths and show they are equal.',
       null),
      (6, v_maths, 2, 'Can the discriminant be a fraction? My answer for question 3 came as 9/4.', null, null, null),
      (7, v_science, 1, 'What is the difference between power of a lens and focal length? Both seem to say the same thing.', null, null, null)
    ) as x(k, subject, days_ago, question, teacher, answer, followup)
  loop
    perform pg_temp.act_as(v_students[1 + (v_q.k * 3) % cardinality(v_students)]);
    v_d := public.ask_doubt(v_batch, v_q.subject, v_q.question);
    if v_q.teacher is not null then
      perform pg_temp.act_as(v_q.teacher);
      perform public.reply_doubt(v_d, v_q.answer);
    end if;
    if v_q.followup is not null then
      perform pg_temp.act_as(v_students[1 + (v_q.k * 3) % cardinality(v_students)]);
      perform public.reply_doubt(v_d, v_q.followup);
    end if;
    perform pg_temp.act_as(null);
    update public.doubts
    set created_at = now() - make_interval(days => v_q.days_ago, hours => 3),
        answered_at = case when answered_at is not null
                           then now() - make_interval(days => v_q.days_ago) + interval '2 hours' end,
        last_reply_at = case when last_reply_at is not null
                             then now() - make_interval(days => v_q.days_ago) + interval '5 hours' end
    where id = v_d;
    update public.doubt_replies r
    set created_at = now() - make_interval(days => v_q.days_ago)
                     + case when pr.role = 'student' then interval '5 hours' else interval '2 hours' end
    from public.profiles pr
    where r.doubt_id = v_d and pr.id = r.author_id;
  end loop;

  delete from public.notification_outbox where created_at >= now();
  delete from public.notifications where created_at >= now();
  raise notice 'Doubt demo data loaded: % doubts, % replies.',
    (select count(*) from public.doubts), (select count(*) from public.doubt_replies);
end
$doubts$;

-- Enquiries (Unit 34): Pune and Kothrud leads from the last six weeks:
-- walk-ins, calls, referrals and the website; some to follow up today or
-- overdue, some on a trial class, a few lost, and one Pune enquiry that
-- joined (linked to Aditya Kulkarni). Runs once: it stops if any enquiry
-- exists.
do $enquiries$
declare
  v_priya uuid := '00000000-0000-4000-8000-00000000c002';
  v_sandeep uuid := '00000000-0000-4000-8000-0000000ec101';
  v_e record;
  v_id uuid;
  v_branch uuid;
  v_class uuid;
  v_today date := public.today_ist();
begin
  if exists (select 1 from public.enquiries) then
    raise notice 'Enquiry demo data is already loaded; nothing to do.';
    return;
  end if;
  if not public.feature_on('enquiries') then
    raise notice 'Enquiries are switched off; no enquiry demo data.';
    return;
  end if;

  for v_e in
    select * from (values
      ('PUNE', 'Arnav Joshi', 'Swati Joshi', '+91 98220 41736', 'swati.joshi@example.com', 'Class 10', 'Abhinav Vidyalaya', 'walk_in', 'contacted', 0, 41, 'Wants Maths and Science for boards. Asked about the evening batch fee.'),
      ('PUNE', 'Mihika Deshpande', 'Rohit Deshpande', '+91 97644 20513', null, 'Class 9', 'Jnana Prabodhini', 'referral', 'trial', -1, 18, 'Referred by Sanika Joshi''s parents. Attending trial classes this week.'),
      ('PUNE', 'Vihaan Gokhale', 'Anuradha Gokhale', '+91 98901 66248', 'anuradha.g@example.com', 'Class 10', 'Modern High School', 'website', 'new', 0, 2, 'Filled the website form at night. Call after 6 pm.'),
      ('PUNE', 'Saee Kulkarni', 'Manoj Kulkarni', '+91 90110 38472', null, 'Class 9', null, 'phone', 'new', -2, 5, null),
      ('PUNE', 'Ishan Bapat', 'Kavita Bapat', '+91 99234 70815', null, 'Class 10', 'Vimlabai Garware', 'newspaper', 'contacted', 4, 9, 'Saw the pamphlet in Loksatta. Comparing with another class; will decide after Diwali results.'),
      ('PUNE', 'Riya Mehendale', 'Sunil Mehendale', '+91 98500 92164', null, 'Class 10', null, 'walk_in', 'lost', null, 30, 'Joined a class closer to home in Baner.'),
      ('PUNE', 'Aditya Kulkarni', 'Shrikant Kulkarni', '+91 98221 50394', null, 'Class 10', 'Abhinav Vidyalaya', 'referral', 'joined', null, 190, 'Admitted to 10 CBSE Morning.'),
      ('KOTH', 'Tanmay Paranjpe', 'Vaishali Paranjpe', '+91 97300 18465', 'vaishali.p@example.com', 'Class 10', 'Paranjpe Vidya Mandir', 'social', 'contacted', 1, 12, 'Found us on Instagram. Interested in the weekend doubt sessions.'),
      ('KOTH', 'Gauri Natu', 'Prashant Natu', '+91 98812 73049', null, 'Class 9', null, 'walk_in', 'trial', 0, 7, 'Trial in Maths went well; parent will confirm today.'),
      ('KOTH', 'Yash Bhosale', 'Sangeeta Bhosale', '+91 90960 25187', null, 'Class 10', 'Karve Road School', 'phone', 'new', -3, 6, 'Asked only about fees. Call back with the installment plan.'),
      ('KOTH', 'Neha Sathe', 'Ajit Sathe', '+91 99700 61328', null, 'Class 9', null, 'website', 'lost', null, 25, 'Fees too high for them this year.'),
      ('KOTH', 'Parth Limaye', 'Shubhada Limaye', '+91 98605 39271', null, 'Class 10', 'New English School', 'referral', 'contacted', 6, 3, null)
    ) as x(branch, student, parent, phone, email, class_name, school, source, status, follow_in, days_ago, notes)
  loop
    select b.id into v_branch from public.branches b where b.code = v_e.branch;
    select c.id into v_class from public.classes c
    where c.branch_id = v_branch and c.name = v_e.class_name and c.is_active limit 1;
    perform pg_temp.act_as(case v_e.branch when 'PUNE' then v_priya else v_sandeep end);
    v_id := public.save_enquiry(null, v_branch, v_e.student, v_e.parent, v_e.phone, v_e.email,
      v_class, v_e.school, v_e.source,
      case when v_e.status = 'joined' then 'trial' else v_e.status end,
      case when v_e.follow_in is null then null else v_today + v_e.follow_in end, v_e.notes);
    if v_e.status = 'joined' then
      perform public.link_enquiry_student(v_id,
        (select s.id from public.students s join public.profiles p on p.id = s.id
         where s.branch_id = v_branch and p.full_name = v_e.student limit 1));
    end if;
    perform pg_temp.act_as(null);
    update public.enquiries
    set created_at = now() - make_interval(days => v_e.days_ago),
        updated_at = now() - make_interval(days => least(v_e.days_ago, 2))
    where id = v_id;
  end loop;
  raise notice 'Enquiry demo data loaded: % enquiries, % follow-ups due.',
    (select count(*) from public.enquiries),
    (select count(*) from public.enquiries
     where status in ('new', 'contacted', 'trial') and follow_up_on <= v_today);
end
$enquiries$;
