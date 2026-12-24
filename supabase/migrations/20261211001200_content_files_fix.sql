-- Unit 20a fix: 20261211001100_content rebuilt files_select from the
-- Unit 09 version and lost the Unit 18 clause that lets a student open
-- their own receipt PDF. This is the full policy: receipts and content.
drop policy files_select on public.files;
create policy files_select on public.files
  for select to authenticated
  using (
    deleted_at is null
    and (
      (status = 'ready' and public.can_view_file(area, branch_id))
      or (status = 'ready' and area = 'receipt' and public.my_role() = 'student' and exists (
        select 1 from public.receipts r
        where r.file_id = files.id and r.student_id = public.current_user_id()
      ))
      or (status = 'ready' and area = 'content'
          and (created_by = public.current_user_id() or public.can_view_content_file(id)))
      or (status = 'pending' and created_by = public.current_user_id())
    )
  );
