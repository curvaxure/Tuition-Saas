-- Insert-only audit log, written by triggers on every business table.

create table public.audit_log (
  id bigint generated always as identity primary key,
  occurred_at timestamptz not null default now(),
  -- Null when the change came from the service role or a scheduled job.
  actor_id uuid,
  table_name text not null,
  row_id text,
  action text not null check (action in ('insert', 'update', 'delete')),
  branch_id uuid,
  before jsonb,
  after jsonb
);

comment on table public.audit_log is
  'Who changed what. Written only by audit_row(); nobody can update or delete rows.';

create index audit_log_branch_occurred_idx on public.audit_log (branch_id, occurred_at desc);
create index audit_log_row_idx on public.audit_log (table_name, row_id);
create index audit_log_actor_idx on public.audit_log (actor_id);

alter table public.audit_log enable row level security;

-- Only SuperAdmin reads it for now. No insert, update or delete policy
-- for anyone; the privileges are removed as well.
create policy audit_log_select on public.audit_log
  for select to authenticated
  using (public.my_role() = 'super_admin');

revoke all on table public.audit_log from anon;
revoke insert, update, delete, truncate on table public.audit_log from authenticated, service_role;

-- Trigger arguments: 1) column that identifies the row (default id),
-- 2) column that holds the branch (default branch_id; may be absent).
create or replace function public.audit_row()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  old_row jsonb;
  new_row jsonb;
  any_row jsonb;
  id_column text := coalesce(tg_argv[0], 'id');
  branch_column text := coalesce(tg_argv[1], 'branch_id');
begin
  if tg_op in ('UPDATE', 'DELETE') then
    old_row := to_jsonb(old);
  end if;
  if tg_op in ('INSERT', 'UPDATE') then
    new_row := to_jsonb(new);
  end if;
  any_row := coalesce(new_row, old_row);

  insert into public.audit_log (actor_id, table_name, row_id, action, branch_id, before, after)
  values (
    public.current_user_id(),
    tg_table_name,
    any_row ->> id_column,
    lower(tg_op),
    (any_row ->> branch_column)::uuid,
    old_row,
    new_row
  );

  return null;
end;
$$;

revoke execute on function public.audit_row() from public, anon, authenticated;

create trigger branches_audit
  after insert or update or delete on public.branches
  for each row execute function public.audit_row('id', 'id');

create trigger academic_years_audit
  after insert or update or delete on public.academic_years
  for each row execute function public.audit_row();

create trigger profiles_audit
  after insert or update or delete on public.profiles
  for each row execute function public.audit_row();

create trigger staff_branches_audit
  after insert or update or delete on public.staff_branches
  for each row execute function public.audit_row('user_id');

create trigger admin_permissions_audit
  after insert or update or delete on public.admin_permissions
  for each row execute function public.audit_row('user_id');
