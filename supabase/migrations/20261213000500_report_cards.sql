-- Unit 32a: report cards. See context/specs/32-report-cards.md.
--   * One report card PDF per student per exam, made by the
--     make-report-card Edge Function once the exam's results are
--     published: branch branding, the student, marks per subject with
--     totals, and attendance in the batch up to the end of the exam.
--   * Academics Admins (and the SuperAdmin) make them; making again
--     replaces the file. Students read and download their own; teachers
--     do not see report cards.
--   * The PDF is a file of area 'report_card' on R2; Postgres keeps the
--     key. Written only by the functions below. Past years are read-only.

-- ---------------------------------------------------------------------
-- 1. Table
-- ---------------------------------------------------------------------

create table public.report_cards (
  exam_id uuid not null references public.exams (id) on delete restrict,
  student_id uuid not null references public.students (id) on delete restrict,
  -- Copied from the exam (for scope and the past-year guard).
  branch_id uuid not null references public.branches (id) on delete restrict,
  academic_year_id uuid not null references public.academic_years (id) on delete restrict,
  file_id uuid not null references public.files (id) on delete restrict,
  made_by uuid references public.profiles (id) on delete set null,
  made_at timestamptz not null default now(),
  primary key (exam_id, student_id)
);

comment on table public.report_cards is
  'The report card PDF of one student for one exam. Written only by attach_report_card().';

create index report_cards_student_id_idx on public.report_cards (student_id);
create index report_cards_branch_year_idx on public.report_cards (branch_id, academic_year_id);
create index report_cards_academic_year_id_idx on public.report_cards (academic_year_id);
create index report_cards_file_id_idx on public.report_cards (file_id);
create index report_cards_made_by_idx on public.report_cards (made_by);

create trigger report_cards_30_past_year before insert or update or delete on public.report_cards
  for each row execute function public.guard_past_year();
create trigger report_cards_audit after insert or update or delete on public.report_cards
  for each row execute function public.audit_row();

alter table public.report_cards enable row level security;
revoke all on table public.report_cards from anon, authenticated;
grant select on table public.report_cards to authenticated;
grant select, insert, update, delete on table public.report_cards to service_role;

-- Academics Admins of the branch (and the SuperAdmin), or the student
-- once the results are published.
create policy report_cards_select on public.report_cards
  for select to authenticated
  using (
    public.can_act('academics', branch_id)
    or (student_id = public.current_user_id() and public.my_role() = 'student'
        and exists (select 1 from public.exams e
                    where e.id = exam_id and e.deleted_at is null
                      and e.results_published_at is not null))
  );

-- ---------------------------------------------------------------------
-- 2. Files of area 'report_card'
-- ---------------------------------------------------------------------

alter table public.files drop constraint files_area_check;
alter table public.files add constraint files_area_check
  check (area in ('logo', 'org_logo', 'receipt', 'content', 'submission', 'announcement',
                  'report_card'));

-- The whole policy (latest: 20261211001500_announcements) plus report
-- cards: the report_cards policy decides who sees the file.
drop policy files_select on public.files;
create policy files_select on public.files
  for select to authenticated
  using (
    deleted_at is null
    and (
      (status = 'ready' and public.can_view_file(area, branch_id))
      or (status = 'ready' and area = 'receipt' and public.my_role() = 'student' and exists (
        select 1 from public.receipts r
        where r.file_id = files.id and r.student_id = public.current_user_id()
      ))
      or (status = 'ready' and area = 'content'
          and (created_by = public.current_user_id() or public.can_view_content_file(id)))
      or (status = 'ready' and area = 'submission'
          and (created_by = public.current_user_id() or public.can_view_submission_file(id)))
      or (status = 'ready' and area = 'announcement'
          and (created_by = public.current_user_id() or public.can_view_announcement_file(id)))
      or (status = 'ready' and area = 'report_card'
          and exists (select 1 from public.report_cards rc where rc.file_id = files.id))
      or (status = 'pending' and created_by = public.current_user_id())
    )
  );

-- ---------------------------------------------------------------------
-- 3. Making report cards
-- ---------------------------------------------------------------------

-- The students of an exam: active in its batch, or with marks in it.
create or replace function public.exam_students(p_exam uuid)
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select en.student_id from public.enrolments en
  join public.exams e on e.batch_id = en.batch_id
  where e.id = p_exam and en.status = 'active'
  union
  select m.student_id from public.exam_marks m
  join public.exam_subjects es on es.id = m.exam_subject_id
  where es.exam_id = p_exam;
$$;

revoke execute on function public.exam_students(uuid) from public, anon, authenticated;

