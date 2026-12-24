-- Quiz feedback (owner decision 2026-12-14): a student sees their total
-- at once, and the per-question marks (with the answer key) only after
-- the quiz closes. Staff see everything.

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
        'choice', an.choice, 'text', an.answer_text,
        'marks', case when v_staff or now() > v_quiz.closes_at then an.marks end)
        order by x.position)
      from public.quiz_questions x
      left join public.quiz_answers an on an.question_id = x.id and an.attempt_id = v_att.id
      where x.quiz_id = p_quiz), '[]'::jsonb)
  );
end;
$$;
