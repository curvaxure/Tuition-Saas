-- Clash checks (security audit M6, L3).
--   * series_clashes checks the caller and caps the span before it makes
--     the weekly slots (an end date far away made millions of them).
--   * lecture_clashes names another lecture (its id, batch, subject) only
--     when the caller may see it; the times stay, so a shared teacher's
--     busy times still show. The room must be a room of the batch's
--     branch.

create or replace function public.lecture_clashes(
  p_batch uuid,
  p_teacher uuid,
  p_room uuid,
  p_ranges tstzrange[],
  p_ignore_series uuid default null,
  p_ignore_lecture uuid default null
)
returns table (
  kind text,
  lecture_id uuid,
  starts_at timestamptz,
  ends_at timestamptz,
  batch_name text,
  subject_name text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_room is not null and not exists (
    select 1 from public.rooms rm
    where rm.id = p_room and rm.branch_id = public.timetable_branch(p_batch)
  ) then
    raise exception 'The room is not an active room of this branch'
      using errcode = 'check_violation', hint = 'room_not_available';
  end if;
  perform public.timetable_branch(p_batch);
  if cardinality(p_ranges) > 400 then
    raise exception 'Too many lectures to check at once'
      using errcode = 'check_violation', hint = 'too_many';
  end if;

  return query
  select distinct on (l.id)
    case
      when l.batch_id = p_batch then 'batch'
      when l.teacher_id = p_teacher then 'teacher'
      else 'room'
    end,
    case when public.can_see_lecture(l.branch_id, l.batch_id, l.subject_id, l.teacher_id)
      then l.id end,
    l.starts_at,
    l.ends_at,
    case when public.can_see_lecture(l.branch_id, l.batch_id, l.subject_id, l.teacher_id)
      then b.name end,
    case when public.can_see_lecture(l.branch_id, l.batch_id, l.subject_id, l.teacher_id)
      then s.name end
  from public.lectures l
  join unnest(p_ranges) r on tstzrange(l.starts_at, l.ends_at) && r
  join public.batches b on b.id = l.batch_id
  join public.subjects s on s.id = l.subject_id
  where l.status = 'scheduled'
    and (l.batch_id = p_batch or l.teacher_id = p_teacher or (p_room is not null and l.room_id = p_room))
    and (p_ignore_lecture is null or l.id <> p_ignore_lecture)
    and not (
      p_ignore_series is not null
      and l.series_id = p_ignore_series
      and not l.is_custom
      and l.starts_at > now()
    )
  order by l.id, l.starts_at;
end;
$$;

create or replace function public.series_clashes(
  p_id uuid,
  p_batch uuid,
  p_teacher uuid,
  p_room uuid,
  p_weekday smallint,
  p_starts_at time,
  p_ends_at time,
  p_starts_on date,
  p_ends_on date
)
returns table (
  kind text,
  lecture_id uuid,
  starts_at timestamptz,
  ends_at timestamptz,
  batch_name text,
  subject_name text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_to date := p_ends_on;
  v_from date := greatest(p_starts_on, public.today_ist());
begin
  perform public.timetable_branch(p_batch);
  if v_to is null then
    select y.ends_on into v_to
    from public.batches b join public.academic_years y on y.id = b.academic_year_id
    where b.id = p_batch;
  end if;
  -- A year and a bit at most (lecture_clashes allows 400 ranges).
  if v_to - v_from > 400 then
    raise exception 'Too many lectures to check at once'
      using errcode = 'check_violation', hint = 'too_many';
  end if;
  return query
  select * from public.lecture_clashes(
    p_batch, p_teacher, p_room,
    coalesce((
      select array_agg(tstzrange(sl.starts_at, sl.ends_at))
      from public.series_slots(p_weekday, p_starts_at, p_ends_at,
                               v_from, v_to) sl
    ), '{}'),
    p_id, null
  );
end;
$$;
