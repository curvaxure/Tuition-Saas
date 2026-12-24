-- M5a: move existing checks from the old seven switches onto the finer
-- office staff permissions (roles doc "Office staff presets").
--
-- Each function or policy below swaps one old switch name for a new one in
-- its can_act(...) / has_perm(...) calls. The body is read from the live
-- database (pg_get_functiondef / pg_policies), so the latest version of
-- each object is the one changed; nothing else in it moves.
--   '<name>'       edit or more        '<name>:view'  view or more
-- Objects that mix areas (file uploads, promotion, people accounts,
-- profiles) keep the old broad switch.
--
-- Money: recording a payment and refunding, reversing or waiving are
-- separate (separation of duty): reverse_payment, record_refund and
-- waive_fine also need fees_adjust; batch fee plans and fine settings need
-- fees_adjust.

create temporary table m5_swaps (kind text, name text, old text, new text);

insert into m5_swaps values
  -- attendance
  ('f', 'can_mark_attendance', 'academics', 'attendance'),
  ('f', 'save_attendance', 'academics', 'attendance'),
  -- timetable and substitutes
  ('f', 'can_change_lecture', 'academics', 'timetable'),
  ('f', 'timetable_branch', 'academics', 'timetable'),
  ('f', 'lecture_for_substitute', 'academics', 'timetable'),
  -- leave approval
  ('f', 'decide_leave', 'academics', 'leave'),
  ('f', 'decide_teacher_leave', 'academics', 'leave'),
  -- syllabus, content, exams, results, report cards
  ('f', 'apply_class', 'academics', 'content'),
  ('f', 'apply_subject', 'academics', 'content'),
  ('f', 'can_edit_content', 'academics', 'content'),
  ('f', 'can_post_content', 'academics', 'content'),
  ('f', 'delete_exam', 'academics', 'content'),
  ('f', 'save_exam', 'academics', 'content'),
  ('f', 'publish_exam_results', 'academics', 'content'),
  ('f', 'report_card_targets', 'academics', 'content'),
  ('f', 'hide_doubt', 'academics', 'content'),
  ('f', 'hide_doubt_reply', 'academics', 'content'),
  ('f', 'doubt_detail', 'academics', 'content:view'),
  ('f', 'exam_detail', 'academics', 'content:view'),
  ('f', 'exam_list', 'academics', 'content:view'),
  ('f', 'report_card_list', 'academics', 'content:view'),
  ('f', 'student_exam_results', 'academics', 'content:view'),
  ('p', 'classes.classes_insert', 'academics', 'content'),
  ('p', 'classes.classes_update', 'academics', 'content'),
  ('p', 'subjects.subjects_insert', 'academics', 'content'),
  ('p', 'subjects.subjects_update', 'academics', 'content'),
  ('p', 'report_cards.report_cards_select', 'academics', 'content:view'),
  -- branch setup: batches, rooms, holidays
  ('p', 'batches.batches_insert', 'academics', 'setup'),
  ('p', 'batches.batches_update', 'academics', 'setup'),
  ('p', 'batch_subjects.batch_subjects_insert', 'academics', 'setup'),
  ('p', 'batch_subjects.batch_subjects_delete', 'academics', 'setup'),
  ('p', 'batch_holidays.batch_holidays_insert', 'academics', 'setup'),
  ('p', 'batch_holidays.batch_holidays_update', 'academics', 'setup'),
  ('p', 'batch_holidays.batch_holidays_delete', 'academics', 'setup'),
  ('p', 'rooms.rooms_insert', 'academics', 'setup'),
  ('p', 'rooms.rooms_update', 'academics', 'setup'),
  ('p', 'class_year_starts.class_year_starts_insert', 'academics', 'setup'),
  ('p', 'class_year_starts.class_year_starts_update', 'academics', 'setup'),
  ('p', 'class_year_starts.class_year_starts_delete', 'academics', 'setup'),
  -- teachers: add, edit, assign batches
  ('p', 'teacher_assignments.teacher_assignments_insert', 'academics', 'teachers'),
  ('p', 'teacher_assignments.teacher_assignments_update', 'academics', 'teachers'),
  ('p', 'teacher_assignments.teacher_assignments_delete', 'academics', 'teachers'),
  ('p', 'teacher_subjects.teacher_subjects_insert', 'accounts', 'teachers'),
  ('p', 'teacher_subjects.teacher_subjects_delete', 'accounts', 'teachers'),
  ('f', 'add_teacher_branch', 'accounts', 'teachers'),
  ('f', 'remove_teacher_branch', 'accounts', 'teachers'),
  ('f', 'find_teacher', 'accounts', 'teachers'),
  -- students and parents
  ('p', 'students.students_update', 'accounts', 'students'),
  ('p', 'enrolments.enrolments_insert', 'accounts', 'students'),
  ('p', 'enrolments.enrolments_update', 'accounts', 'students'),
  ('p', 'data_requests.data_requests_insert', 'accounts', 'students'),
  ('p', 'data_requests.data_requests_update', 'accounts', 'students'),
  ('p', 'data_requests.data_requests_select', 'accounts', 'students:view'),
  ('f', 'handle_data_request', 'accounts', 'students'),
  ('f', 'student_consents', 'accounts', 'students:view'),
  ('f', 'student_data_export', 'accounts', 'students'),
  -- fees: reading
  ('p', 'payments.payments_select', 'fees', 'fees:view'),
  ('p', 'receipts.receipts_select', 'fees', 'fees:view'),
  ('p', 'refunds.refunds_select', 'fees', 'fees:view'),
  ('p', 'fee_plans.fee_plans_select', 'fees', 'fees:view'),
  ('p', 'fee_installments.fee_installments_select', 'fees', 'fees:view'),
  ('p', 'fee_adjustments.fee_adjustments_select', 'fees', 'fees:view'),
  ('p', 'fee_reminders.fee_reminders_select', 'fees', 'fees:view'),
  ('p', 'fee_fine_settings.fee_fine_settings_select', 'fees', 'fees:view'),
  ('f', 'fee_dues', 'fees', 'fees:view'),
  ('f', 'student_fees', 'fees', 'fees:view'),
  ('f', 'payments_between', 'fees', 'fees:view'),
  ('f', 'refunds_between', 'fees', 'fees:view'),
  ('f', 'fine_settings', 'fees', 'fees:view'),
  ('f', 'fee_reminder_preview', 'fees', 'fees:view'),
  -- fees: recording and reminders
  ('f', 'send_fee_reminders', 'fees', 'fees_record'),
  -- fees: refunds, discounts, fee plans, fines
  ('p', 'batch_fees.batch_fees_insert', 'fees', 'fees_adjust'),
  ('p', 'batch_fees.batch_fees_update', 'fees', 'fees_adjust'),
  ('f', 'save_fine_settings', 'fees', 'fees_adjust'),
  -- teacher pay: reading
  ('p', 'pay_periods.pay_periods_select', 'teacher_pay', 'teacher_pay:view'),
  ('p', 'pay_lines.pay_lines_select', 'teacher_pay', 'teacher_pay:view'),
  ('p', 'payouts.payouts_select', 'teacher_pay', 'teacher_pay:view'),
  ('f', 'pay_period_list', 'teacher_pay', 'teacher_pay:view'),
  ('f', 'pay_period_lines', 'teacher_pay', 'teacher_pay:view'),
  ('f', 'can_read_pay_line', 'teacher_pay', 'teacher_pay:view'),
  -- enquiries and announcements: reading
  ('p', 'enquiries.enquiries_select', 'enquiries', 'enquiries:view'),
  ('f', 'enquiry_list', 'enquiries', 'enquiries:view'),
  ('f', 'enquiry_followups_due', 'enquiries', 'enquiries:view'),
  ('f', 'announcement_list', 'announcements', 'announcements:view');

