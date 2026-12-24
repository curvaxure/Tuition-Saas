-- Unit 35 fix: the suggested batch of the new year no longer needs the same
-- board, medium and shift. The next class is the first class above this one
-- with an active batch in the new year; its batches are ranked by how
-- closely they match (board, then medium, then shift), then by name.

create or replace function public.promotion_candidates(p_batch uuid, p_to_year uuid)
returns table (
  student_id uuid,
  full_name text,
  admission_no text,
  outstanding_paise bigint,
  next_batch_id uuid,
  same_batch_id uuid
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_batch public.batches;
  v_class public.classes;
  v_next uuid;
  v_same uuid;
  v_fees boolean;
begin
  select * into v_batch from public.batches b where b.id = p_batch;
  if v_batch.id is null or not public.can_act('academics', v_batch.branch_id) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select * into v_class from public.classes c where c.id = v_batch.class_id;
  v_fees := public.can_act('fees', v_batch.branch_id);

  select b.id into v_next
  from public.batches b join public.classes c on c.id = b.class_id
  where b.branch_id = v_batch.branch_id and b.academic_year_id = p_to_year and b.is_active
    -- Classes are ordered by their sort order, then the number in the name.
    and (c.sort_order, coalesce(substring(c.name from '[0-9]+')::int, 0))
        > (v_class.sort_order, coalesce(substring(v_class.name from '[0-9]+')::int, 0))
  order by c.sort_order, coalesce(substring(c.name from '[0-9]+')::int, 0), c.name,
           (b.board_id = v_batch.board_id) desc, (b.medium_id = v_batch.medium_id) desc,
           (b.shift = v_batch.shift) desc, b.name
  limit 1;

  select b.id into v_same
  from public.batches b
  where b.branch_id = v_batch.branch_id and b.academic_year_id = p_to_year and b.is_active
    and b.class_id = v_batch.class_id
  order by (lower(b.name) = lower(v_batch.name)) desc,
           (b.board_id = v_batch.board_id) desc, (b.medium_id = v_batch.medium_id) desc,
           (b.shift = v_batch.shift) desc, b.name
  limit 1;

  return query
    select e.student_id, pr.full_name, s.admission_no,
           case when v_fees then (
             select greatest(t.outstanding_paise, 0) from public.fee_plans fp,
                    lateral public.fee_plan_totals(fp.id) t
             where fp.student_id = e.student_id and fp.academic_year_id = v_batch.academic_year_id
           ) end,
           v_next, v_same
    from public.enrolments e
    join public.students s on s.id = e.student_id
    join public.profiles pr on pr.id = e.student_id
    where e.batch_id = p_batch and e.status = 'active'
    order by pr.full_name, s.admission_no;
end;
$$;
