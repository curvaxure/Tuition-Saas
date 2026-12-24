-- Unit 17b: student leave pages live under Me (/student/me/leave), and
-- the call note stays with the staff: students cannot read the column.
-- See context/specs/17-self-absence.md.

-- Students read their requests without the call note. Admins read
-- requests through leave_request_list(), which returns it; the
-- Realtime feed only needs the other columns.
revoke select on table public.leave_requests from authenticated;
grant select (
  id, student_id, batch_id, branch_id, academic_year_id, from_date, to_date,
  reason, status, decided_by, decided_at, created_at, updated_at
) on table public.leave_requests to authenticated;

-- An Admin with the Academics switch (or the SuperAdmin) approves or
-- rejects after calling the parent.
create or replace function public.decide_leave(p_id uuid, p_approve boolean, p_call_note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.leave_requests;
  v_note text := btrim(coalesce(p_call_note, ''));
  v_kind text;
  v_title text;
  v_body text;
begin
  select * into v_row from public.leave_requests lr where lr.id = p_id for update;
  if not found or not (
    public.my_role() = 'super_admin'
    or (public.my_role() = 'admin' and v_row.branch_id = any (public.my_branches()))
  ) then
    raise exception 'Request not found' using errcode = 'no_data_found';
  end if;
  if not public.can_act('academics', v_row.branch_id) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if v_row.status <> 'pending' then
    raise exception 'This request was already decided or withdrawn'
      using errcode = 'check_violation', hint = 'leave_decided';
  end if;
  if p_approve is null then
    raise exception 'Approve or reject' using errcode = 'check_violation';
  end if;
  if length(v_note) not between 1 and 300 then
    raise exception 'Write a call note' using errcode = 'check_violation', hint = 'call_note_required';
  end if;

  update public.leave_requests set
    status = case when p_approve then 'approved' else 'rejected' end,
    call_note = v_note,
    decided_by = public.current_user_id(),
    decided_at = now()
  where id = p_id;

  -- Sheets saved as absent before the approval now show leave.
  if p_approve then
    update public.attendance a set status = 'on_leave', marked_by = public.current_user_id(), marked_at = now()
    from public.lectures l
    where l.id = a.lecture_id
      and a.student_id = v_row.student_id
      and a.status = 'absent'
      and l.batch_id = v_row.batch_id
      and (l.starts_at at time zone 'Asia/Kolkata')::date between v_row.from_date and v_row.to_date;
  end if;

  if p_approve then
    -- The call note stays with the staff; it is not sent to the student.
    v_kind := 'leave_approved';
    v_title := 'Leave approved';
    v_body := public.leave_days(v_row.from_date, v_row.to_date) || '. You are marked on leave.';
  else
    v_kind := 'leave_rejected';
    v_title := 'Leave not approved';
    v_body := public.leave_days(v_row.from_date, v_row.to_date)
      || '. Please come to class as usual.';
  end if;
  perform public.notify(v_row.student_id, v_kind, v_title, left(v_body, 1000),
    jsonb_build_object('screen', '/student/me/leave'),
    v_row.branch_id, true);
end;
$$;

revoke execute on function public.decide_leave(uuid, boolean, text) from public, anon;
grant execute on function public.decide_leave(uuid, boolean, text) to authenticated;
