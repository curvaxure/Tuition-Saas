-- Unit 08: setup changes that touch several rows at once run in one
-- function call, so they apply everywhere or nowhere (owner, 2026-12-10).
-- All functions are security invoker: RLS, the past-year guard and the
-- other triggers apply exactly as for a direct write.

-- Make one academic year the current one (SuperAdmin).
create or replace function public.set_current_year(p_year_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
begin
  if public.my_role() is distinct from 'super_admin' then
    raise exception 'Only the SuperAdmin can change the current year' using errcode = '42501';
  end if;
  if not exists (select 1 from public.academic_years where id = p_year_id) then
    raise exception 'Academic year not found' using errcode = 'P0002';
  end if;
  update public.academic_years set is_current = false where is_current and id <> p_year_id;
  update public.academic_years set is_current = true where id = p_year_id and not is_current;
end;
$$;

-- Add or change a class in several branches. Each branch's row is found
-- by its current name (p_original_name, or p_name when adding); branches
-- without it get a new row. Returns the number of branches changed.
create or replace function public.apply_class(
  p_original_name text,
  p_name text,
  p_sort_order integer,
  p_is_active boolean,
  p_branch_ids uuid[]
)
returns integer
language plpgsql
set search_path = ''
as $$
declare
  branch uuid;
  target uuid;
  changed integer := 0;
begin
  if coalesce(cardinality(p_branch_ids), 0) = 0 then
    raise exception 'Pick at least one branch' using errcode = 'check_violation';
  end if;

  foreach branch in array p_branch_ids loop
    if not public.can_act('academics', branch) then
      raise exception 'Not allowed in this branch' using errcode = '42501';
    end if;

    select c.id into target
    from public.classes c
    where c.branch_id = branch
      and lower(btrim(c.name)) = lower(btrim(coalesce(p_original_name, p_name)));

    if target is null then
      insert into public.classes (branch_id, name, sort_order, is_active)
      values (branch, btrim(p_name), p_sort_order, p_is_active);
    else
      update public.classes
      set name = btrim(p_name), sort_order = p_sort_order, is_active = p_is_active
      where id = target;
    end if;
    changed := changed + 1;
  end loop;

  return changed;
end;
$$;

-- Add or change a subject in several branches, the same way as classes.
-- With p_academic_year_id, the subject's batches in that year (in those
-- branches) become exactly p_batch_ids.
create or replace function public.apply_subject(
  p_original_name text,
  p_name text,
  p_is_active boolean,
  p_branch_ids uuid[],
  p_academic_year_id uuid default null,
  p_batch_ids uuid[] default null
)
returns integer
language plpgsql
set search_path = ''
as $$
declare
  branch uuid;
  target uuid;
  changed integer := 0;
  picked uuid[] := coalesce(p_batch_ids, '{}');
begin
  if coalesce(cardinality(p_branch_ids), 0) = 0 then
    raise exception 'Pick at least one branch' using errcode = 'check_violation';
  end if;

  if p_academic_year_id is not null and (
    select count(*) from public.batches bt
    where bt.id = any (picked)
      and bt.branch_id = any (p_branch_ids)
      and bt.academic_year_id = p_academic_year_id
  ) <> cardinality(picked) then
    raise exception 'A picked batch is not in these branches or this year'
      using errcode = 'check_violation';
  end if;

  foreach branch in array p_branch_ids loop
    if not public.can_act('academics', branch) then
      raise exception 'Not allowed in this branch' using errcode = '42501';
    end if;

    select s.id into target
    from public.subjects s
    where s.branch_id = branch
      and lower(btrim(s.name)) = lower(btrim(coalesce(p_original_name, p_name)));

    if target is null then
      insert into public.subjects (branch_id, name, is_active)
      values (branch, btrim(p_name), p_is_active)
      returning id into target;
    else
      update public.subjects
      set name = btrim(p_name), is_active = p_is_active
      where id = target;
    end if;

    if p_academic_year_id is not null then
      delete from public.batch_subjects bs
      where bs.subject_id = target
        and bs.academic_year_id = p_academic_year_id
        and bs.batch_id <> all (picked);

      insert into public.batch_subjects (batch_id, subject_id)
      select bt.id, target
      from public.batches bt
      where bt.id = any (picked) and bt.branch_id = branch
      on conflict do nothing;
    end if;

    changed := changed + 1;
  end loop;

  return changed;
end;
$$;

-- Set one holiday (from, to, reason) for several batches. Rows in
-- p_replace_ids (the same holiday being edited) are removed first.
-- Returns the number of batches that now have the holiday.
create or replace function public.save_holiday(
  p_replace_ids uuid[],
  p_batch_ids uuid[],
  p_starts_on date,
  p_ends_on date,
  p_reason text
)
returns integer
language plpgsql
set search_path = ''
as $$
declare
  added integer;
begin
  if coalesce(cardinality(p_batch_ids), 0) = 0 then
    raise exception 'Pick at least one batch' using errcode = 'check_violation';
  end if;

  if coalesce(cardinality(p_replace_ids), 0) > 0 then
    delete from public.batch_holidays where id = any (p_replace_ids);
  end if;

  insert into public.batch_holidays (batch_id, starts_on, ends_on, reason)
  select distinct b, p_starts_on, p_ends_on, btrim(p_reason)
  from unnest(p_batch_ids) as b;

  get diagnostics added = row_count;
  return added;
end;
$$;

revoke execute on function
  public.set_current_year(uuid),
  public.apply_class(text, text, integer, boolean, uuid[]),
  public.apply_subject(text, text, boolean, uuid[], uuid, uuid[]),
  public.save_holiday(uuid[], uuid[], date, date, text)
  from public, anon;

grant execute on function
  public.set_current_year(uuid),
  public.apply_class(text, text, integer, boolean, uuid[]),
  public.apply_subject(text, text, boolean, uuid[], uuid, uuid[]),
  public.save_holiday(uuid[], uuid[], date, date, text)
  to authenticated;
