-- End-to-end test round 3 fixes (2026-12-31). Additive only: new columns
-- with defaults, create or replace of functions; no data is changed.
--
-- 1. R3STAFF-4: a student could not be moved back to a branch they were in
--    earlier in the same year: transfer_student always inserted a new fee
--    plan for the target branch, and fee plans are unique per student,
--    year and branch. A move back now reuses that plan: the unpaid amount
--    of the plan being left comes back as the forward move carries it
--    (what is due now is added to the opening due, installments not due
--    yet are added with their dates), and the plan being left gets the
--    usual 'carried_forward' entry. The reused plan's old installments
--    were settled by its own carry when the student left, so the amount
--    that came back is tracked apart (fee_plans.returned_due_paise,
--    fee_installments.is_carried_back): fee_installment_status settles the
--    plan's own opening due and installments first, then its fines, then
--    what came back, and fee_plan_totals counts as due now, on a plan that
--    carried its balance away, everything owed except the installments
--    not due yet (the carry settled those too, so "due now" went below
--    zero and hid what came back).
-- 2. R3STAFF-7: reopening a closed centre left every login switched off:
--    close_centre keeps the ids of the logins it switches off in
--    centre_closures.deactivated_ids, but nothing read them back. Undoing
--    the deletion (platform_cancel_delete) now switches exactly those
--    logins on again (not deleted ones, and only in that centre) and sets
--    reopened_at. No new table is needed: deactivated_ids has been written
--    by every close since close_centre existed, so it is also the record
--    for centres closed before this fix. A centre whose deletion was
--    undone before this fix (status no longer closed, reopened_at still
--    empty) gets its logins back when the platform resumes it
--    (platform_set_paused false).
-- 3. R3STAFF-2: fee_installment_status counted waivers as money towards
--    the installments, but a waiver only cancels a fine (waive_fine and
--    add_fee_adjustment cap waivers at the fines), and fines are not
--    installments. Waivers now only offset fines (in the same function
--    as fix 1, above).
-- 4. R3STAFF-1: the centre policy student_fee_alerts ("Fee alerts shown to
--    students", default Off) was stored but read nowhere. Fee notices all
--    go through notify() (reminder, receipt, cancelled payment, refund,
--    late fee), so notify() now applies it: the student's linked parent
--    logins always get the notice (in the app and by push; by email only
--    when their address is not the family address below), and the student
--    gets it only when the policy is On. With Off the student's row is
--    still written, marked audience 'family_email', so the email to the
--    family address (students.parent_email) still goes and the reminder
--    log stays as before, but the row is hidden from the student
--    (notifications_select) and no push goes to the student's device.
--    student_fees() also leaves out the office's reminder messages for
--    the student (parents and staff still see them).
-- 5. R3STAFF-6 / R3L-12: the invisible-text fix of round 1 was in the app
--    only; the database still took a reason or name made only of
--    invisible characters (zero-width spaces, no-break spaces...).
--    internal.has_visible_text() strips the same characters as cleanText
--    in src/lib/text.ts, and the RPCs that save refund, fine and waiver
--    reasons, exam names, chat group names, announcement titles and
--    teacher leave reasons refuse such text (check_violation, hint
--    'blank'). Each check is patched in place just before the function's
--    existing length check, so earlier patches stay; no table constraint
--    is added, so existing rows are untouched.

-- 1 -------------------------------------------------------------------
alter table public.fee_plans
  add column returned_due_paise bigint not null default 0,
  add constraint fee_plans_returned_due_check
    check (returned_due_paise >= 0 and returned_due_paise <= opening_due_paise);
comment on column public.fee_plans.returned_due_paise is
  'The part of opening_due_paise that came back with the student when they were moved back to this branch later in the year (transfer_student).';

alter table public.fee_installments
  add column is_carried_back boolean not null default false;
comment on column public.fee_installments.is_carried_back is
  'An installment not yet due that came back with the student when they were moved back to this branch later in the year (transfer_student).';

-- fee_installment_status: from 20261214002300_carried_fee_debt.sql. Sums
-- its own figures (fee_plan_totals now reads this function), and settles
-- in this order: the plan's own opening due, its own installments, its
-- fines less waivers, the opening due that came back, the installments
-- that came back.
create or replace function public.fee_installment_status(p_plan uuid)
returns table (
  installment_id uuid,
  seq smallint,
  amount_paise bigint,
  due_on date,
  covered_paise bigint,
  status text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_plan public.fee_plans;
  v_credits bigint;
  v_fines bigint;
  v_left bigint;
  v_step int;
  r record;
  v_cover bigint;
begin
  select * into v_plan from public.fee_plans fp where fp.id = p_plan;
  if v_plan.id is null then
    return;
  end if;
  select coalesce(sum(a.amount_paise) filter (where a.kind in ('discount', 'scholarship', 'carried_forward')), 0),
         coalesce(sum(a.amount_paise) filter (where a.kind = 'fine'), 0)
           - coalesce(sum(a.amount_paise) filter (where a.kind = 'waiver'), 0)
    into v_credits, v_fines
  from public.fee_adjustments a where a.plan_id = p_plan;
  v_credits := v_credits
    + (select coalesce(sum(pm.amount_paise), 0) from public.payments pm where pm.plan_id = p_plan)
    - (select coalesce(sum(rf.amount_paise), 0) from public.refunds rf where rf.plan_id = p_plan);
  v_left := v_credits - (v_plan.opening_due_paise - v_plan.returned_due_paise);
  for v_step in 1 .. 2 loop
    if v_step = 2 then
      v_left := v_left - greatest(v_fines, 0) - v_plan.returned_due_paise;
    end if;
    for r in
      select fi.id, fi.seq, fi.amount_paise, fi.due_on
      from public.fee_installments fi
      where fi.plan_id = p_plan and fi.is_carried_back = (v_step = 2)
      order by fi.seq
    loop
      v_cover := least(greatest(v_left, 0), r.amount_paise);
      v_left := v_left - v_cover;
      installment_id := r.id;
      seq := r.seq;
      amount_paise := r.amount_paise;
      due_on := r.due_on;
      covered_paise := v_cover;
      status := case
        when v_cover >= r.amount_paise then 'paid'
        when r.due_on < public.today_ist() then 'overdue'
        when v_cover > 0 then 'part_paid'
        when r.due_on = public.today_ist() then 'due'
        else 'upcoming'
      end;
      return next;
    end loop;
  end loop;
end;
$$;
revoke execute on function public.fee_installment_status(uuid) from public, anon, authenticated;

-- fee_plan_totals: from 20261214002300_carried_fee_debt.sql; on a plan
-- that carried its balance away, due now is what is owed less the unsettled
-- part of installments not due yet (the carry also settled installments
-- not due yet, so the old sum went below zero). Other plans as before.
create or replace function public.fee_plan_totals(p_plan uuid)
returns table (
  opening_paise bigint,
  installments_paise bigint,
  installments_due_paise bigint,
  fines_paise bigint,
  discounts_paise bigint,
  scholarships_paise bigint,
  waivers_paise bigint,
  paid_paise bigint,
  refunded_paise bigint,
  due_now_paise bigint,
  outstanding_paise bigint,
  carried_paise bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  with p as (select * from public.fee_plans where id = p_plan),
  i as (
    select coalesce(sum(amount_paise), 0)::bigint as total,
           coalesce(sum(amount_paise) filter (where due_on <= public.today_ist()), 0)::bigint as due
    from public.fee_installments where plan_id = p_plan
  ),
  a as (
    select coalesce(sum(amount_paise) filter (where kind = 'fine'), 0)::bigint as fines,
           coalesce(sum(amount_paise) filter (where kind = 'discount'), 0)::bigint as discounts,
           coalesce(sum(amount_paise) filter (where kind = 'scholarship'), 0)::bigint as scholarships,
           coalesce(sum(amount_paise) filter (where kind = 'waiver'), 0)::bigint as waivers,
           coalesce(sum(amount_paise) filter (where kind = 'carried_forward'), 0)::bigint as carried
    from public.fee_adjustments where plan_id = p_plan
  ),
  m as (
    select (select coalesce(sum(amount_paise), 0) from public.payments where plan_id = p_plan)::bigint as paid,
           (select coalesce(sum(amount_paise), 0) from public.refunds where plan_id = p_plan)::bigint as refunded
  ),
  o as (
    select i.total + p.opening_due_paise + a.fines - a.discounts - a.scholarships - a.waivers - a.carried
             - m.paid + m.refunded as outstanding
    from p, i, a, m
  ),
  l as (
    select coalesce(sum(st.amount_paise - st.covered_paise), 0)::bigint as later
    from public.fee_installment_status(p_plan) st
    where st.due_on > public.today_ist()
  )
  select p.opening_due_paise, i.total, i.due, a.fines, a.discounts, a.scholarships, a.waivers,
         m.paid, m.refunded,
         case when a.carried > 0 then o.outstanding - l.later
              else i.due + p.opening_due_paise + a.fines - a.discounts - a.scholarships - a.waivers
                     - m.paid + m.refunded end,
         o.outstanding,
         a.carried
  from p, i, a, m, o, l;
$$;
revoke execute on function public.fee_plan_totals(uuid) from public, anon, authenticated;

-- transfer_student: from 20261215000100_branch_transfers.sql; a move back
-- to a branch whose plan for the year exists reuses that plan.
create or replace function public.transfer_student(
  p_student uuid,
  p_batch uuid,
  p_on date default null,
  p_reason text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_on date := coalesce(p_on, public.today_ist());
  v_profile public.profiles;
  v_old public.enrolments;
  v_to public.batches;
  v_year public.academic_years;
  v_old_plan uuid;
  v_new_plan uuid;
  v_split record;
  v_item jsonb;
  v_seq int := 0;
  v_reused boolean := false;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_to_name text;
  v_id uuid;
begin
  if public.my_role() is distinct from 'super_admin' then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if v_reason is not null and length(v_reason) > 300 then
    raise exception 'Reason is too long' using errcode = 'check_violation';
  end if;
  select * into v_profile from public.profiles p where p.id = p_student and p.role = 'student';
  if v_profile.id is null or v_profile.deleted_at is not null or not v_profile.is_active then
    raise exception 'Student not found' using errcode = 'no_data_found';
  end if;
  select * into v_old from public.enrolments e
  where e.student_id = p_student and e.status = 'active' for update;
  if v_old.id is null then
    raise exception 'The student is not in a batch' using errcode = 'check_violation',
      hint = 'transfer_no_batch';
  end if;
  select * into v_to from public.batches b where b.id = p_batch;
  if v_to.id is null then
    raise exception 'Batch not found' using errcode = 'no_data_found';
  end if;
  if v_to.branch_id = v_old.branch_id then
    raise exception 'Pick a batch in another branch' using errcode = 'check_violation',
      hint = 'transfer_same_branch';
  end if;
  if v_to.academic_year_id <> v_old.academic_year_id then
    raise exception 'Pick a batch of the same year' using errcode = 'check_violation',
      hint = 'transfer_other_year';
  end if;
  select * into v_year from public.academic_years y where y.id = v_old.academic_year_id;
  if v_on < v_old.starts_on or v_on > public.today_ist() or v_on > v_year.ends_on then
    raise exception 'Pick a date from when the student joined the batch, up to today'
      using errcode = 'check_violation', hint = 'transfer_date';
  end if;

  -- Enrolments: close in the old branch, then move, then open.
  update public.enrolments set status = 'transferred', ends_on = greatest(v_on - 1, v_old.starts_on)
  where id = v_old.id;
  update public.students set branch_id = v_to.branch_id where id = p_student;
  insert into public.enrolments (student_id, batch_id, starts_on) values (p_student, v_to.id, v_on);

  select br.name into v_to_name from public.branches br where br.id = v_to.branch_id;

  -- Fees: the unpaid amount moves to the plan at the new branch: a new
  -- plan, or the one left there when the student moved away earlier.
  select fp.id into v_old_plan from public.fee_plans fp
  where fp.student_id = p_student and fp.academic_year_id = v_old.academic_year_id
    and fp.branch_id = v_old.branch_id;
  if v_old_plan is not null then
    select * into v_split from public.transfer_fee_split(v_old_plan);
    select fp.id into v_new_plan from public.fee_plans fp
    where fp.student_id = p_student and fp.academic_year_id = v_old.academic_year_id
      and fp.branch_id = v_to.branch_id
    for update;
    if v_new_plan is null then
      insert into public.fee_plans (student_id, batch_id, opening_due_paise, created_by,
                                    carried_from_plan_id)
      values (p_student, v_to.id, v_split.due_now_paise, public.current_user_id(),
              case when v_split.carried_paise > 0 then v_old_plan end)
      returning id into v_new_plan;
    else
      v_reused := true;
      update public.fee_plans
      set opening_due_paise = opening_due_paise + v_split.due_now_paise,
          returned_due_paise = returned_due_paise + v_split.due_now_paise,
          carried_from_plan_id = coalesce(carried_from_plan_id,
                                          case when v_split.carried_paise > 0 then v_old_plan end)
      where id = v_new_plan;
      select coalesce(max(fi.seq), 0) into v_seq from public.fee_installments fi
      where fi.plan_id = v_new_plan;
      if v_seq + jsonb_array_length(v_split.later) > 12 then
        raise exception 'This plan has too many installments for another move this year'
          using errcode = 'check_violation', hint = 'transfer_installments';
      end if;
    end if;
    for v_item in select * from jsonb_array_elements(v_split.later) loop
      v_seq := v_seq + 1;
      insert into public.fee_installments (plan_id, seq, amount_paise, due_on, is_carried_back)
      values (v_new_plan, v_seq, (v_item ->> 'amount_paise')::bigint, (v_item ->> 'due_on')::date,
              v_reused);
    end loop;
    if v_split.carried_paise > 0 then
      insert into public.fee_adjustments (plan_id, kind, amount_paise, reason, created_by,
                                          carried_to_plan_id)
      values (v_old_plan, 'carried_forward', v_split.carried_paise,
              left('Moved with the student to ' || v_to_name || ' (' || v_to.name || ')', 300),
              public.current_user_id(), v_new_plan);
    end if;
  end if;

  update public.leave_requests set status = 'withdrawn'
  where student_id = p_student and status = 'pending' and to_date >= v_on;

  insert into public.branch_transfers (student_id, from_branch_id, to_branch_id, from_batch_id,
    to_batch_id, academic_year_id, transferred_on, reason, carried_paise, from_plan_id,
    to_plan_id, created_by)
  values (p_student, v_old.branch_id, v_to.branch_id, v_old.batch_id, v_to.id,
    v_old.academic_year_id, v_on, v_reason, coalesce(v_split.carried_paise, 0), v_old_plan,
    v_new_plan, public.current_user_id())
  returning id into v_id;

  perform public.notify(p_student, 'transfer', 'You have moved branch',
    'You are now in ' || v_to_name || ', batch ' || v_to.name || '. Your timetable has changed.',
    jsonb_build_object('screen', '/student/timetable'), v_to.branch_id, false);
  return v_id;
end;
$$;
revoke execute on function public.transfer_student(uuid, uuid, date, text) from public, anon;
grant execute on function public.transfer_student(uuid, uuid, date, text) to authenticated;

-- 2 -------------------------------------------------------------------
-- Switches on again the logins close_centre switched off, once.
create or replace function internal.reopen_centre_logins(p_centre uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ids uuid[];
  v_count integer;
  v_claims text;
begin
  select cc.deactivated_ids into v_ids from public.centre_closures cc
  where cc.centre_id = p_centre and cc.reopened_at is null
  for update;
  if v_ids is null then
    return 0;
  end if;
  -- The platform team has no centre: the profiles' audit rows and the plan
  -- limit check run as backend work for this one statement (the people
  -- were on under this plan when the centre closed).
  v_claims := current_setting('request.jwt.claims', true);
  perform set_config('request.jwt.claims', '', true);
  update public.profiles p set is_active = true
  where p.id = any (v_ids) and p.centre_id = p_centre and not p.is_active and p.deleted_at is null;
  get diagnostics v_count = row_count;
  perform set_config('request.jwt.claims', coalesce(v_claims, ''), true);
  update public.centre_closures set reopened_at = now() where centre_id = p_centre;
  return v_count;
end;
$$;
revoke execute on function internal.reopen_centre_logins(uuid) from public, anon, authenticated;

-- platform_cancel_delete and platform_set_paused (resume): the logins come
-- back with the centre. Patched in place, so earlier patches (the
-- nothing_to_undo hint of 20261229000200_state_answers.sql) stay.
select internal.patch_function('public.platform_cancel_delete(uuid)'::regprocedure,
  'perform internal.centre_event(p_id, ''delete_cancelled'');',
  'perform internal.reopen_centre_logins(p_id);
  perform internal.centre_event(p_id, ''delete_cancelled'');');
select internal.patch_function('public.platform_set_paused(uuid, boolean)'::regprocedure,
  'perform internal.centre_event(p_id, ''resumed'');',
  'perform internal.reopen_centre_logins(p_id);
    perform internal.centre_event(p_id, ''resumed'');');

-- 4 -------------------------------------------------------------------
create or replace function internal.student_fee_alerts_on(p_student uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select cp.student_fee_alerts = 'on'
    from public.profiles p
    join public.centre_policies cp on cp.centre_id = p.centre_id
    where p.id = p_student), false);
$$;
revoke execute on function internal.student_fee_alerts_on(uuid) from public, anon, authenticated;
grant execute on function internal.student_fee_alerts_on(uuid) to app_definer;

-- notify: from 20261211000400_lecture_changes.sql, plus fee notices for a
-- student as described above.
create or replace function public.notify(
  p_user uuid,
  p_kind text,
  p_title text,
  p_body text,
  p_data jsonb default '{}'::jsonb,
  p_branch uuid default null,
  p_email boolean default true
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_id uuid;
  muted boolean;
  v_who public.profiles;
  v_family_only boolean := false;
  v_family_email text;
  v_parent uuid;
  v_data jsonb := coalesce(p_data, '{}'::jsonb);
begin
  select * into v_who from public.profiles p
  where p.id = p_user and p.is_active and p.deleted_at is null and p.anonymised_at is null;
  if v_who.id is null then
    return null;
  end if;

  if v_who.role = 'student'
     and p_kind in ('fee_reminder', 'fee_receipt', 'fee_reversed', 'refund_recorded', 'late_fee') then
    v_family_email := lower(nullif(btrim(coalesce(public.email_of(p_user), '')), ''));
    for v_parent in
      select l.parent_id from public.parent_links l where l.student_id = p_user
    loop
      perform public.notify(v_parent, p_kind,
        left(btrim(p_title) || ' · ' || v_who.full_name, 120), p_body,
        v_data || jsonb_build_object('screen', '/parent/fees', 'student_id', p_user),
        p_branch,
        p_email and (v_family_email is null
                     or lower(btrim(coalesce(public.email_of(v_parent), ''))) <> v_family_email));
    end loop;
    if not internal.student_fee_alerts_on(p_user) then
      v_family_only := true;
      v_data := v_data || jsonb_build_object('audience', 'family_email');
    end if;
  end if;

  insert into public.notifications (user_id, branch_id, kind, title, body, data)
  values (p_user, p_branch, p_kind, btrim(p_title), p_body, v_data)
  returning id into new_id;

  muted := p_kind = 'announcement' and coalesce(
    (select s.mute_announcements from public.notification_settings s where s.user_id = p_user),
    false);
  if muted then
    return new_id;
  end if;

  if p_email and public.email_of(p_user) is not null then
    insert into public.notification_outbox (notification_id, user_id, channel)
    values (new_id, p_user, 'email');
  end if;
  if not v_family_only and exists (select 1 from public.push_tokens t where t.user_id = p_user) then
    insert into public.notification_outbox (notification_id, user_id, channel)
    values (new_id, p_user, 'push');
  end if;
  return new_id;
end;
$$;

-- A student does not see a fee notice meant only for the family email.
alter policy notifications_select on public.notifications
  using (user_id = public.current_user_id()
         and coalesce(data ->> 'audience', '') <> 'family_email');

-- student_fees: the office's reminder messages are fee alerts too.
select internal.patch_function('public.student_fees(uuid, uuid)'::regprocedure,
  'where fr.plan_id = v_plan.id',
  'where fr.plan_id = v_plan.id
          and (public.current_user_id() is distinct from p_student
               or internal.student_fee_alerts_on(p_student))');

-- 5 -------------------------------------------------------------------
-- True when the text has a character that shows: the characters that take
-- no space (INVISIBLE in src/lib/text.ts) are dropped, and what is left
-- must hold something other than white space or joiners (EDGES there).
create or replace function internal.has_visible_text(p_text text)
returns boolean
language sql
immutable
parallel safe
set search_path = ''
as $$
  select coalesce(regexp_replace(p_text, '[\u00AD\u034F\u061C\u115F\u1160\u17B4\u17B5\u180B-\u180E\u200B\u200E\u200F\u202A-\u202E\u2060-\u206F\u2800\u3164\uFEFF\uFFA0]', '', 'g') ~ '[^ \t\n\r\f\v\u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000\uFEFF\u200C\u200D]', false);
$$;
revoke execute on function internal.has_visible_text(text) from public, anon, authenticated;
grant execute on function internal.has_visible_text(text) to app_definer;

select internal.patch_function('public.record_refund(uuid, bigint, text, text, text, date)'::regprocedure,
  '  if length(btrim(coalesce(p_reason, ''''))) < 3 then',
  '  if btrim(coalesce(p_reason, '''')) <> '''' and not internal.has_visible_text(p_reason) then
    raise exception ''Write some visible text'' using errcode = ''check_violation'', hint = ''blank'';
  end if;
  if length(btrim(coalesce(p_reason, ''''))) < 3 then');
select internal.patch_function('public.waive_fine(uuid, text)'::regprocedure,
  '  if length(btrim(coalesce(p_reason, ''''))) < 3 then',
  '  if btrim(coalesce(p_reason, '''')) <> '''' and not internal.has_visible_text(p_reason) then
    raise exception ''Write some visible text'' using errcode = ''check_violation'', hint = ''blank'';
  end if;
  if length(btrim(coalesce(p_reason, ''''))) < 3 then');
select internal.patch_function('public.add_fee_adjustment(uuid, text, bigint, text)'::regprocedure,
  '  if length(btrim(coalesce(p_reason, ''''))) = 0 then',
  '  if btrim(coalesce(p_reason, '''')) <> '''' and not internal.has_visible_text(p_reason) then
    raise exception ''Write some visible text'' using errcode = ''check_violation'', hint = ''blank'';
  end if;
  if length(btrim(coalesce(p_reason, ''''))) = 0 then');
select internal.patch_function('public.request_teacher_leave(date, date, text)'::regprocedure,
  '  if length(v_reason) not between 3 and 300 then',
  '  if v_reason <> '''' and not internal.has_visible_text(v_reason) then
    raise exception ''Write some visible text'' using errcode = ''check_violation'', hint = ''blank'';
  end if;
  if length(v_reason) not between 3 and 300 then');
select internal.patch_function('public.save_exam(uuid, uuid, text, date, date, jsonb)'::regprocedure,
  '  if length(v_name) not between 1 and 80 then',
  '  if v_name <> '''' and not internal.has_visible_text(v_name) then
    raise exception ''Write some visible text'' using errcode = ''check_violation'', hint = ''blank'';
  end if;
  if length(v_name) not between 1 and 80 then');
select internal.patch_function('public.chat_create_group(text, uuid[])'::regprocedure,
  '  if length(v_name) not between 1 and 60 then',
  '  if v_name <> '''' and not internal.has_visible_text(v_name) then
    raise exception ''Write some visible text'' using errcode = ''check_violation'', hint = ''blank'';
  end if;
  if length(v_name) not between 1 and 60 then');
select internal.patch_function('public.chat_rename_group(uuid, text)'::regprocedure,
  '  if length(v_name) not between 1 and 60 then',
  '  if v_name <> '''' and not internal.has_visible_text(v_name) then
    raise exception ''Write some visible text'' using errcode = ''check_violation'', hint = ''blank'';
  end if;
  if length(v_name) not between 1 and 60 then');
select internal.patch_function('public.save_announcement(uuid, uuid, uuid, uuid, text, text, text, uuid, text, timestamp with time zone)'::regprocedure,
  '  if length(v_title) not between 1 and 120 or length(v_body) not between 1 and 4000 then',
  '  if v_title <> '''' and not internal.has_visible_text(v_title) then
    raise exception ''Write some visible text'' using errcode = ''check_violation'', hint = ''blank'';
  end if;
  if length(v_title) not between 1 and 120 or length(v_body) not between 1 and 4000 then');

-- Definer functions made above run as app_definer (tenancy rule).
select public.adopt_definer_functions();