do $$
declare
  s record;
  f record;
  v_def text;
  v_new text;
  v_table text;
  v_policy text;
  v_qual text;
  v_check text;
begin
  for s in select * from m5_swaps where kind = 'f' loop
    for f in
      select p.oid from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.proname = s.name and p.prokind = 'f'
    loop
      v_def := pg_get_functiondef(f.oid);
      v_new := replace(replace(v_def,
        format('can_act(%L,', s.old), format('can_act(%L,', s.new)),
        format('has_perm(%L)', s.old), format('has_perm(%L)', s.new));
      if v_new = v_def then
        raise exception 'm5: % has no check on %', s.name, s.old;
      end if;
      execute v_new;
    end loop;
    if not found then
      raise exception 'm5: function % not found', s.name;
    end if;
  end loop;

  for s in select * from m5_swaps where kind = 'p' loop
    v_table := split_part(s.name, '.', 1);
    v_policy := split_part(s.name, '.', 2);
    select qual, with_check into v_qual, v_check from pg_policies
    where schemaname = 'public' and tablename = v_table and policyname = v_policy;
    if not found then
      raise exception 'm5: policy % not found', s.name;
    end if;
    v_qual := replace(replace(v_qual,
      format('can_act(%L::text,', s.old), format('can_act(%L::text,', s.new)),
      format('has_perm(%L::text)', s.old), format('has_perm(%L::text)', s.new));
    v_check := replace(replace(v_check,
      format('can_act(%L::text,', s.old), format('can_act(%L::text,', s.new)),
      format('has_perm(%L::text)', s.old), format('has_perm(%L::text)', s.new));
    if v_qual is not null then
      execute format('alter policy %I on public.%I using (%s)', v_policy, v_table, v_qual);
    end if;
    if v_check is not null then
      execute format('alter policy %I on public.%I with check (%s)', v_policy, v_table, v_check);
    end if;
  end loop;
