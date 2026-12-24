-- Promotion counts every new-year fee plan it could not make (functional
-- audit F04): without the Fees switch, or without a fee on the new
-- batch, the student is counted in fee_plans_missing so Fees staff are
-- told, instead of the plan silently not being made.

create or replace function public.promote_students(p_from_batch uuid, p_to_year uuid, p_moves jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_batch public.batches;
  v_from public.academic_years;
  v_to public.academic_years;
  m jsonb;
  v_student uuid;
  v_action text;
  v_target public.batches;
  v_enrolment public.enrolments;
  v_end date;
  v_start date;
  v_fees boolean;
  v_opening bigint;
  v_counts jsonb := '{"promoted":0,"repeated":0,"left":0,"fee_plans":0,"fee_plans_missing":0}';
begin
  select * into v_batch from public.batches b where b.id = p_from_batch for update;
  if v_batch.id is null or not public.can_act('academics', v_batch.branch_id) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select * into v_from from public.academic_years y where y.id = v_batch.academic_year_id;
  select * into v_to from public.academic_years y where y.id = p_to_year;
  if v_to.id is null or v_to.starts_on <= v_from.starts_on then
    raise exception 'pick a later year' using errcode = '23514', hint = 'rollover_years';
  end if;
  if jsonb_typeof(p_moves) is distinct from 'array'
     or jsonb_array_length(p_moves) not between 1 and 500
     or (select count(distinct x ->> 'student_id') from jsonb_array_elements(p_moves) x)
        <> jsonb_array_length(p_moves) then
    raise exception 'bad moves' using errcode = '23514', hint = 'promotion';
  end if;
  v_fees := public.can_act('fees', v_batch.branch_id);
  v_start := greatest(current_date, v_to.starts_on);

  for m in select value from jsonb_array_elements(p_moves) loop
    v_student := (m ->> 'student_id')::uuid;
    v_action := m ->> 'action';
    select * into v_enrolment from public.enrolments e
    where e.student_id = v_student and e.batch_id = p_from_batch and e.status = 'active'
    for update;
    if v_enrolment.id is null or v_action is null
       or v_action not in ('promote', 'repeat', 'leave') then
      raise exception 'bad move' using errcode = '23514', hint = 'promotion';
    end if;
    if v_action <> 'leave' then
      select * into v_target from public.batches b where b.id = (m ->> 'batch_id')::uuid;
      if v_target.id is null or v_target.academic_year_id <> p_to_year
         or v_target.branch_id <> v_batch.branch_id or not v_target.is_active then
        raise exception 'bad target batch' using errcode = '23514', hint = 'promotion_batch';
      end if;
    end if;

    v_end := greatest(v_enrolment.starts_on, least(current_date, v_from.ends_on));
    update public.enrolments
    set status = case when v_action = 'leave' then 'left' else 'completed' end, ends_on = v_end
    where id = v_enrolment.id;

    if v_action = 'leave' then
      v_counts := jsonb_set(v_counts, '{left}', to_jsonb((v_counts ->> 'left')::int + 1));
      continue;
    end if;
    insert into public.enrolments (student_id, batch_id, starts_on)
    values (v_student, v_target.id, v_start);
    if v_action = 'promote' then
      v_counts := jsonb_set(v_counts, '{promoted}', to_jsonb((v_counts ->> 'promoted')::int + 1));
    else
      v_counts := jsonb_set(v_counts, '{repeated}', to_jsonb((v_counts ->> 'repeated')::int + 1));
    end if;

    -- The new year's fee plan, carrying last year's unpaid balance.
    if not exists (select 1 from public.fee_plans fp
                   where fp.student_id = v_student and fp.academic_year_id = p_to_year) then
      if v_fees and exists (select 1 from public.batch_fees bf where bf.batch_id = v_target.id) then
        select coalesce(greatest(t.outstanding_paise, 0), 0) into v_opening
        from public.fee_plans fp, lateral public.fee_plan_totals(fp.id) t
        where fp.student_id = v_student and fp.academic_year_id = v_from.id;
        perform public.create_fee_plan(v_student, 0, 0, coalesce(v_opening, 0),
          left('Promoted from ' || v_batch.name || ' (' || v_from.label || ')', 300));
        v_counts := jsonb_set(v_counts, '{fee_plans}', to_jsonb((v_counts ->> 'fee_plans')::int + 1));
      else
        v_counts := jsonb_set(v_counts, '{fee_plans_missing}',
                              to_jsonb((v_counts ->> 'fee_plans_missing')::int + 1));
      end if;
    end if;
  end loop;
  return v_counts;
end;
$$;
