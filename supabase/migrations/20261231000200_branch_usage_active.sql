-- End-to-end test review (REV-2, 2026-12-31): an inactive branch no longer
-- counts against the plan's branch limit. Branches can't be deleted (their
-- receipts and history stay), so counting inactive ones left a centre that
-- closed a branch with no way to make room. Students and staff already count
-- only active people.
create or replace function internal.centre_usage(p_centre uuid)
returns table (students integer, branches integer, staff integer, storage_bytes bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select
    (select count(*)::int from public.profiles p
     where p.centre_id = p_centre and p.role = 'student' and p.is_active and p.deleted_at is null),
    (select count(*)::int from public.branches b where b.centre_id = p_centre and b.is_active),
    (select count(*)::int from public.profiles p
     where p.centre_id = p_centre and p.role in ('super_admin', 'admin', 'teacher')
       and p.is_active and p.deleted_at is null),
    (select coalesce(sum(f.size_bytes), 0)::bigint from public.files f
     where f.centre_id = p_centre and f.deleted_at is null and f.status = 'ready');
$$;

-- Making a branch active again takes a slot again, as for people.
create trigger zzz_plan_limit_reactivate
  after update of is_active on public.branches
  for each row when (new.is_active and not old.is_active)
  execute function internal.check_plan_limit();
