-- The API roles never need TRUNCATE (which ignores RLS), REFERENCES,
-- TRIGGER or MAINTAIN on app tables. Some tables got them from the local
-- default privileges before 20261209000000 existed; take them back.
revoke truncate, references, trigger, maintain on all tables in schema public
  from anon, authenticated;
