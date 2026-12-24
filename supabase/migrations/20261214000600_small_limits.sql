-- Small limits (security audit L1, L4, L5).
--   * reserve_reset(): counts and records a reset request in one step
--     under a lock per username, so parallel requests cannot pass the
--     hourly limit together (request-reset calls it).
--   * register_push_token keeps the 10 most recent devices of a person.
--   * request_leave: at most 5 requests a day per student (each tells
--     staff), so withdraw-and-ask-again cannot flood their inbox.

create or replace function public.reserve_reset(p_username text, p_limit integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := lower(btrim(coalesce(p_username, '')));
begin
  perform pg_advisory_xact_lock(hashtextextended('reset:' || v_name, 0));
  if (select count(*) from public.reset_requests r
      where lower(r.username) = v_name and r.requested_at >= now() - interval '1 hour') >= p_limit then
    return false;
  end if;
  insert into public.reset_requests (username) values (v_name);
  return true;
end;
$$;

revoke execute on function public.reserve_reset(text, integer) from public, anon, authenticated;
grant execute on function public.reserve_reset(text, integer) to service_role;

create or replace function public.register_push_token(
  p_token text,
  p_platform text,
  p_device text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.current_user_id();
begin
  if me is null or public.my_role() is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  insert into public.push_tokens (user_id, token, platform, device_name)
  values (me, p_token, p_platform, nullif(btrim(p_device), ''))
  on conflict (user_id, token) do update
    set platform = excluded.platform, device_name = excluded.device_name,
        last_seen_at = now();
  delete from public.push_tokens t
  where t.user_id = me
    and t.id not in (
      select k.id from public.push_tokens k where k.user_id = me
      order by k.last_seen_at desc limit 10
    );
end;
$$;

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