end;
$$;

-- Refunds, reversals and waived fines need fees_adjust as well as the
-- fee plan check every money change already makes.
create or replace function public.require_fees_adjust(p_branch uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.can_act('fees_adjust', p_branch) then
    raise exception 'Refunds, reversals and waivers need the refunds permission'
      using errcode = 'insufficient_privilege', hint = 'fees_adjust';
  end if;
end;
$$;

revoke execute on function public.require_fees_adjust(uuid) from public, anon;
grant execute on function public.require_fees_adjust(uuid) to authenticated;

do $$
declare
  r record;
  v_def text;
  v_new text;
begin
  for r in select * from (values
    ('reverse_payment', 'v_plan := public.fee_plan_for_change(v_payment.plan_id);'),
    ('record_refund', E'begin\n  if p_amount is null'),
    ('waive_fine', 'perform public.fee_plan_for_change(v_fine.plan_id);')
  ) as t(fn, anchor) loop
    v_def := pg_get_functiondef(format('public.%I', r.fn)::regproc);
    if position(r.anchor in v_def) = 0 then
      raise exception 'm5: % has no fee plan check to extend', r.fn;
    end if;
    v_new := case r.fn
      when 'reverse_payment' then replace(v_def, r.anchor,
        r.anchor || E'\n  perform public.require_fees_adjust(v_plan.branch_id);')
      when 'record_refund' then replace(v_def, r.anchor,
        E'begin\n  perform public.require_fees_adjust(v_plan.branch_id);\n  if p_amount is null')
      else replace(v_def, r.anchor, r.anchor
        || E'\n  perform public.require_fees_adjust((select fp.branch_id from public.fee_plans fp where fp.id = v_fine.plan_id));')
    end;
    execute v_new;
  end loop;
end;
$$;

drop table m5_swaps;

select public.adopt_definer_functions();
