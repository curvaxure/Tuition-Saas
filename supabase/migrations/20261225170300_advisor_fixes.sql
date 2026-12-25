-- Supabase security advisor on the hosted project (2026-12-25):
-- a fixed search_path on internal.default_features, and the parent leave
-- trigger function is not callable through the API (triggers still fire).
alter function internal.default_features() set search_path = '';
revoke execute on function public.notify_parents_of_leave() from public, anon, authenticated;
