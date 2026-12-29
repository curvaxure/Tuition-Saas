-- Two "nothing to do" answers keep their own wording (2026-12-29). They
-- come after the caller is known to reach the item, so they say nothing
-- about whether it exists: a check violation with a hint (HTTP 400)
-- instead of "Not allowed". Missing items stay 42501 (20261229000100).
select internal.patch_function(
  'public.remove_substitute(uuid)'::regprocedure,
  'raise exception ''Not allowed'' using errcode = ''insufficient_privilege''',
  'raise exception ''The lecture has no substitute'' using errcode = ''check_violation'', hint = ''no_substitute''');
select internal.patch_function(
  'public.platform_cancel_delete(uuid)'::regprocedure,
  'raise exception ''Not allowed'' using errcode = ''insufficient_privilege''',
  'raise exception ''Nothing to undo'' using errcode = ''check_violation'', hint = ''nothing_to_undo''');
