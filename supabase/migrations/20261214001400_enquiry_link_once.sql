-- An enquiry is linked to one student only (functional audit F10): a
-- second admission from the same enquiry is refused instead of
-- replacing the first link. Linking the same student again is a no-op.

create or replace function public.link_enquiry_student(p_id uuid, p_student uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.enquiries;
begin
  select * into v_row from public.enquiries e where e.id = p_id and e.deleted_at is null for update;
  if not found then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  perform public.require_enquiries(v_row.branch_id);
  if not exists (select 1 from public.students s
                 where s.id = p_student and s.branch_id = v_row.branch_id) then
    raise exception 'student of another branch' using errcode = '23514', hint = 'enquiry_student';
  end if;
  if v_row.converted_student_id = p_student then
    return;
  end if;
  if v_row.converted_student_id is not null then
    raise exception 'This enquiry already joined as another student'
      using errcode = '23514', hint = 'enquiry_converted';
  end if;
  update public.enquiries
  set status = 'joined', follow_up_on = null, converted_student_id = p_student
  where id = p_id;
end;
$$;
