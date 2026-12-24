-- Unit 30a: quizzes. See context/specs/30-quizzes.md.
--   * A quiz belongs to a batch and subject: title, optional
--     instructions, closing time, 1-50 questions (multiple choice with one
--     right option, or written). Built and marked by the same people as
--     assignments (can_post_content); changed by can_edit_content.
--   * Draft until published; publishing tells the batch's students.
--   * A student submits once, before the closing time. Multiple choice is
--     marked on submit; written answers are marked by staff, and the
--     attempt is graded when every written answer has marks.
--   * Questions and answers are read only through functions, so the right
--     option is never shown to a student before the quiz closes.
--   * Behind the client flag 'quizzes'. Past years are read-only.

-- ---------------------------------------------------------------------
-- 1. Flag
-- ---------------------------------------------------------------------

create or replace function public.require_quizzes()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.feature_on('quizzes') then
    raise exception 'Quizzes are switched off' using errcode = '42501', hint = 'feature_off';
  end if;
end;
$$;

revoke execute on function public.require_quizzes() from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 2. Tables
-- ---------------------------------------------------------------------

create table public.quizzes (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references public.batches (id) on delete restrict,
  subject_id uuid not null references public.subjects (id) on delete restrict,
  -- Copied from the batch.
  branch_id uuid not null references public.branches (id) on delete restrict,
  academic_year_id uuid not null references public.academic_years (id) on delete restrict,
  title text not null check (length(btrim(title)) between 1 and 120),
  instructions text check (instructions is null or length(btrim(instructions)) between 1 and 2000),
  closes_at timestamptz not null,
  status text not null default 'draft' check (status in ('draft', 'published')),
  published_at timestamptz,
  created_by uuid not null references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint quizzes_published_check check ((status = 'published') = (published_at is not null))
);

comment on table public.quizzes is
  'A quiz for a batch and subject. Written only by save_quiz(), publish_quiz() and delete_quiz().';

create table public.quiz_questions (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references public.quizzes (id) on delete cascade,
  position smallint not null check (position between 1 and 50),
  kind text not null check (kind in ('mcq', 'written')),
  prompt text not null check (length(btrim(prompt)) between 1 and 1000),
  options text[],
  -- 1-based index into options.
  correct_option smallint,
  marks integer not null check (marks between 1 and 100),
  constraint quiz_questions_position_key unique (quiz_id, position),
  constraint quiz_questions_shape_check check (
    (kind = 'mcq' and cardinality(options) between 2 and 6
     and correct_option between 1 and cardinality(options))
    or (kind = 'written' and options is null and correct_option is null)
  )
);

comment on table public.quiz_questions is
  'The questions of a quiz, in order. Read only through quiz_detail() and quiz_attempt_view().';

create table public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references public.quizzes (id) on delete restrict,
  student_id uuid not null references public.students (id) on delete restrict,
  -- Copied from the quiz.
  batch_id uuid not null references public.batches (id) on delete restrict,
  branch_id uuid not null references public.branches (id) on delete restrict,
  academic_year_id uuid not null references public.academic_years (id) on delete restrict,
  submitted_at timestamptz not null default now(),
  -- Total, set when every answer has marks.
  marks numeric(6, 1) check (marks is null or marks >= 0),
  reply text check (reply is null or length(btrim(reply)) between 1 and 1000),
  graded_by uuid references public.profiles (id) on delete set null,
  graded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint quiz_attempts_one_per_student unique (quiz_id, student_id),
  constraint quiz_attempts_graded_check check ((marks is null) = (graded_at is null))
);

comment on table public.quiz_attempts is
  'A student''s one attempt at a quiz. Written only by submit_quiz() and grade_quiz_attempt().';

create table public.quiz_answers (
  attempt_id uuid not null references public.quiz_attempts (id) on delete cascade,
  question_id uuid not null references public.quiz_questions (id) on delete restrict,
  choice smallint,
  answer_text text check (answer_text is null or length(answer_text) <= 2000),
  -- Null: a written answer waiting for marks.
  marks numeric(5, 1) check (marks is null or marks >= 0),
  primary key (attempt_id, question_id)
);

comment on table public.quiz_answers is
  'One answer per question of an attempt. Read only through quiz_attempt_view().';

