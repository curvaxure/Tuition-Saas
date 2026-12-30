-- Chat for the demo centre: two direct chats and one batch group, in the
-- last few days, so every test login opens a chat with something in it.
do $chat$
declare
  v_head   constant uuid := '00000000-0000-4000-8000-00000000c001';
  v_priya  constant uuid := '00000000-0000-4000-8000-00000000c002';
  v_rahul  constant uuid := '00000000-0000-4000-8000-00000000c003';
  v_aarav  constant uuid := '00000000-0000-4000-8000-00000000c004';
  v_meera  constant uuid := '00000000-0000-4000-8000-0000000fa001';
  v_pune   constant uuid := '00000000-0000-4000-8000-00000000b001';
  v_batch  constant uuid := '00000000-0000-4000-8000-00000000d502';
  v_c1 uuid := gen_random_uuid();
  v_c2 uuid := gen_random_uuid();
  v_c3 uuid := gen_random_uuid();
  v_c4 uuid := gen_random_uuid();
  v_start timestamptz := date_trunc('day', now()) - interval '3 days';
begin
  if exists (select 1 from public.chat_conversations where created_by in (v_rahul, v_priya, v_head)) then
    raise notice 'Chat demo data already there.';
    return;
  end if;

  -- Rahul (Maths) and Aarav: a worksheet question.
  insert into public.chat_conversations (id, kind, branch_id, direct_key, created_by, created_at, last_message_at)
  values (v_c1, 'direct', v_pune, least(v_rahul::text, v_aarav::text) || ':' || greatest(v_rahul::text, v_aarav::text),
          v_aarav, v_start + interval '13 hours', v_start + interval '2 days 14 hours');
  insert into public.chat_messages (conversation_id, sender_id, kind, body, created_at) values
    (v_c1, v_aarav, 'text', 'Good evening sir, I could not solve question 7 in the polynomials worksheet.', v_start + interval '13 hours'),
    (v_c1, v_rahul, 'text', 'Take out the common factor first, then split the middle term. We will go over it in Wednesday''s class.', v_start + interval '13 hours 40 minutes'),
    (v_c1, v_aarav, 'text', 'Got it now, thank you sir.', v_start + interval '14 hours 5 minutes'),
    (v_c1, v_rahul, 'text', 'Well done. Try questions 8 to 10 the same way before the class.', v_start + interval '2 days 14 hours');

  -- Priya (office) and Meera (parent of Diya and Ishaan): an absence.
  insert into public.chat_conversations (id, kind, branch_id, direct_key, created_by, created_at, last_message_at)
  values (v_c2, 'direct', v_pune, least(v_priya::text, v_meera::text) || ':' || greatest(v_priya::text, v_meera::text),
          v_meera, v_start + interval '1 day 9 hours', v_start + interval '1 day 10 hours');
  insert into public.chat_messages (conversation_id, sender_id, kind, body, created_at) values
    (v_c2, v_meera, 'text', 'Hello, Diya will miss class this Friday as we are travelling to Nashik.', v_start + interval '1 day 9 hours'),
    (v_c2, v_priya, 'text', 'Thank you for letting us know. You can also ask for her leave in the app, and the class notes will be in Classroom.', v_start + interval '1 day 9 hours 35 minutes'),
    (v_c2, v_meera, 'text', 'Okay, I will do that. Thanks!', v_start + interval '1 day 10 hours');

  -- Centre head and office: a staff chat.
  insert into public.chat_conversations (id, kind, branch_id, direct_key, created_by, created_at, last_message_at)
  values (v_c4, 'direct', v_pune, least(v_head::text, v_priya::text) || ':' || greatest(v_head::text, v_priya::text),
          v_head, v_start + interval '2 days 11 hours', v_start + interval '2 days 11 hours 20 minutes');
  insert into public.chat_messages (conversation_id, sender_id, kind, body, created_at) values
    (v_c4, v_head, 'text', 'Priya, please send the fee reminders for the second installment before the weekend.', v_start + interval '2 days 11 hours'),
    (v_c4, v_priya, 'text', 'Yes sir, I will send them today and share the list of pending dues.', v_start + interval '2 days 11 hours 20 minutes');

  -- 9 State Evening: Rahul's Maths group with every student of the batch.
  insert into public.chat_conversations (id, kind, name, branch_id, created_by, created_at, last_message_at)
  values (v_c3, 'group', '9 State Evening · Maths', v_pune, v_rahul, v_start - interval '20 days',
          v_start + interval '3 days 8 hours');
  insert into public.chat_members (conversation_id, user_id, is_admin, joined_at, last_read_at)
  select v_c3, e.student_id, false, v_start - interval '20 days', v_start + interval '1 day'
  from public.enrolments e where e.batch_id = v_batch and e.status = 'active';
  insert into public.chat_members (conversation_id, user_id, is_admin, joined_at, last_read_at)
  values (v_c3, v_rahul, true, v_start - interval '20 days', now());
  insert into public.chat_messages (conversation_id, sender_id, kind, event, created_at) values
    (v_c3, v_rahul, 'system', 'created', v_start - interval '20 days');
  insert into public.chat_messages (conversation_id, sender_id, kind, body, created_at) values
    (v_c3, v_rahul, 'text', 'Welcome to the Maths group for 9 State Evening. Ask your doubts here.', v_start - interval '20 days' + interval '1 minute'),
    (v_c3, v_aarav, 'text', 'Sir, is the worksheet due on Wednesday?', v_start + interval '2 days 19 hours'),
    (v_c3, v_rahul, 'text', 'Yes. Revise exercises 3.1 to 3.3 as well; we will have a short test on polynomials next week.', v_start + interval '3 days 8 hours');

  -- Members of the direct chats; the other side has read up to the end.
  insert into public.chat_members (conversation_id, user_id, joined_at, last_read_at) values
    (v_c1, v_aarav, v_start + interval '13 hours', v_start + interval '2 days'),
    (v_c1, v_rahul, v_start + interval '13 hours', now()),
    (v_c2, v_meera, v_start + interval '1 day 9 hours', now()),
    (v_c2, v_priya, v_start + interval '1 day 9 hours', now()),
    (v_c4, v_head, v_start + interval '2 days 11 hours', now()),
    (v_c4, v_priya, v_start + interval '2 days 11 hours', v_start + interval '2 days 11 hours');

  delete from public.chat_push_outbox o
  where o.message_id in (select m.id from public.chat_messages m
                         where m.conversation_id in (v_c1, v_c2, v_c3, v_c4));
  raise notice 'Chat demo data loaded: 4 chats, % messages.',
    (select count(*) from public.chat_messages m where m.conversation_id in (v_c1, v_c2, v_c3, v_c4));
end
$chat$;
