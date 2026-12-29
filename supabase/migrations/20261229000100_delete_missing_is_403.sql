-- Deletes answer 403 for a missing item (2026-12-29).
--
-- The codebase rule: a delete of an item that is missing or out of reach
-- raises 42501 (HTTP 403), so the answer never says whether it exists.
-- These delete, remove, withdraw, undo and restore paths raised
-- no_data_found (P0002) instead, which PostgREST answers with HTTP 500.
-- Each body is read live and every such raise is replaced; a function
-- with none left fails the migration.
do $$
declare
  f regprocedure;
  v_def text;
  v_new text;
begin
  foreach f in array array[
    'public.cancel_payout(uuid, text)',
    'public.delete_person(uuid)',
    'public.platform_cancel_delete(uuid)',
    'public.platform_delete_coupon(uuid)',
    'public.platform_delete_plan(text)',
    'public.remove_substitute(uuid)',
    'public.remove_teacher_branch(uuid, uuid)',
    'public.restore_item(text, uuid)',
    'public.restore_person(uuid)',
    'public.unlink_parent(uuid, uuid)',
    'public.withdraw_child_leave(uuid)',
    'public.withdraw_leave(uuid)',
    'public.withdraw_lecture_change(uuid)',
    'public.withdraw_teacher_leave(uuid)',
    'public.lecture_for_substitute(uuid)',
    'public.lecture_for_change(uuid)'
  ]::regprocedure[] loop
    v_def := pg_get_functiondef(f);
    v_new := regexp_replace(v_def,
      'raise exception ''[^'']*'' using errcode = ''no_data_found''',
      'raise exception ''Not allowed'' using errcode = ''insufficient_privilege''', 'g');
    if v_new = v_def then
      raise exception 'delete_missing_is_403: no no_data_found raise in %', f;
    end if;
    execute v_new;
  end loop;
end;
$$;
