-- Hosted Supabase projects grant every new table, sequence and function in
-- public to anon, authenticated and service_role by default. This app grants
-- each object explicitly (and RLS guards every table), so the defaults are
-- switched off before anything is created. Locally this matches
-- `auto_expose_new_tables: false` in config.jsonc, and goes further: no
-- TRUNCATE, REFERENCES, TRIGGER or MAINTAIN for the API roles either
-- (TRUNCATE ignores RLS).
alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke select, insert, update, delete on tables from service_role;
alter default privileges for role postgres in schema public
  revoke all on sequences from anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  revoke execute on functions from anon, authenticated, service_role;
