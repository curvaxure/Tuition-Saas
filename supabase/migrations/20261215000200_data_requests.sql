-- Consent and data requests (Unit 40; requirements doc "Consent (DPDP)"
-- and the permission row "Consent records, data export, delete":
-- SuperAdmin all, Admin their branch, student their own, the parent acting).
--   * A student's parent asks from My data: a copy of the data, deleting
--     the account, or withdrawing consent. The office can also log a request
--     received on paper or by phone (the existing insert policy).
--   * An Admin with the Accounts switch, or the SuperAdmin, handles it:
--     export downloads the student's data; delete starts the 30-day delete;
--     withdrawal ends the consent and deactivates the account. Or declines
--     it with a note. The student is told either way.
-- Self-service (the parent doing it without the office) stays in Phase 3.

-- One open request of each kind per student.
create unique index data_requests_one_open_idx on public.data_requests (student_id, kind)
  where status = 'open';

-- The student reads their own requests.
create policy data_requests_select_own on public.data_requests
  for select to authenticated
  using (student_id = public.current_user_id() and public.my_role() = 'student');

-- Student (parent acting): ask. The office with the Accounts switch is told.
create or replace function public.ask_data_request(
  p_kind text,
  p_requested_by text,
  p_note text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.current_user_id();
  v_branch uuid;
  v_name text;
  v_id uuid;
  v_label text;
  r record;
begin
  if public.my_role() is distinct from 'student' then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if p_kind not in ('export', 'delete', 'withdraw_consent') then
    raise exception 'Unknown request' using errcode = 'check_violation';
  end if;
  if length(btrim(coalesce(p_requested_by, ''))) not between 2 and 100 then
    raise exception 'Write your name' using errcode = 'check_violation', hint = 'requested_by';
  end if;
  if exists (select 1 from public.data_requests d
             where d.student_id = v_me and d.kind = p_kind and d.status = 'open') then
    raise exception 'Already asked' using errcode = 'unique_violation', hint = 'request_open';
  end if;
  insert into public.data_requests (student_id, kind, requested_by, note)
  values (v_me, p_kind, btrim(p_requested_by), nullif(btrim(coalesce(p_note, '')), ''))
  returning id, branch_id into v_id, v_branch;

  select p.full_name into v_name from public.profiles p where p.id = v_me;
  v_label := case p_kind when 'export' then 'a copy of their data'
                         when 'delete' then 'their account to be deleted'
                         else 'to withdraw consent' end;
  for r in
    select distinct p.id from public.profiles p
    where p.is_active and p.deleted_at is null
      and (p.role = 'super_admin'
           or (p.role = 'admin'
               and exists (select 1 from public.staff_branches sb
                           where sb.user_id = p.id and sb.branch_id = v_branch)
               and exists (select 1 from public.admin_permissions ap
                           where ap.user_id = p.id and ap.permission = 'accounts')))
  loop
    perform public.notify(r.id, 'data_request', 'New data request',
      v_name || '''s parent asked for ' || v_label || '.',
      jsonb_build_object('screen', '/staff/super/consent-requests'), v_branch, false);
  end loop;
  return v_id;
end;
$$;
revoke execute on function public.ask_data_request(text, text, text) from public, anon;
grant execute on function public.ask_data_request(text, text, text) to authenticated;

-- Consent records of a student, for the office (consents are not branch-
-- scoped, so Admins read them through this).
create or replace function public.student_consents(p_student uuid)
returns table (
  id uuid,
  method text,
  given_by_name text,
  relation text,
  paper_form_no text,
  given_at timestamptz,
  withdrawn_at timestamptz,
  policy_version text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (public.can_act('accounts', (select s.branch_id from public.students s where s.id = p_student))
          or (p_student = public.current_user_id() and public.my_role() = 'student')) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  return query
    select c.id, c.method, c.given_by_name, c.relation, c.paper_form_no, c.given_at,
           c.withdrawn_at, v.version::text
    from public.consents c
    join public.policy_versions v on v.id = c.policy_version_id
    where c.student_id = p_student
    order by c.given_at desc;
end;
$$;
revoke execute on function public.student_consents(uuid) from public, anon;
grant execute on function public.student_consents(uuid) to authenticated;

-- Everything stored about a student, for an export request.
create or replace function public.student_data_export(p_student uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_branch uuid;
begin
  select s.branch_id into v_branch from public.students s where s.id = p_student;
  if v_branch is null or not public.can_act('accounts', v_branch) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'exported_at', now(),
    'account', (select jsonb_build_object('username', p.username, 'full_name', p.full_name,
                  'contact_email', p.contact_email, 'contact_phone', p.contact_phone,
                  'is_active', p.is_active, 'created_at', p.created_at)
                from public.profiles p where p.id = p_student),
    'student', (select to_jsonb(s) - 'id' || jsonb_build_object('branch', b.name)
                from public.students s join public.branches b on b.id = s.branch_id
                where s.id = p_student),
    'enrolments', (select coalesce(jsonb_agg(jsonb_build_object('batch', bt.name, 'branch', b.name,
                     'year', y.label, 'status', e.status, 'starts_on', e.starts_on,
                     'ends_on', e.ends_on) order by e.starts_on), '[]'::jsonb)
                   from public.enrolments e
                   join public.batches bt on bt.id = e.batch_id
                   join public.branches b on b.id = e.branch_id
                   join public.academic_years y on y.id = e.academic_year_id
                   where e.student_id = p_student),
    'consents', (select coalesce(jsonb_agg(to_jsonb(c) - 'student_id'), '[]'::jsonb)
                 from public.consents c where c.student_id = p_student),
    'attendance', (select coalesce(jsonb_agg(to_jsonb(a) - 'student_id'), '[]'::jsonb)
                   from public.attendance a where a.student_id = p_student),
    'leave_requests', (select coalesce(jsonb_agg(to_jsonb(l) - 'student_id'), '[]'::jsonb)
                       from public.leave_requests l where l.student_id = p_student),
    'fee_plans', (select coalesce(jsonb_agg(to_jsonb(f) - 'student_id'), '[]'::jsonb)
                  from public.fee_plans f where f.student_id = p_student),
    'fee_installments', (select coalesce(jsonb_agg(to_jsonb(f) - 'student_id'), '[]'::jsonb)
                         from public.fee_installments f where f.student_id = p_student),
    'fee_adjustments', (select coalesce(jsonb_agg(to_jsonb(f) - 'student_id'), '[]'::jsonb)
                        from public.fee_adjustments f where f.student_id = p_student),
    'payments', (select coalesce(jsonb_agg(to_jsonb(f) - 'student_id'), '[]'::jsonb)
                 from public.payments f where f.student_id = p_student),
    'refunds', (select coalesce(jsonb_agg(to_jsonb(f) - 'student_id'), '[]'::jsonb)
                from public.refunds f where f.student_id = p_student),
    'exam_marks', (select coalesce(jsonb_agg(to_jsonb(m) - 'student_id'), '[]'::jsonb)
                   from public.exam_marks m where m.student_id = p_student),
    'submissions', (select coalesce(jsonb_agg(to_jsonb(x) - 'student_id'), '[]'::jsonb)
                    from public.submissions x where x.student_id = p_student),
    'quiz_attempts', (select coalesce(jsonb_agg(to_jsonb(q) - 'student_id'), '[]'::jsonb)
                      from public.quiz_attempts q where q.student_id = p_student),
    'branch_transfers', (select coalesce(jsonb_agg(to_jsonb(t) - 'student_id'), '[]'::jsonb)
                         from public.branch_transfers t where t.student_id = p_student),
    'data_requests', (select coalesce(jsonb_agg(to_jsonb(d) - 'student_id'), '[]'::jsonb)
                      from public.data_requests d where d.student_id = p_student));
end;
$$;
revoke execute on function public.student_data_export(uuid) from public, anon;
grant execute on function public.student_data_export(uuid) to authenticated;

-- The office: done (doing what was asked) or declined (with a note).
create or replace function public.handle_data_request(
  p_request uuid,
  p_status text,
  p_note text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_req public.data_requests;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_title text;
begin
  select * into v_req from public.data_requests d where d.id = p_request for update;
  if v_req.id is null or not public.can_act('accounts', v_req.branch_id) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if v_req.status <> 'open' then
    raise exception 'Already handled' using errcode = 'check_violation', hint = 'request_handled';
  end if;
  if p_status not in ('done', 'rejected') then
    raise exception 'Unknown status' using errcode = 'check_violation';
  end if;
  if p_status = 'rejected' and (v_note is null or length(v_note) < 3) then
    raise exception 'Write a reason' using errcode = 'check_violation', hint = 'reason_required';
  end if;
  if v_note is not null and length(v_note) > 500 then
    raise exception 'Note is too long' using errcode = 'check_violation';
  end if;

  update public.data_requests set
    status = p_status,
    note = coalesce(v_note, note),
    handled_by = public.current_user_id(),
    handled_at = now()
  where id = p_request;

  v_title := case v_req.kind when 'export' then 'Your data request'
                             when 'delete' then 'Your delete request'
                             else 'Your consent withdrawal' end;
  -- Told before the account is closed (closed accounts get no messages).
  perform public.notify(v_req.student_id, 'data_request',
    v_title || case p_status when 'done' then ' is done' else ' was declined' end,
    case
      when p_status = 'rejected' then v_note
      when v_req.kind = 'export' then 'The office has a copy of your data ready. Please collect it.'
      when v_req.kind = 'delete' then 'Your account will be deleted. It can still be restored for 30 days by asking the office.'
      else 'Consent is withdrawn and the account is closed.'
    end,
    jsonb_build_object('screen', '/student/me/data'), v_req.branch_id, true);

  if p_status = 'done' and v_req.kind = 'withdraw_consent' then
    update public.consents set withdrawn_at = now()
    where student_id = v_req.student_id and withdrawn_at is null;
    update public.profiles set is_active = false
    where id = v_req.student_id and deleted_at is null;
  elsif p_status = 'done' and v_req.kind = 'delete' then
    update public.profiles set deleted_at = now()
    where id = v_req.student_id and deleted_at is null;
  end if;
end;
$$;
revoke execute on function public.handle_data_request(uuid, text, text) from public, anon;
grant execute on function public.handle_data_request(uuid, text, text) to authenticated;