create index quizzes_batch_subject_idx on public.quizzes (batch_id, subject_id, closes_at desc);
create index quizzes_subject_id_idx on public.quizzes (subject_id);
create index quizzes_branch_year_idx on public.quizzes (branch_id, academic_year_id);
create index quizzes_academic_year_id_idx on public.quizzes (academic_year_id);
create index quizzes_created_by_idx on public.quizzes (created_by);
create index quiz_attempts_student_id_idx on public.quiz_attempts (student_id);
create index quiz_attempts_batch_id_idx on public.quiz_attempts (batch_id);
create index quiz_attempts_branch_year_idx on public.quiz_attempts (branch_id, academic_year_id);
create index quiz_attempts_academic_year_id_idx on public.quiz_attempts (academic_year_id);
create index quiz_attempts_graded_by_idx on public.quiz_attempts (graded_by);
create index quiz_answers_question_id_idx on public.quiz_answers (question_id);

create trigger quizzes_set_updated_at before update on public.quizzes
  for each row execute function public.set_updated_at();
create trigger quizzes_10_scope before insert or update on public.quizzes
  for each row execute function public.set_batch_scope();
create trigger quizzes_30_past_year before insert or update or delete on public.quizzes
  for each row execute function public.guard_past_year();
create trigger quizzes_audit after insert or update or delete on public.quizzes
  for each row execute function public.audit_row();

create trigger quiz_attempts_set_updated_at before update on public.quiz_attempts
  for each row execute function public.set_updated_at();
create trigger quiz_attempts_10_scope before insert or update on public.quiz_attempts
  for each row execute function public.set_batch_scope();
create trigger quiz_attempts_30_past_year before insert or update or delete on public.quiz_attempts
  for each row execute function public.guard_past_year();
create trigger quiz_attempts_audit after insert or update or delete on public.quiz_attempts
  for each row execute function public.audit_row();

alter table public.quizzes enable row level security;
alter table public.quiz_questions enable row level security;
alter table public.quiz_attempts enable row level security;
alter table public.quiz_answers enable row level security;
revoke all on table public.quizzes, public.quiz_questions, public.quiz_attempts, public.quiz_answers
  from anon, authenticated;
-- Questions and answers: functions only (the right option stays hidden).
grant select on table public.quizzes, public.quiz_attempts to authenticated;
grant select, insert, update, delete on table public.quizzes, public.quiz_questions,
  public.quiz_attempts, public.quiz_answers to service_role;

-- Staff who can read the subject; students of the batch once published.
create or replace function public.can_see_quiz(p_quiz uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.quizzes q
    where q.id = p_quiz and q.deleted_at is null
      and (
        (public.my_role() = 'student' and q.status = 'published'
         and q.batch_id = any (public.my_batches()))
        or (public.my_role() in ('teacher', 'admin', 'super_admin')
            and public.can_see_lecture(q.branch_id, q.batch_id, q.subject_id, q.created_by))
      )
  );
$$;

revoke execute on function public.can_see_quiz(uuid) from public, anon;
grant execute on function public.can_see_quiz(uuid) to authenticated;

create policy quizzes_select on public.quizzes
  for select to authenticated
  using (public.can_see_quiz(id));

create policy quiz_attempts_select on public.quiz_attempts
  for select to authenticated
  using (public.can_see_quiz(quiz_id)
         and (public.my_role() <> 'student' or student_id = public.current_user_id()));

-- ---------------------------------------------------------------------
-- 3. Staff: build, publish, delete, mark
-- ---------------------------------------------------------------------

