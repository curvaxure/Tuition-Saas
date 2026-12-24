-- Unit 20b: content_subjects also returns the branch (uploads need it).
drop function public.content_subjects(uuid, uuid);

-- The batch-and-subject pairs the caller sees content for, with counts.
--   student: the subjects of their batch;
--   teacher: their assignments that have not ended;
--   Admin and SuperAdmin: the subjects of every batch of p_branch in
--   p_year (default the current year).
create or replace function public.content_subjects(p_branch uuid default null, p_year uuid default null)
returns table (
  branch_id uuid,
  batch_id uuid,
  batch_name text,
  subject_id uuid,
  subject_name text,
  notes integer,
  recordings integer,
  class_notes integer,
  last_posted_at timestamptz,
  can_post boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  with pairs as (
    select bs.batch_id, bs.subject_id, bs.branch_id
    from public.batch_subjects bs
    where (public.my_role() = 'student' and bs.batch_id = any (public.my_batches()))
       or (public.my_role() in ('admin', 'super_admin')
           and bs.branch_id = p_branch
           and (public.my_role() = 'super_admin' or p_branch = any (public.my_branches()))
           and bs.academic_year_id = coalesce(
             p_year, (select y.id from public.academic_years y where y.is_current)))
    union
    select a.batch_id, a.subject_id, a.branch_id
    from public.teacher_assignments a
    where public.my_role() = 'teacher'
      and a.teacher_id = public.current_user_id()
      and coalesce(a.ends_on, 'infinity'::date) >= public.today_ist()
  )
  select p.branch_id, p.batch_id, b.name, p.subject_id, s.name,
    (select count(*)::int from public.notes n
     where n.batch_id = p.batch_id and n.subject_id = p.subject_id and n.deleted_at is null),
    (select count(*)::int from public.recordings r
     where r.batch_id = p.batch_id and r.subject_id = p.subject_id and r.deleted_at is null),
    (select count(*)::int from public.class_notes c
     where c.batch_id = p.batch_id and c.subject_id = p.subject_id and c.deleted_at is null),
    (select max(t.at) from (
       select max(n.created_at) as at from public.notes n
       where n.batch_id = p.batch_id and n.subject_id = p.subject_id and n.deleted_at is null
       union all
       select max(r.created_at) from public.recordings r
       where r.batch_id = p.batch_id and r.subject_id = p.subject_id and r.deleted_at is null
       union all
       select max(c.created_at) from public.class_notes c
       where c.batch_id = p.batch_id and c.subject_id = p.subject_id and c.deleted_at is null
     ) t),
    public.can_post_content(p.branch_id, p.batch_id, p.subject_id)
  from pairs p
  join public.batches b on b.id = p.batch_id
  join public.subjects s on s.id = p.subject_id
  order by b.name, s.name;
$$;

revoke execute on function public.content_subjects(uuid, uuid) from public, anon;
grant execute on function public.content_subjects(uuid, uuid) to authenticated;
