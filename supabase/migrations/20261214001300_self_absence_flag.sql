-- With student self-absence switched off, the server refuses new leave
-- requests too (functional audit F17), not only the student screens.
-- Requests already made stay with staff to decide.

create or replace function public.request_leave(p_from date, p_to date, p_reason text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.current_user_id();
  v_today date := (now() at time zone 'Asia/Kolkata')::date;
  v_batch uuid;
  v_branch uuid;
  v_name text;
  v_id uuid;
  v_reason text := btrim(coalesce(p_reason, ''));
  v_title text;
  v_body text;
begin
  if not public.feature_on('selfAbsence') then
    raise exception 'Leave requests are switched off' using errcode = '42501', hint = 'feature_off';
  end if;
  if public.my_role() is distinct from 'student' then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if length(v_reason) not between 3 and 300 then
    raise exception 'Write a reason' using errcode = 'check_violation', hint = 'reason_required';
  end if;
  if p_from is null or p_to is null or p_to < p_from then
    raise exception 'Choose the days' using errcode = 'check_violation', hint = 'leave_dates';
  end if;
  if p_from < v_today then
    raise exception 'Leave cannot start in the past' using errcode = 'check_violation', hint = 'leave_past';
  end if;
  if p_from > v_today + 60 or p_to - p_from > 13 then
    raise exception 'At most 14 days, starting within 60 days'
      using errcode = 'check_violation', hint = 'leave_too_long';
  end if;

  select e.batch_id, e.branch_id into v_batch, v_branch
  from public.enrolments e
  where e.student_id = v_me and e.status = 'active';
  if v_batch is null then
    raise exception 'You are not in a batch' using errcode = 'check_violation', hint = 'leave_no_batch';
  end if;

  -- Serialise this student's requests so two taps cannot both pass the
  -- overlap check.
  perform 1 from public.students s where s.id = v_me for update;
  if (select count(*) from public.leave_requests lr
      where lr.student_id = v_me and lr.created_at >= now() - interval '1 day') >= 5 then
    raise exception 'Too many leave requests today' using errcode = 'P0429';
  end if;
  if exists (
    select 1 from public.leave_requests lr
    where lr.student_id = v_me
      and lr.status in ('pending', 'approved')
      and lr.from_date <= p_to and lr.to_date >= p_from
  ) then
    raise exception 'You already asked for leave on these days'
      using errcode = 'check_violation', hint = 'leave_overlap';
  end if;

  insert into public.leave_requests (student_id, batch_id, from_date, to_date, reason)
  values (v_me, v_batch, p_from, p_to, v_reason)
  returning id into v_id;

  select p.full_name into v_name from public.profiles p where p.id = v_me;
  v_title := left('Leave request: ' || v_name, 120);
  v_body := left(public.leave_days(p_from, p_to) || '. ' || v_reason, 1000);

  perform public.notify(sb.user_id, 'leave_requested', v_title, v_body,
    jsonb_build_object('screen', '/staff/leave-requests?id=' || v_id),
    v_branch, false)
  from public.staff_branches sb
  join public.profiles p on p.id = sb.user_id and p.role = 'admin'
  join public.admin_permissions ap on ap.user_id = sb.user_id and ap.permission = 'academics'
  where sb.branch_id = v_branch;

  return v_id;
end;
$$;
