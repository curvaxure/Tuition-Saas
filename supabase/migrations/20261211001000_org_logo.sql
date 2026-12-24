-- Organisation logo (owner, 2026-12-11): one logo for the whole
-- organisation, used on every receipt; a branch logo is an optional
-- override that most owners never set. See context/specs/09-files.md.

-- 1. Files of area 'org_logo' belong to no branch.
alter table public.files alter column branch_id drop not null;
alter table public.files drop constraint files_area_check;
alter table public.files add constraint files_area_check
  check (area in ('logo', 'org_logo', 'receipt'));
alter table public.files add constraint files_org_logo_branch_check
  check ((area = 'org_logo') = (branch_id is null));

create or replace function public.can_upload_file(p_area text, p_branch uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case p_area
    -- Logos are branding: SuperAdmin only.
    when 'logo' then public.my_role() = 'super_admin'
    when 'org_logo' then public.my_role() = 'super_admin'
    else false
  end;
$$;

create or replace function public.can_view_file(p_area text, p_branch uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case p_area
    when 'logo' then public.my_role() = 'super_admin' or public.is_staff_of(p_branch)
    when 'org_logo' then coalesce(public.my_role(), '') in ('super_admin', 'admin', 'teacher')
    when 'receipt' then public.can_act('fees', p_branch)
    else false
  end;
$$;

create or replace function public.begin_upload(
  p_area text,
  p_branch uuid,
  p_mime text,
  p_size integer,
  p_name text
)
returns table (id uuid, object_key text)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  me uuid := public.current_user_id();
  ext text := public.file_extension(p_mime);
  new_id uuid := gen_random_uuid();
  key text;
begin
  if me is null or not public.can_upload_file(p_area, p_branch) then
    raise exception 'not allowed to upload here' using errcode = '42501';
  end if;
  if p_area <> 'org_logo'
     and not exists (select 1 from public.branches b where b.id = p_branch and b.is_active) then
    raise exception 'branch not found' using errcode = '42501';
  end if;
  if ext is null
     or (p_area in ('logo', 'org_logo') and p_mime not in ('image/jpeg', 'image/png', 'image/webp')) then
    raise exception 'file type not allowed' using errcode = '23514';
  end if;
  if p_size is null or p_size not between 1 and 10485760 then
    raise exception 'file too large' using errcode = '23514';
  end if;
  if p_name is null or length(btrim(p_name)) not between 1 and 200 then
    raise exception 'bad file name' using errcode = '23514';
  end if;
  if (select count(*) from public.files f
      where f.created_by = me and f.created_at > now() - interval '1 hour') >= 30 then
    raise exception 'too many uploads' using errcode = 'P0429';
  end if;

  -- Logos have no year; areas tied to a year will use
  -- {branch}/{year}/{area}/{id}.{ext}.
  -- The organisation logo belongs to no branch: org/logo/{id}.{ext}.
  key := case when p_area = 'org_logo' then 'org/logo/'
              else p_branch::text || '/' || p_area || '/' end
         || new_id::text || '.' || ext;

  insert into public.files (id, branch_id, area, object_key, mime_type, size_bytes,
                            original_name, created_by)
  values (new_id, case when p_area = 'org_logo' then null else p_branch end, p_area, key,
          p_mime, p_size, btrim(p_name), me);

  return query select new_id, key;
end;
$$;


-- 2. The organisation's branding: one row.
create table public.org_branding (
  id boolean primary key default true check (id),
  logo_file_id uuid references public.files (id) on delete set null,
  updated_at timestamptz not null default now()
);

comment on table public.org_branding is
  'The organisation logo, used on receipts of branches without their own logo. One row.';

create index org_branding_logo_file_id_idx on public.org_branding (logo_file_id);
create trigger org_branding_set_updated_at before update on public.org_branding
  for each row execute function public.set_updated_at();
create trigger org_branding_audit after insert or update or delete on public.org_branding
  for each row execute function public.audit_row('id', 'branch_id');

alter table public.org_branding enable row level security;
revoke all on table public.org_branding from anon, authenticated;
grant select on table public.org_branding to authenticated;
create policy org_branding_select on public.org_branding
  for select to authenticated
  using (coalesce(public.my_role(), '') in ('super_admin', 'admin', 'teacher'));

insert into public.org_branding (id) values (true);

-- Sets (or with null removes) the organisation logo; the old file row is
-- soft-deleted. SuperAdmin only.
create or replace function public.set_org_logo(p_file uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  old_file uuid;
begin
  if public.my_role() is distinct from 'super_admin' then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_file is not null and not exists (
    select 1 from public.files f
    where f.id = p_file and f.area = 'org_logo' and f.status = 'ready' and f.deleted_at is null
  ) then
    raise exception 'logo file not found' using errcode = 'P0002';
  end if;
  select o.logo_file_id into old_file from public.org_branding o where o.id;
  update public.org_branding set logo_file_id = p_file where id;
  if old_file is not null and old_file is distinct from p_file then
    update public.files set deleted_at = now() where id = old_file;
  end if;
end;
$$;

revoke execute on function public.set_org_logo(uuid) from public, anon;
grant execute on function public.set_org_logo(uuid) to authenticated;

-- 3. Receipts use the branch logo, else the organisation logo.
-- Everything the receipt PDF prints. Service role only (the
-- record-payment function, after record_payment succeeded as the caller).
create or replace function public.receipt_for_pdf(p_receipt uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'receipt_id', r.id,
    'number', r.number,
    'branch_id', r.branch_id,
    'academic_year_id', r.academic_year_id,
    'year_label', y.label,
    'branch_name', b.name,
    'branch_address', b.address,
    'branch_phone', b.phone,
    'logo_key', lg.object_key,
    'logo_mime', lg.mime_type,
    'footer', (select br.receipt_footer from public.branding br where br.branch_id = r.branch_id),
    'student_id', r.student_id,
    'student_name', pr.full_name,
    'admission_no', s.admission_no,
    'parent_name', s.parent_name,
    'batch_name', bt.name,
    'amount_paise', p.amount_paise,
    'mode', p.mode,
    'reference', p.reference,
    'paid_on', p.paid_on,
    'received_by', rb.full_name,
    'created_at', r.created_at,
    'installments', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'seq', st.seq, 'amount_paise', st.amount_paise, 'due_on', st.due_on,
        'covered_paise', st.covered_paise, 'status', st.status) order by st.seq), '[]'::jsonb)
      from public.fee_installment_status(p.plan_id) st
    ),
    'outstanding_paise', (select t.outstanding_paise from public.fee_plan_totals(p.plan_id) t)
  )
  from public.receipts r
  join public.payments p on p.id = r.payment_id
  join public.branches b on b.id = r.branch_id
  join public.academic_years y on y.id = r.academic_year_id
  join public.students s on s.id = r.student_id
  join public.profiles pr on pr.id = r.student_id
  join public.fee_plans fp on fp.id = p.plan_id
  join public.batches bt on bt.id = fp.batch_id
  left join public.profiles rb on rb.id = p.received_by
  -- The branch's own logo, else the organisation logo.
  left join lateral (
    select f.object_key, f.mime_type
    from public.files f
    where f.deleted_at is null and f.status = 'ready'
      and f.id = coalesce(
        (select br.logo_file_id from public.branding br
         join public.files bf on bf.id = br.logo_file_id and bf.deleted_at is null
         where br.branch_id = r.branch_id),
        (select o.logo_file_id from public.org_branding o where o.id))
  ) lg on true
  where r.id = p_receipt;
$$;

