-- Holidays become date ranges (owner, 2026-12-10): one row per break per
-- batch ("Diwali break, 1-15 Nov") instead of one row per day. Ranges of
-- the same batch may not overlap. Existing one-day rows are kept as
-- ranges that start and end on that day.

create extension if not exists btree_gist with schema extensions;

alter table public.batch_holidays
  add column starts_on date,
  add column ends_on date;

update public.batch_holidays set starts_on = holiday_on, ends_on = holiday_on;

alter table public.batch_holidays
  alter column starts_on set not null,
  alter column ends_on set not null,
  drop column holiday_on,
  add constraint batch_holidays_dates_check check (ends_on >= starts_on),
  add constraint batch_holidays_no_overlap
    exclude using gist (batch_id with =, daterange(starts_on, ends_on, '[]') with &&);

comment on table public.batch_holidays is
  'Holiday calendar per batch: date ranges (from, to, reason) that may not overlap. Lectures inside a range are skipped.';

-- The whole range falls inside the batch's academic year.
create or replace function public.check_batch_holiday()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.academic_years y
    where y.id = new.academic_year_id
      and new.starts_on >= y.starts_on
      and new.ends_on <= y.ends_on
  ) then
    raise exception 'The holiday is outside the batch''s academic year'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;
