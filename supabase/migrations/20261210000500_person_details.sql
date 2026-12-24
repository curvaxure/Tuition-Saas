-- Unit 11: Admins (Accounts switch) and the SuperAdmin edit a person's
-- name and staff contact details. Same rule as other account changes
-- (can_manage_person). Student details are edited on students directly.
create or replace function public.update_person_details(
  p_user uuid,
  p_full_name text,
  p_contact_email text default null,
  p_contact_phone text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.can_manage_person(p_user, 'edit') then
    raise exception 'Not allowed' using errcode = 'insufficient_privilege';
  end if;
  update public.profiles set
    full_name = btrim(p_full_name),
    contact_email = nullif(lower(btrim(p_contact_email)), ''),
    contact_phone = nullif(btrim(p_contact_phone), '')
  where id = p_user and anonymised_at is null;
  if not found then
    raise exception 'Person not found' using errcode = 'no_data_found';
  end if;
end;
$$;

revoke execute on function public.update_person_details(uuid, text, text, text) from public, anon;
grant execute on function public.update_person_details(uuid, text, text, text) to authenticated;
