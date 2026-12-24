-- Usernames are typed by an Admin or SuperAdmin (owner, 2026-12-09)
-- instead of being generated, so centres can use their own codes or
-- roll numbers. One rule for every role:
--   3 to 30 characters: letters, digits, dot, underscore, hyphen;
--   starts with a letter or digit; kept as typed (PUNE-101, riya.s).
-- Still unique ignoring case (index profiles_username_lower_key), and
-- sign-in ignores case. A rename also changes the internal login
-- address, so it goes through an Edge Function (Unit 10), never the app.

alter table public.profiles drop constraint profiles_username_check;
alter table public.profiles add constraint profiles_username_check
  check (username ~ '^[A-Za-z0-9][A-Za-z0-9._-]{2,29}$');
