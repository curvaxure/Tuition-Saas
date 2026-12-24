-- Branch codes are 4 upper-case letters (owner's decision 2026-12-09),
-- for example PUNE in receipt number PUNE/2026-27/0001.
-- Replaces the 3-letter rule from 20261209000200_organisation.sql.

alter table public.branches drop constraint branches_code_check;
alter table public.branches add constraint branches_code_check check (code ~ '^[A-Z]{4}$');

comment on column public.branches.code is
  'Unique 4-letter upper-case code, used in receipt numbers (PUNE/2026-27/0001).';
