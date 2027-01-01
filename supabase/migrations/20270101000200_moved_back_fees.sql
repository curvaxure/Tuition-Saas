-- End-to-end test round 4, part 2 (2027-01-01): a student moved away from a
-- branch and back in the same year. Additive: one new helper, create or
-- replace of four functions; no data is changed.
--
-- R4-6: the reused plan keeps the 'carried_forward' credit of the move away
-- and gets the same debt back as opening due (returned_due_paise) and
-- carried-back installments. fee_installment_status counted the credit
-- against the plan's own installments, so they showed "Paid" though nothing
-- was paid, and the plan card showed "Last year's balance" and "Carried to
-- next year's plan" for what was only a branch move.
-- R4-7: Fees > Dues counted 0 installments due for the same reason.
--
-- The move away and the move back now cancel out: on a plan, the credit of
-- moves to another plan of the same year (a branch transfer, not a year-end
-- carry) is undone up to what came back (returned opening due first, then
-- carried-back installments in order). The undone part is left out of the
-- installment status, the totals' opening, installments and carried
-- figures, and the fully undone carried-back installments are not listed.
-- Balance (outstanding) is unchanged because both sides drop by the same
-- amount. student_fees tells the app, per carry adjustment, the branch it
-- moved to, how much of it was undone and when the student came back.

-- How much of a plan's branch-move credit is undone by the student coming
-- back, and how much of that is set against the returned opening due.
create or replace function internal.fee_plan_undone(p_plan uuid)
returns table (undone_paise bigint, undone_opening_paise bigint)
language sql
stable
set search_path = ''
as $$
  with p as (select fp.returned_due_paise from public.fee_plans fp where fp.id = p_plan),
  moved as (
    select coalesce(sum(a.amount_paise), 0)::bigint as total
    from public.fee_adjustments a
    join public.fee_plans tp on tp.id = a.carried_to_plan_id
    where a.plan_id = p_plan and a.kind = 'carried_forward'
      and tp.academic_year_id = a.academic_year_id
  ),
  back as (
    select coalesce(sum(fi.amount_paise), 0)::bigint as total
    from public.fee_installments fi
    where fi.plan_id = p_plan and fi.is_carried_back
  ),
  u as (
    select least(moved.total, p.returned_due_paise + back.total) as undone, p.returned_due_paise
    from p, moved, back
  )
  select u.undone, least(u.undone, u.returned_due_paise) from u;
$$;
revoke execute on function internal.fee_plan_undone(uuid) from public, anon, authenticated;
grant execute on function internal.fee_plan_undone(uuid) to app_definer;

-- fee_installment_status: from 20261231000300_e2e_round3.sql, with the
-- undone move left out of the credits and of what came back.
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
  v_undone bigint;
  v_undone_opening bigint;
  v_back_cut bigint;
  v_cut bigint;
  v_amount bigint;
begin
  select * into v_plan from public.fee_plans fp where fp.id = p_plan;
  if v_plan.id is null then
    return;
  end if;
  select u.undone_paise, u.undone_opening_paise into v_undone, v_undone_opening
  from internal.fee_plan_undone(p_plan) u;
  v_back_cut := v_undone - v_undone_opening;
  select coalesce(sum(a.amount_paise) filter (where a.kind in ('discount', 'scholarship', 'carried_forward')), 0),
         coalesce(sum(a.amount_paise) filter (where a.kind = 'fine'), 0)
           - coalesce(sum(a.amount_paise) filter (where a.kind = 'waiver'), 0)
    into v_credits, v_fines
  from public.fee_adjustments a where a.plan_id = p_plan;
  v_credits := v_credits - v_undone
    + (select coalesce(sum(pm.amount_paise), 0) from public.payments pm where pm.plan_id = p_plan)
    - (select coalesce(sum(rf.amount_paise), 0) from public.refunds rf where rf.plan_id = p_plan);
  v_left := v_credits - (v_plan.opening_due_paise - v_plan.returned_due_paise);
  for v_step in 1 .. 2 loop
    if v_step = 2 then
      v_left := v_left - greatest(v_fines, 0) - (v_plan.returned_due_paise - v_undone_opening);
    end if;
    for r in
      select fi.id, fi.seq, fi.amount_paise, fi.due_on
      from public.fee_installments fi
      where fi.plan_id = p_plan and fi.is_carried_back = (v_step = 2)
      order by fi.seq
    loop
      v_amount := r.amount_paise;
      if v_step = 2 and v_back_cut > 0 then
        v_cut := least(v_back_cut, v_amount);
        v_back_cut := v_back_cut - v_cut;
        v_amount := v_amount - v_cut;
        if v_amount = 0 and r.amount_paise > 0 then
          continue;
        end if;
      end if;
      v_cover := least(greatest(v_left, 0), v_amount);
      v_left := v_left - v_cover;
      installment_id := r.id;
      seq := r.seq;
      amount_paise := v_amount;
      due_on := r.due_on;
      covered_paise := v_cover;
      status := case
        when v_cover >= v_amount then 'paid'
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