-- Checks and writes the questions of a quiz (replacing any). p_questions
-- is a JSON array of {kind, prompt, options, correct, marks}; correct is
-- 1-based.
create or replace function public.put_quiz_questions(p_quiz uuid, p_questions jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  q jsonb;
  i integer := 0;
  v_kind text;
  v_prompt text;
  v_options text[];
  v_correct integer;
  v_marks integer;
begin
  if jsonb_typeof(coalesce(p_questions, '[]'::jsonb)) <> 'array'
     or jsonb_array_length(coalesce(p_questions, '[]'::jsonb)) > 50 then
    raise exception 'bad questions' using errcode = '23514', hint = 'quiz_question';
  end if;
  delete from public.quiz_questions where quiz_id = p_quiz;
  for q in select value from jsonb_array_elements(coalesce(p_questions, '[]'::jsonb)) loop
    i := i + 1;
    v_kind := q ->> 'kind';
    v_prompt := btrim(coalesce(q ->> 'prompt', ''));
    v_marks := case when jsonb_typeof(q -> 'marks') = 'number' then (q ->> 'marks')::numeric end;
    v_options := null;
    v_correct := null;
    if v_kind = 'mcq' then
      if jsonb_typeof(q -> 'options') <> 'array' then
        raise exception 'bad options' using errcode = '23514', hint = 'quiz_question';
      end if;
      select array_agg(btrim(o) order by n) into v_options
      from jsonb_array_elements_text(q -> 'options') with ordinality as t(o, n);
      v_correct := case when jsonb_typeof(q -> 'correct') = 'number' then (q ->> 'correct')::numeric end;
      if coalesce(cardinality(v_options), 0) not between 2 and 6
         or exists (select 1 from unnest(v_options) o where length(o) not between 1 and 200)
         or v_correct is null or v_correct not between 1 and cardinality(v_options) then
        raise exception 'bad options' using errcode = '23514', hint = 'quiz_question';
      end if;
    elsif v_kind is distinct from 'written' then
      raise exception 'bad kind' using errcode = '23514', hint = 'quiz_question';
    end if;
    if length(v_prompt) not between 1 and 1000 or v_marks is null or v_marks not between 1 and 100
       or (q ->> 'marks')::numeric <> v_marks then
      raise exception 'bad question' using errcode = '23514', hint = 'quiz_question';
    end if;
    insert into public.quiz_questions (quiz_id, position, kind, prompt, options, correct_option, marks)
    values (p_quiz, i, v_kind, v_prompt, v_options, v_correct, v_marks);
  end loop;
end;
$$;

revoke execute on function public.put_quiz_questions(uuid, jsonb) from public, anon, authenticated;

-- Adds a quiz (p_id null, as a draft) or changes one. p_questions null
-- keeps the questions; once a student has submitted, only the title,
-- instructions and closing time may change.
create or replace function public.save_quiz(
  p_id uuid,
  p_batch uuid,
  p_subject uuid,
  p_title text,
  p_instructions text,
  p_closes_at timestamptz,
  p_questions jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.quizzes;
  v_title text := btrim(coalesce(p_title, ''));
  v_text text := nullif(btrim(coalesce(p_instructions, '')), '');
  v_id uuid;
begin
  perform public.require_quizzes();
  if public.current_user_id() is null then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if length(v_title) not between 1 and 120 or length(coalesce(v_text, '')) > 2000 then
    raise exception 'bad title or instructions' using errcode = '23514', hint = 'text';
  end if;
  if p_closes_at is null or p_closes_at > now() + interval '1 year' then
    raise exception 'bad closing time' using errcode = '23514', hint = 'due';
  end if;

  if p_id is null then
    if p_closes_at <= now() then
      raise exception 'closing time passed' using errcode = '23514', hint = 'due';
    end if;
    perform public.content_target(p_batch, p_subject);
    insert into public.quizzes (batch_id, subject_id, title, instructions, closes_at, created_by)
    values (p_batch, p_subject, v_title, v_text, p_closes_at, public.current_user_id())
    returning id into v_id;
    perform public.put_quiz_questions(v_id, p_questions);
    return v_id;
  end if;

  select * into v_row from public.quizzes q where q.id = p_id and q.deleted_at is null for update;
  if not found
     or not public.can_edit_content(v_row.branch_id, v_row.batch_id, v_row.subject_id, v_row.created_by) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_questions is not null and exists (select 1 from public.quiz_attempts a where a.quiz_id = p_id) then
    raise exception 'questions are locked' using errcode = '23514', hint = 'quiz_locked';
  end if;
  update public.quizzes
  set title = v_title, instructions = v_text, closes_at = p_closes_at
  where id = p_id;
  if p_questions is not null then
    perform public.put_quiz_questions(p_id, p_questions);
  end if;
  return p_id;
end;
$$;

-- Publishes a draft: it needs a question and a closing time ahead. Tells
-- the batch's students.
create or replace function public.publish_quiz(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.quizzes;
  v_subject text;
begin
  perform public.require_quizzes();
  select * into v_row from public.quizzes q where q.id = p_id and q.deleted_at is null for update;
  if not found
     or not public.can_edit_content(v_row.branch_id, v_row.batch_id, v_row.subject_id, v_row.created_by) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if v_row.status = 'published' then
    raise exception 'already published' using errcode = '23514', hint = 'quiz_published';
  end if;
  if not exists (select 1 from public.quiz_questions x where x.quiz_id = p_id) then
    raise exception 'no questions' using errcode = '23514', hint = 'quiz_empty';
  end if;
  if v_row.closes_at <= now() then
    raise exception 'closing time passed' using errcode = '23514', hint = 'due';
  end if;
  update public.quizzes set status = 'published', published_at = now() where id = p_id;

  select s.name into v_subject from public.subjects s where s.id = v_row.subject_id;
  perform public.notify(e.student_id, 'quiz_new',
    left('New quiz: ' || v_row.title, 120),
    v_subject || ' · closes ' || public.ist_moment(v_row.closes_at),
    jsonb_build_object('screen', '/student/classroom/quiz/' || p_id),
    v_row.branch_id, false)
  from public.enrolments e
  where e.batch_id = v_row.batch_id and e.status = 'active';
end;
$$;

-- Soft-deletes a quiz; its attempts stay for the record, hidden with it.
create or replace function public.delete_quiz(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.quizzes;
begin
  perform public.require_quizzes();
  select * into v_row from public.quizzes q where q.id = p_id and q.deleted_at is null for update;
  if not found
     or not public.can_edit_content(v_row.branch_id, v_row.batch_id, v_row.subject_id, v_row.created_by) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  update public.quizzes set deleted_at = now() where id = p_id;
end;
$$;

-- Marks the written answers of an attempt (all of them at once) and an
-- optional reply. p_marks is a JSON array of {question_id, marks}. The
-- attempt is then graded and the student told.
create or replace function public.grade_quiz_attempt(p_attempt uuid, p_marks jsonb, p_reply text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_att public.quiz_attempts;
  v_quiz public.quizzes;
  v_reply text := nullif(btrim(coalesce(p_reply, '')), '');
  v_total numeric;
  v_max integer;
  r record;
  v_given numeric;
begin
  perform public.require_quizzes();
  select * into v_att from public.quiz_attempts a where a.id = p_attempt for update;
  if found then
    select * into v_quiz from public.quizzes q where q.id = v_att.quiz_id and q.deleted_at is null;
  end if;
  if v_quiz.id is null
     or not public.can_post_content(v_quiz.branch_id, v_quiz.batch_id, v_quiz.subject_id) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if length(coalesce(v_reply, '')) > 1000 then
    raise exception 'reply too long' using errcode = '23514', hint = 'text';
  end if;
  if jsonb_typeof(coalesce(p_marks, '[]'::jsonb)) <> 'array' then
    raise exception 'bad marks' using errcode = '23514', hint = 'marks';
  end if;

  -- Every written answer with text needs marks within its question's.
  for r in
    select x.id, x.marks as max_marks, an.answer_text
    from public.quiz_questions x
    join public.quiz_answers an on an.question_id = x.id and an.attempt_id = p_attempt
    where x.quiz_id = v_quiz.id and x.kind = 'written'
  loop
    if r.answer_text is null or btrim(r.answer_text) = '' then
      continue;
    end if;
    v_given := null;
    select (m.value ->> 'marks')::numeric into v_given
    from jsonb_array_elements(coalesce(p_marks, '[]'::jsonb)) m
    where m.value ->> 'question_id' = r.id::text and jsonb_typeof(m.value -> 'marks') = 'number'
    limit 1;
    if v_given is null or v_given < 0 or v_given > r.max_marks or v_given * 2 <> trunc(v_given * 2) then
      raise exception 'bad marks' using errcode = '23514', hint = 'marks';
    end if;
    update public.quiz_answers set marks = v_given
    where attempt_id = p_attempt and question_id = r.id;
  end loop;

  select sum(an.marks), (select sum(x.marks) from public.quiz_questions x where x.quiz_id = v_quiz.id)
  into v_total, v_max
  from public.quiz_answers an where an.attempt_id = p_attempt;
  update public.quiz_attempts
  set marks = coalesce(v_total, 0), reply = v_reply, graded_by = public.current_user_id(),
      graded_at = now()
  where id = p_attempt;

  perform public.notify(v_att.student_id, 'quiz_graded',
    left('Marks for ' || v_quiz.title, 120),
    case when coalesce(v_total, 0) = trunc(coalesce(v_total, 0)) then trunc(coalesce(v_total, 0))::text
         else to_char(v_total, 'FM9990.0') end
      || ' / ' || v_max
      || coalesce(' · ' || left(v_reply, 200), ''),
    jsonb_build_object('screen', '/student/classroom/quiz/' || v_quiz.id),
    v_quiz.branch_id, false);
end;
$$;

-- ---------------------------------------------------------------------
-- 4. Students: submit
-- ---------------------------------------------------------------------

-- Submits the caller's one attempt before the closing time. p_answers is
-- a JSON array of {question_id, choice} (multiple choice, 1-based) or
-- {question_id, text} (written). Missing answers get 0. Multiple choice
-- is marked now; with no written answer to mark, the attempt is graded.
create or replace function public.submit_quiz(p_quiz uuid, p_answers jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.current_user_id();
  v_quiz public.quizzes;
  v_att uuid;
  r record;
  v_answer jsonb;
  v_choice integer;
  v_text text;
  v_waiting boolean := false;
begin
  perform public.require_quizzes();
  select * into v_quiz from public.quizzes q
  where q.id = p_quiz and q.deleted_at is null and q.status = 'published';
  if not found or public.my_role() is distinct from 'student'
     or not (v_quiz.batch_id = any (public.my_batches())) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if now() > v_quiz.closes_at then
    raise exception 'quiz closed' using errcode = '23514', hint = 'quiz_closed';
  end if;
  if exists (select 1 from public.quiz_attempts a where a.quiz_id = p_quiz and a.student_id = me) then
    raise exception 'already submitted' using errcode = '23514', hint = 'quiz_attempted';
  end if;
  if jsonb_typeof(coalesce(p_answers, '[]'::jsonb)) <> 'array' then
    raise exception 'bad answers' using errcode = '23514', hint = 'quiz_question';
  end if;

  insert into public.quiz_attempts (quiz_id, student_id, batch_id)
  values (p_quiz, me, v_quiz.batch_id)
  returning id into v_att;

  for r in select * from public.quiz_questions x where x.quiz_id = p_quiz order by x.position loop
    v_answer := null;
    select a.value into v_answer
    from jsonb_array_elements(coalesce(p_answers, '[]'::jsonb)) a
    where a.value ->> 'question_id' = r.id::text
    limit 1;
    if r.kind = 'mcq' then
      v_choice := case when jsonb_typeof(v_answer -> 'choice') = 'number'
                       then (v_answer ->> 'choice')::numeric end;
      if v_choice is not null and v_choice not between 1 and cardinality(r.options) then
        raise exception 'bad choice' using errcode = '23514', hint = 'quiz_question';
      end if;
      insert into public.quiz_answers (attempt_id, question_id, choice, marks)
      values (v_att, r.id, v_choice, case when v_choice = r.correct_option then r.marks else 0 end);
    else
      v_text := nullif(btrim(coalesce(v_answer ->> 'text', '')), '');
      if length(coalesce(v_text, '')) > 2000 then
        raise exception 'answer too long' using errcode = '23514', hint = 'text';
      end if;
      insert into public.quiz_answers (attempt_id, question_id, answer_text, marks)
      values (v_att, r.id, v_text, case when v_text is null then 0 end);
      v_waiting := v_waiting or v_text is not null;
    end if;
  end loop;

  if not v_waiting then
    update public.quiz_attempts
    set marks = (select coalesce(sum(an.marks), 0) from public.quiz_answers an where an.attempt_id = v_att),
        graded_at = now()
    where id = v_att;
  end if;
  return v_att;
end;
$$;

-- ---------------------------------------------------------------------
-- 5. Read
-- ---------------------------------------------------------------------

-- The quizzes of a batch and subject, latest closing first. Staff see
-- drafts and counts; a student sees published quizzes and their status.
create or replace function public.quiz_list(p_batch uuid, p_subject uuid)
returns table (
  id uuid,
  title text,
  instructions text,
  closes_at timestamptz,
  status text,
  published_at timestamptz,
  questions integer,
  total_marks integer,
  author_name text,
  created_at timestamptz,
  can_edit boolean,
  students integer,
  attempted integer,
  to_mark integer,
  my_submitted_at timestamptz,
  my_marks numeric
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  perform public.require_quizzes();
  return query
  select q.id, q.title, q.instructions, q.closes_at, q.status, q.published_at,
         (select count(*)::int from public.quiz_questions x where x.quiz_id = q.id),
         (select coalesce(sum(x.marks), 0)::int from public.quiz_questions x where x.quiz_id = q.id),
         p.full_name, q.created_at,
         public.can_edit_content(q.branch_id, q.batch_id, q.subject_id, q.created_by),
         case when public.my_role() <> 'student' then
           (select count(*)::int from public.enrolments e
            where e.batch_id = q.batch_id and e.status = 'active') end,
         case when public.my_role() <> 'student' then
           (select count(*)::int from public.quiz_attempts a where a.quiz_id = q.id) end,
         case when public.my_role() <> 'student' then
           (select count(*)::int from public.quiz_attempts a
            where a.quiz_id = q.id and a.graded_at is null) end,
         (select a.submitted_at from public.quiz_attempts a
          where a.quiz_id = q.id and a.student_id = public.current_user_id()),
         (select a.marks from public.quiz_attempts a
          where a.quiz_id = q.id and a.student_id = public.current_user_id())
  from public.quizzes q
  join public.profiles p on p.id = q.created_by
  where q.batch_id = p_batch and q.subject_id = p_subject and q.deleted_at is null
    and public.can_see_quiz(q.id)
  order by q.closes_at desc, q.created_at desc;
end;
$$;

-- One quiz with its questions, for its own page. The right option is
-- given to staff, and to students only after the closing time.
create or replace function public.quiz_detail(p_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_out jsonb;
  v_staff boolean := public.my_role() in ('teacher', 'admin', 'super_admin');
begin
  perform public.require_quizzes();
  select jsonb_build_object(
    'id', q.id, 'batch_id', q.batch_id, 'batch_name', b.name, 'subject_id', q.subject_id,
    'subject_name', s.name, 'branch_id', q.branch_id, 'title', q.title,
    'instructions', q.instructions, 'closes_at', q.closes_at, 'status', q.status,
    'published_at', q.published_at, 'author_name', p.full_name, 'created_at', q.created_at,
    'closed', now() > q.closes_at,
    'can_edit', public.can_edit_content(q.branch_id, q.batch_id, q.subject_id, q.created_by),
    'can_grade', v_staff and public.can_post_content(q.branch_id, q.batch_id, q.subject_id),
    'attempted', (select count(*)::int from public.quiz_attempts a where a.quiz_id = q.id
                  and (v_staff or a.student_id = public.current_user_id())),
    'questions', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', x.id, 'position', x.position, 'kind', x.kind, 'prompt', x.prompt,
        'options', x.options, 'marks', x.marks,
        'correct', case when v_staff or now() > q.closes_at then x.correct_option end)
        order by x.position)
      from public.quiz_questions x where x.quiz_id = q.id), '[]'::jsonb)
  ) into v_out
  from public.quizzes q
  join public.batches b on b.id = q.batch_id
  join public.subjects s on s.id = q.subject_id
  join public.profiles p on p.id = q.created_by
  where q.id = p_id and public.can_see_quiz(q.id);
  return v_out;
end;
$$;

-- Staff: every student of the batch with their attempt (or none), those
-- waiting for marks first.
create or replace function public.quiz_attempt_list(p_quiz uuid)
returns table (
  student_id uuid,
  full_name text,
  admission_no text,
  attempt_id uuid,
  submitted_at timestamptz,
  marks numeric,
  marks_so_far numeric,
  waiting integer,
  graded_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  perform public.require_quizzes();
  return query
  with qz as (
    select q.* from public.quizzes q
    where q.id = p_quiz and q.deleted_at is null
      and public.my_role() in ('teacher', 'admin', 'super_admin')
      and public.can_see_quiz(q.id)
  ),
  people as (
    select e.student_id from public.enrolments e, qz
    where e.batch_id = qz.batch_id and e.status = 'active'
    union
    select a.student_id from public.quiz_attempts a, qz where a.quiz_id = qz.id
  )
  select pe.student_id, pr.full_name, st.admission_no, a.id, a.submitted_at, a.marks,
         (select sum(an.marks) from public.quiz_answers an where an.attempt_id = a.id),
         (select count(*)::int from public.quiz_answers an where an.attempt_id = a.id and an.marks is null),
         a.graded_at
  from people pe
  cross join qz
  join public.profiles pr on pr.id = pe.student_id
  join public.students st on st.id = pe.student_id
  left join public.quiz_attempts a on a.quiz_id = qz.id and a.student_id = pe.student_id
  order by (a.id is not null and a.graded_at is null) desc, (a.id is null), pr.full_name;
end;
$$;

-- An attempt with every question and answer: staff give the attempt id;
-- a student gives null for their own. The right option is shown to staff,
-- and to the student after the closing time. Null when there is none.
create or replace function public.quiz_attempt_view(p_quiz uuid, p_attempt uuid default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_staff boolean := public.my_role() in ('teacher', 'admin', 'super_admin');
  v_att public.quiz_attempts;
  v_quiz public.quizzes;
begin
  perform public.require_quizzes();
  if not public.can_see_quiz(p_quiz) then
    return null;
  end if;
  select * into v_quiz from public.quizzes q where q.id = p_quiz;
  if v_staff then
    select * into v_att from public.quiz_attempts a where a.id = p_attempt and a.quiz_id = p_quiz;
  else
    select * into v_att from public.quiz_attempts a
    where a.quiz_id = p_quiz and a.student_id = public.current_user_id();
  end if;
  if v_att.id is null then
    return null;
  end if;
  return jsonb_build_object(
    'attempt_id', v_att.id,
    'student_id', v_att.student_id,
    'full_name', (select pr.full_name from public.profiles pr where pr.id = v_att.student_id),
    'submitted_at', v_att.submitted_at,
    'marks', v_att.marks,
    'reply', v_att.reply,
    'graded_at', v_att.graded_at,
    'answers', coalesce((
      select jsonb_agg(jsonb_build_object(
        'question_id', x.id, 'position', x.position, 'kind', x.kind, 'prompt', x.prompt,
        'options', x.options, 'max_marks', x.marks,
        'correct', case when v_staff or now() > v_quiz.closes_at then x.correct_option end,
        'choice', an.choice, 'text', an.answer_text, 'marks', an.marks)
        order by x.position)
      from public.quiz_questions x
      left join public.quiz_answers an on an.question_id = x.id and an.attempt_id = v_att.id
      where x.quiz_id = p_quiz), '[]'::jsonb)
  );
end;
$$;

revoke execute on function public.save_quiz(uuid, uuid, uuid, text, text, timestamptz, jsonb) from public, anon;
revoke execute on function public.publish_quiz(uuid) from public, anon;
revoke execute on function public.delete_quiz(uuid) from public, anon;
revoke execute on function public.grade_quiz_attempt(uuid, jsonb, text) from public, anon;
revoke execute on function public.submit_quiz(uuid, jsonb) from public, anon;
revoke execute on function public.quiz_list(uuid, uuid) from public, anon;
revoke execute on function public.quiz_detail(uuid) from public, anon;
revoke execute on function public.quiz_attempt_list(uuid) from public, anon;
revoke execute on function public.quiz_attempt_view(uuid, uuid) from public, anon;
grant execute on function public.save_quiz(uuid, uuid, uuid, text, text, timestamptz, jsonb) to authenticated;
grant execute on function public.publish_quiz(uuid) to authenticated;
grant execute on function public.delete_quiz(uuid) to authenticated;
grant execute on function public.grade_quiz_attempt(uuid, jsonb, text) to authenticated;
grant execute on function public.submit_quiz(uuid, jsonb) to authenticated;
grant execute on function public.quiz_list(uuid, uuid) to authenticated;
grant execute on function public.quiz_detail(uuid) to authenticated;
grant execute on function public.quiz_attempt_list(uuid) to authenticated;
grant execute on function public.quiz_attempt_view(uuid, uuid) to authenticated;
