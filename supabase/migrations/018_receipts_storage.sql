-- 018_receipts_storage.sql
-- WHAT: private storage bucket for receipt images and PDFs, plus its access rules.
-- WHY:  PLAN.md 5.2 and 8. Files are opened in the app through short-lived signed links only.
-- SOURCE: [P7, Dec 2026]

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('receipts', 'receipts', false, 10485760, array['image/jpeg','image/png','application/pdf'])
on conflict (id) do update set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy receipts_files_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'receipts' and (
    (select private.has_role('admin')) or
    (select private.has_role('purchaser')) or
    (select private.has_role('site_staff'))));

create policy receipts_files_read_admin_purchaser on storage.objects for select to authenticated
  using (bucket_id = 'receipts' and (
    (select private.has_role('admin')) or (select private.has_role('purchaser'))));

create policy receipts_files_read_own on storage.objects for select to authenticated
  using (bucket_id = 'receipts' and (select private.has_role('site_staff'))
         and owner_id = (select auth.uid())::text);

create policy receipts_files_delete_admin on storage.objects for delete to authenticated
  using (bucket_id = 'receipts' and (select private.has_role('admin')));
