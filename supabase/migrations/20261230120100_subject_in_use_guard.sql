-- A subject cannot be made inactive while an active batch of a year that
-- has not ended still studies it (batch_subjects). Before this, Setup let
-- office staff switch a subject off under running batches, which left their
-- timetable and teacher assignments on a hidden subject (E2E test,
-- 2026-12-30). The app hides "Make inactive" and the Active box in that
-- case; this trigger refuses it for every path (apply_subject, direct
-- update), with the same "in use" shape as save_onboarding_branches
-- (hint branch_in_use) and guard_assignment_lectures.
--
-- Additive: one new function and one new BEFORE trigger. Reactivating and
-- renaming are untouched. Past years do not count, so a subject that was
-- only taught last year can still be retired.

create or replace function public.guard_subject_in_use()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  if old.is_active and not new.is_active then
    select count(*) into v_count
    from public.batch_subjects bs
    join public.batches b on b.id = bs.batch_id
    join public.academic_years y on y.id = b.academic_year_id
    where bs.subject_id = new.id
      and b.is_active
      and y.ends_on >= (now() at time zone 'Asia/Kolkata')::date;
    if v_count > 0 then
      raise exception '% is studied by % active batches', new.name, v_count
        using errcode = 'check_violation', hint = 'subject_in_use';
    end if;
  end if;
  return new;
end;
$$;

revoke execute on function public.guard_subject_in_use() from public, anon, authenticated;

-- _20_: a check, after subjects_10_keep_branch (triggers run in name order).
create trigger subjects_20_in_use before update of is_active on public.subjects
  for each row execute function public.guard_subject_in_use();