-- Called by make-report-card as the caller: checks they may make report
-- cards for the exam (Academics, results published, not a past year) and
-- returns the students to make them for: all of the exam's students, or
-- those of p_students (each must be one of them).
create or replace function public.report_card_targets(p_exam uuid, p_students uuid[] default null)
returns setof uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_exam public.exams;
begin
  select * into v_exam from public.exams e where e.id = p_exam and e.deleted_at is null;
  if not found or not public.can_act('academics', v_exam.branch_id) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if v_exam.results_published_at is null then
    raise exception 'results not published' using errcode = '23514', hint = 'exam_not_published';
  end if;
  if public.my_role() <> 'super_admin' and exists (
    select 1 from public.academic_years y
    where y.id = v_exam.academic_year_id and y.ends_on < current_date
  ) then
    raise exception 'Past academic years are read-only'
      using errcode = '23514', hint = 'past_year';
  end if;
  if p_students is not null and (
    cardinality(p_students) = 0 or cardinality(p_students) > 200
    or exists (select 1 from unnest(p_students) s(id)
               where s.id not in (select public.exam_students(p_exam)))
  ) then
    raise exception 'student not in the exam' using errcode = '23514', hint = 'not_in_batch';
  end if;
  return query
    select x.id from public.exam_students(p_exam) x(id)
    where p_students is null or x.id = any (p_students);
end;
$$;

-- Everything the PDF shows. Service role only.
create or replace function public.report_card_for_pdf(p_exam uuid, p_student uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'exam_id', e.id,
    'exam_name', e.name,
    'starts_on', e.starts_on,
    'ends_on', e.ends_on,
    'branch_id', e.branch_id,
    'academic_year_id', e.academic_year_id,
    'year_label', y.label,
    'branch_name', b.name,
    'branch_address', b.address,
    'branch_phone', b.phone,
    'logo_key', (select f.object_key from public.branding br
                 join public.files f on f.id = br.logo_file_id and f.deleted_at is null
                 where br.branch_id = e.branch_id),
    'logo_mime', (select f.mime_type from public.branding br
                  join public.files f on f.id = br.logo_file_id and f.deleted_at is null
                  where br.branch_id = e.branch_id),
    'student_id', s.id,
    'student_name', pr.full_name,
    'admission_no', s.admission_no,
    'parent_name', s.parent_name,
    'batch_name', bt.name,
    'subjects', coalesce((
      select jsonb_agg(jsonb_build_object(
        'subject_name', sj.name, 'max_marks', es.max_marks, 'pass_marks', es.pass_marks,
        'marks', m.marks, 'absent', coalesce(m.absent, false),
        'entered', m.student_id is not null,
        'class_average', (select round(avg(x.marks), 1) from public.exam_marks x
                          where x.exam_subject_id = es.id and not x.absent))
        order by es.position)
      from public.exam_subjects es
      join public.subjects sj on sj.id = es.subject_id
      left join public.exam_marks m on m.exam_subject_id = es.id and m.student_id = s.id
      where es.exam_id = e.id), '[]'::jsonb),
    -- Attendance in the batch this year, up to the last day of the exam.
    'attendance', (
      select jsonb_build_object(
        'marked', count(*)::int,
        'present', (count(*) filter (where a.status in ('present', 'late')))::int)
      from public.attendance a
      join public.lectures l on l.id = a.lecture_id
      where a.student_id = s.id and a.batch_id = e.batch_id
        and a.academic_year_id = e.academic_year_id
        and l.starts_at < (e.ends_on + 1)::timestamp at time zone 'Asia/Kolkata'
    )
  )
  from public.exams e
  join public.branches b on b.id = e.branch_id
  join public.academic_years y on y.id = e.academic_year_id
  join public.batches bt on bt.id = e.batch_id
  join public.students s on s.id = p_student
  join public.profiles pr on pr.id = s.id
  where e.id = p_exam;
$$;