-- fee_plan_totals: from 20261231000300_e2e_round3.sql, with the undone
-- move taken out of opening, installments and carried (outstanding is the
-- same).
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
  u as (select * from internal.fee_plan_undone(p_plan)),
  back as (
    select fi.amount_paise, fi.due_on,
           sum(fi.amount_paise) over (order by fi.seq) as running
    from public.fee_installments fi
    where fi.plan_id = p_plan and fi.is_carried_back
  ),
  cut as (
    select coalesce(sum(least(back.amount_paise,
                              greatest((u.undone_paise - u.undone_opening_paise)
                                       - (back.running - back.amount_paise), 0))), 0)::bigint as total,
           coalesce(sum(least(back.amount_paise,
                              greatest((u.undone_paise - u.undone_opening_paise)
                                       - (back.running - back.amount_paise), 0)))
                    filter (where back.due_on <= public.today_ist()), 0)::bigint as due
    from u left join back on true
  ),
  i as (
    select coalesce(sum(amount_paise), 0)::bigint - cut.total as total,
           coalesce(sum(amount_paise) filter (where due_on <= public.today_ist()), 0)::bigint
             - cut.due as due
    from public.fee_installments, cut where plan_id = p_plan
    group by cut.total, cut.due
  ),
  i2 as (
    select coalesce((select total from i), 0)::bigint as total,
           coalesce((select due from i), 0)::bigint as due
  ),
  a as (
    select coalesce(sum(amount_paise) filter (where kind = 'fine'), 0)::bigint as fines,
           coalesce(sum(amount_paise) filter (where kind = 'discount'), 0)::bigint as discounts,
           coalesce(sum(amount_paise) filter (where kind = 'scholarship'), 0)::bigint as scholarships,
           coalesce(sum(amount_paise) filter (where kind = 'waiver'), 0)::bigint as waivers,
           coalesce(sum(amount_paise) filter (where kind = 'carried_forward'), 0)::bigint
             - (select u.undone_paise from u) as carried
    from public.fee_adjustments where plan_id = p_plan
  ),
  m as (
    select (select coalesce(sum(amount_paise), 0) from public.payments where plan_id = p_plan)::bigint as paid,
           (select coalesce(sum(amount_paise), 0) from public.refunds where plan_id = p_plan)::bigint as refunded
  ),
  op as (
    select p.opening_due_paise - u.undone_opening_paise as opening from p, u
  ),
  o as (
    select i2.total + op.opening + a.fines - a.discounts - a.scholarships - a.waivers - a.carried
             - m.paid + m.refunded as outstanding
    from i2, op, a, m
  ),
  l as (
    select coalesce(sum(st.amount_paise - st.covered_paise), 0)::bigint as later
    from public.fee_installment_status(p_plan) st
    where st.due_on > public.today_ist()
  )
  select op.opening, i2.total, i2.due, a.fines, a.discounts, a.scholarships, a.waivers,
         m.paid, m.refunded,
         case when a.carried > 0 then o.outstanding - l.later
              else i2.due + op.opening + a.fines - a.discounts - a.scholarships - a.waivers
                     - m.paid + m.refunded end,
         o.outstanding,
         a.carried
  from p, i2, op, a, m, o, l;
$$;
revoke execute on function public.fee_plan_totals(uuid) from public, anon, authenticated;

