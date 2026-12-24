-- Username formats (owner, 2026-12-09):
--   students  admission number in capitals: branch code + admission year +
--             serial, e.g. PUNE26001
--   staff     lower case, e.g. priya.kulkarni26
-- Sign-in is case-insensitive (the login address is always lower case),
-- so usernames must also be unique ignoring case.

alter table public.profiles drop constraint profiles_username_check;
alter table public.profiles drop constraint profiles_username_key;

update public.profiles set username = upper(username) where role = 'student';

alter table public.profiles add constraint profiles_username_check check (
  case
    when role = 'student' then username ~ '^[A-Z]{4}[0-9]{2}[0-9]{3,}$'
    else username ~ '^[a-z0-9][a-z0-9._-]{1,62}$'
  end
);

create unique index profiles_username_lower_key on public.profiles (lower(username));