-- Links a stored PDF: a new file row, the report card made or replaced
-- (the old file is soft-deleted). The student is told the first time.
-- Service role only; make-report-card checked the caller first.
create or replace function public.attach_report_card(
  p_exam uuid,
  p_student uuid,
  p_key text,
  p_size integer,
  p_by uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_exam public.exams;
  v_old uuid;
  v_file uuid;
  v_no text;
begin
  select * into v_exam from public.exams e where e.id = p_exam and e.deleted_at is null;
  if not found then
    raise exception 'Exam not found' using errcode = 'no_data_found';
  end if;
  select s.admission_no into v_no from public.students s where s.id = p_student;
  insert into public.files (branch_id, academic_year_id, area, object_key, mime_type, size_bytes,
                            original_name, status, created_by)
  values (v_exam.branch_id, v_exam.academic_year_id, 'report_card', p_key, 'application/pdf',
          p_size, left('Report card ' || v_exam.name || ' ' || coalesce(v_no, ''), 150) || '.pdf',
          'ready', p_by)
  returning id into v_file;

  select rc.file_id into v_old from public.report_cards rc
  where rc.exam_id = p_exam and rc.student_id = p_student for update;
  insert into public.report_cards (exam_id, student_id, branch_id, academic_year_id, file_id,
                                   made_by, made_at)
  values (p_exam, p_student, v_exam.branch_id, v_exam.academic_year_id, v_file, p_by, now())
  on conflict (exam_id, student_id) do update
    set file_id = excluded.file_id, made_by = excluded.made_by, made_at = excluded.made_at;
  if v_old is not null then
    update public.files set deleted_at = now() where id = v_old;
  else
    perform public.notify(p_student, 'report_card',
      left('Report card: ' || v_exam.name, 120),
      'Your report card for ' || v_exam.name || ' is ready to download.',
      jsonb_build_object('screen', '/student/me/exams'),
      v_exam.branch_id, false);
  end if;
  return v_file;
end;
$$;

revoke execute on function public.report_card_for_pdf(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.attach_report_card(uuid, uuid, text, integer, uuid)
  from public, anon, authenticated;
grant execute on function public.exam_students(uuid) to service_role;
grant execute on function public.report_card_for_pdf(uuid, uuid) to service_role;
grant execute on function public.attach_report_card(uuid, uuid, text, integer, uuid) to service_role;
revoke execute on function public.report_card_targets(uuid, uuid[]) from public, anon;
grant execute on function public.report_card_targets(uuid, uuid[]) to authenticated;

-- ---------------------------------------------------------------------
-- 4. Reads
-- ---------------------------------------------------------------------

-- Staff (Academics): every student of an exam with their report card,
-- by name.
create or replace function public.report_card_list(p_exam uuid)
returns table (
  student_id uuid,
  full_name text,
  admission_no text,
  file_id uuid,
  made_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  if not exists (select 1 from public.exams e
                 where e.id = p_exam and e.deleted_at is null
                   and public.can_act('academics', e.branch_id)) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return query
    select x.id, pr.full_name, s.admission_no, rc.file_id, rc.made_at
    from public.exam_students(p_exam) x(id)
    join public.students s on s.id = x.id
    join public.profiles pr on pr.id = x.id
    left join public.report_cards rc on rc.exam_id = p_exam and rc.student_id = x.id
    order by pr.full_name, s.admission_no;
end;
$$;

revoke execute on function public.report_card_list(uuid) from public, anon;
grant execute on function public.report_card_list(uuid) to authenticated;

-- Unit 31's results, plus the report card's file (when made and
-- visible to the caller).
create or replace function public.student_exam_results(p_student uuid default null, p_year uuid default null)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with me as (
    select coalesce(case when public.my_role() = 'student' then public.current_user_id() end,
                    p_student) as sid
  ),
  ex as (
    select e.* from public.exams e, me
    where e.deleted_at is null
      and e.academic_year_id = coalesce(
        p_year, (select y.id from public.academic_years y where y.is_current))
      and public.can_see_exam(e.id)
      and (e.results_published_at is not null or public.my_role() <> 'student')
      and (exists (select 1 from public.enrolments en
                   where en.batch_id = e.batch_id and en.student_id = me.sid)
           or exists (select 1 from public.exam_marks m
                      join public.exam_subjects es on es.id = m.exam_subject_id
                      where es.exam_id = e.id and m.student_id = me.sid))
  )
  select coalesce(jsonb_agg(x.j order by x.starts_on, x.name), '[]'::jsonb)
  from (
    select ex.starts_on, ex.name, jsonb_build_object(
      'exam_id', ex.id, 'name', ex.name, 'starts_on', ex.starts_on, 'ends_on', ex.ends_on,
      'published', ex.results_published_at is not null,
      'report_card_file_id', (
        select rc.file_id from public.report_cards rc
        where rc.exam_id = ex.id and rc.student_id = me.sid
          and (public.can_act('academics', rc.branch_id)
               or (rc.student_id = public.current_user_id() and ex.results_published_at is not null))),
      'subjects', coalesce((
        select jsonb_agg(jsonb_build_object(
          'subject_name', s.name, 'max_marks', es.max_marks, 'pass_marks', es.pass_marks,
          'marks', m.marks, 'absent', coalesce(m.absent, false), 'entered', m.student_id is not null)
          order by es.position)
        from public.exam_subjects es
        join public.subjects s on s.id = es.subject_id
        left join public.exam_marks m on m.exam_subject_id = es.id and m.student_id = me.sid
        where es.exam_id = ex.id), '[]'::jsonb)
    ) as j
    from ex, me
  ) x;
$$;