-- student_fees: from 20261231000300_e2e_round3.sql, with three more keys on
-- each adjustment: moved_to (the branch of a same-year plan the carry went
-- to, so the app says "Moved to Kothrud" and not "Carried to next year"),
-- undone_paise (how much of that move was undone by the student coming
-- back) and back_on (the day they came back).
create or replace function public.student_fees(p_student uuid, p_year uuid default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_plan public.fee_plans;
  v_undone bigint;
begin
  select * into v_plan from public.fee_plans fp
  where fp.student_id = p_student
    and (p_year is null or fp.academic_year_id = p_year)
  order by (fp.batch_id = (select e.batch_id from public.enrolments e
                           where e.student_id = p_student and e.status = 'active')) desc nulls last,
           fp.created_at desc
  limit 1;
  if not (
    (p_student = public.current_user_id() and public.my_role() = 'student')
    or public.is_parent_of(p_student)
    or public.can_act('fees:view', coalesce(v_plan.branch_id,
         (select s.branch_id from public.students s where s.id = p_student)))
  ) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if v_plan.id is null then
    return null;
  end if;
  select u.undone_paise into v_undone from internal.fee_plan_undone(v_plan.id) u;
  return (
    select jsonb_build_object(
      'plan_id', v_plan.id,
      'academic_year_id', v_plan.academic_year_id,
      'year_label', (select y.label from public.academic_years y where y.id = v_plan.academic_year_id),
      'batch_name', (select b.name from public.batches b where b.id = v_plan.batch_id),
      'totals', (select to_jsonb(t) from public.fee_plan_totals(v_plan.id) t),
      'installments', (
        select coalesce(jsonb_agg(to_jsonb(st) order by st.seq), '[]'::jsonb)
        from public.fee_installment_status(v_plan.id) st
      ),
      'adjustments', (
        select coalesce(jsonb_agg(jsonb_build_object(
          'id', a.id, 'kind', a.kind, 'amount_paise', a.amount_paise, 'reason', a.reason,
          'created_at', a.created_at, 'late_fee', a.installment_id is not null,
          'waives_id', a.waives_id,
          'waived', exists (select 1 from public.fee_adjustments w where w.waives_id = a.id),
          'created_by', cb.full_name,
          'moved_to', a.moved_to,
          'undone_paise', case when a.moved_to is null then 0
            else least(a.amount_paise, greatest(v_undone - (a.moved_running - a.amount_paise), 0)) end,
          'back_on', case when a.moved_to is null then null else (
            select min(bt.transferred_on) from public.branch_transfers bt
            where bt.to_plan_id = v_plan.id and bt.created_at > a.created_at) end
        ) order by a.created_at), '[]'::jsonb)
        from (
          select x.*, tb.name as moved_to,
                 sum(case when tb.name is null then 0 else x.amount_paise end)
                   over (order by x.created_at, x.id) as moved_running
          from public.fee_adjustments x
          left join public.fee_plans tp
            on x.kind = 'carried_forward' and tp.id = x.carried_to_plan_id
               and tp.academic_year_id = x.academic_year_id
          left join public.branches tb on tb.id = tp.branch_id
          where x.plan_id = v_plan.id
        ) a
        left join public.profiles cb on cb.id = a.created_by
      ),
      'payments', (
        select coalesce(jsonb_agg(jsonb_build_object(
          'id', p.id, 'amount_paise', p.amount_paise, 'mode', p.mode, 'reference', p.reference,
          'paid_on', p.paid_on, 'reason', p.reason, 'reverses_payment_id', p.reverses_payment_id,
          'reversed', exists (select 1 from public.payments x where x.reverses_payment_id = p.id),
          'receipt_id', r.id, 'receipt_number', r.number, 'receipt_file_id', r.file_id,
          'received_by', rb.full_name, 'created_at', p.created_at)
          order by p.created_at desc), '[]'::jsonb)
        from public.payments p
        left join public.receipts r on r.payment_id = p.id
        left join public.profiles rb on rb.id = p.received_by
        where p.plan_id = v_plan.id
      ),
      'refunds', (
        select coalesce(jsonb_agg(jsonb_build_object(
          'id', rf.id, 'amount_paise', rf.amount_paise, 'mode', rf.mode, 'reference', rf.reference,
          'reason', rf.reason, 'refunded_on', rf.refunded_on, 'refunded_by', rb.full_name,
          'created_at', rf.created_at) order by rf.created_at desc), '[]'::jsonb)
        from public.refunds rf
        left join public.profiles rb on rb.id = rf.created_by
        where rf.plan_id = v_plan.id
      ),
      'reminders', (
        select coalesce(jsonb_agg(jsonb_build_object(
          'id', fr.id, 'amount_paise', fr.amount_paise, 'message', fr.message,
          'channel', fr.channel, 'sent_by', sb.full_name, 'sent_at', fr.sent_at)
          order by fr.sent_at desc), '[]'::jsonb)
        from public.fee_reminders fr
        left join public.profiles sb on sb.id = fr.sent_by
        where fr.plan_id = v_plan.id
          and (public.current_user_id() is distinct from p_student
               or internal.student_fee_alerts_on(p_student))
      )
    )
  );
end;
$$;
