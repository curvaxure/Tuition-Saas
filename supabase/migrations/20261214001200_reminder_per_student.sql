-- One fee reminder per student per day (functional audit F15), not per
-- fee plan: around the year change a student can have two plans in
-- Dues. Sending locks the student, so two staff sending at once agree.

-- Whether the student got a fee reminder today (any of their plans).
create or replace function public.reminded_today(p_student uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.fee_reminders r
    join public.fee_plans fp on fp.id = r.plan_id
    where fp.student_id = p_student
      and (r.sent_at at time zone 'Asia/Kolkata')::date = public.today_ist()
  );
$$;

revoke execute on function public.reminded_today(uuid) from public, anon, authenticated;

create or replace function public.fee_reminder_preview(p_plans uuid[])
returns table (plan_id uuid, full_name text, amount_paise bigint, message text, sent_today boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if cardinality(coalesce(p_plans, '{}')) > 500 then
    raise exception 'At most 500 students at a time' using errcode = 'check_violation';
  end if;
  return query
  select fp.id, pr.full_name, rt.amount_paise, rt.message,
         public.reminded_today(fp.student_id)
  from public.fee_plans fp
  join public.profiles pr on pr.id = fp.student_id
  cross join lateral public.fee_reminder_text(fp.id) rt
  where fp.id = any (p_plans)
    and public.can_act('fees', fp.branch_id)
  order by lower(pr.full_name);
end;
$$;

create or replace function public.send_fee_reminders(p_plans uuid[])
returns table (plan_id uuid, sent boolean, skipped text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_plan public.fee_plans;
  v_text record;
  v_notice uuid;
  v_email boolean;
begin
  if cardinality(coalesce(p_plans, '{}')) = 0 or cardinality(p_plans) > 500 then
    raise exception 'Choose 1 to 500 students' using errcode = 'check_violation';
  end if;
  foreach v_id in array p_plans loop
    plan_id := v_id;
    sent := false;
    skipped := null;
    select * into v_plan from public.fee_plans fp where fp.id = v_id for update;
    if not found or not public.can_act('fees', v_plan.branch_id) then
      raise exception 'Fee plan not found' using errcode = 'no_data_found';
    end if;
    perform 1 from public.students st where st.id = v_plan.student_id for update;
    select * into v_text from public.fee_reminder_text(v_id);
    if v_text.message is null then
      skipped := 'nothing_due';
    elsif public.reminded_today(v_plan.student_id) then
      skipped := 'sent_today';
    else
      v_notice := public.notify(v_plan.student_id, 'fee_reminder', 'Fee reminder', v_text.message,
        jsonb_build_object('screen', '/student/me/fees'), v_plan.branch_id, true);
      if v_notice is null then
        skipped := 'inactive';
      else
        v_email := exists (select 1 from public.notification_outbox o
                           where o.notification_id = v_notice and o.channel = 'email');
        insert into public.fee_reminders (plan_id, amount_paise, message, channel, sent_by)
        values (v_id, v_text.amount_paise, v_text.message,
                case when v_email then 'app_email' else 'app' end, public.current_user_id());
        sent := true;
      end if;
    end if;
    return next;
  end loop;
end;
$$;

