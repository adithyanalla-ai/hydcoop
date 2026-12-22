-- Functions are closed by default, then opened by audience.
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on all functions in schema public to authenticated;
grant execute on function public.public_bundle() to anon;
revoke execute on all functions in schema app from public;
grant execute on function app.member_id(), app.has_role(public.app_role[]), app.has_perm(text), app.is_admin(), app.loan_sureties(uuid) to anon, authenticated;
-- invoker-side reads call this inside public_bundle / member_bundle
grant usage on schema app to authenticated, anon;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
select b, b, false, 4194304, '{image/jpeg,image/png,image/webp,application/pdf}'::text[]
from unnest(array['nominee-documents','grievance-attachments','financial-documents']) b on conflict (id) do nothing;
-- One rule for reading: you may read a stored object only if you may read its row in public.files.
drop policy member_own_files on storage.objects;
drop policy personnel_files on storage.objects;
create policy read_registered on storage.objects for select to anon, authenticated using (exists (select 1 from public.files f where f.bucket = bucket_id and f.path = name));
-- Uploads: members into their own folder of two buckets; administrators with a write permission.
create policy member_upload on storage.objects for insert to authenticated with check (bucket_id in ('grievance-attachments','member-documents') and split_part(name,'/',1) = app.member_id()::text);
create policy admin_upload on storage.objects for insert to authenticated with check (app.has_perm('members.write') or app.has_perm('nominees.write') or app.has_perm('grievances.manage') or app.has_perm('content.edit'));
grant insert on storage.objects to authenticated; grant select on storage.objects to anon;
grant usage on schema storage to anon;
-- Members see how fresh their figures are. The table holds only system names and dates.
create policy member_freshness on integration_status for select to authenticated using (app.member_id() is not null);
