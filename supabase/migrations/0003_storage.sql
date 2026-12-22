-- Private buckets. Files are served only through short-lived signed URLs issued by server code.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('member-photos','member-photos',false,4194304,'{image/jpeg,image/png,image/webp}'),
  ('nominee-photos','nominee-photos',false,4194304,'{image/jpeg,image/png,image/webp}'),
  ('member-documents','member-documents',false,4194304,'{image/jpeg,image/png,image/webp,application/pdf}'),
  ('public-content','public-content',false,4194304,'{image/jpeg,image/png,image/webp,application/pdf}')
on conflict (id) do nothing;
-- Object path convention: <member_id>/<file>. Members read only their own folder; no client uploads.
create policy member_own_files on storage.objects for select to authenticated
  using (bucket_id in ('member-photos','nominee-photos','member-documents') and (storage.foldername(name))[1] = app.member_id()::text);
create policy personnel_files on storage.objects for select to authenticated
  using (bucket_id in ('member-photos','nominee-photos','member-documents') and app.has_role('staff','accounts','manager'));
