-- Least privilege. The accounts role works with financial documents only: it no longer reads nominee records,
-- member photographs, identity documents or applications. Uploads that fail the safety screen are quarantined.
insert into permissions values ('members.private'), ('documents.financial') on conflict do nothing;
insert into role_permissions select r.name, x.p from (values ('staff','members.private'), ('manager','members.private'), ('accounts','documents.financial')) x(r, p)
  join roles r on r.name = x.r::app_role on conflict do nothing;
delete from role_permissions where role = 'accounts' and permission in ('documents.read','documents.process');

do $$ declare t text; begin
  foreach t in array array['member_photographs','member_documents','nomination_versions','nominees','nominee_photographs','nominee_documents'] loop
    execute format('drop policy personnel_read on public.%I', t);
    execute format($p$create policy personnel_read on public.%I for select to authenticated using (app.has_perm('members.private'))$p$, t);
  end loop;
end $$;
drop policy admin_member_read on files;
create policy admin_member_read on files for select to authenticated using (owner_member is not null and app.has_perm('members.private'));
drop policy application_read on files;
create policy application_read on files for select to authenticated using (app.has_perm('members.private') and app.is_application_file(id));
create function app.is_financial_file(p_file uuid) returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from digi_files f join digi_documents d on d.id = f.document_id where f.file_id = p_file and d.category in ('recovery-statement','financial')) $$;
revoke execute on function app.is_financial_file(uuid) from public;
grant execute on function app.is_financial_file(uuid) to anon, authenticated;
drop policy document_read on files;
create policy document_read on files for select to authenticated using
  ((app.has_perm('documents.read') and app.is_digitised_file(id)) or (app.has_perm('documents.financial') and app.is_financial_file(id)));
-- Scans are stored by the officer who digitises them.
create policy digitisation_upload on storage.objects for insert to authenticated with check
  (bucket_id = 'member-documents' and name like 'digitisation/%' and (app.has_perm('documents.process') or app.has_perm('documents.financial')));

create function app.can_doc(p_category text, p_action text) returns boolean language sql stable security definer set search_path = public as
$$ select app.has_perm('documents.' || p_action) or (app.has_perm('documents.financial') and p_category in ('recovery-statement','financial')) $$;
create function app.need_doc(p_category text, p_action text) returns void language plpgsql security definer set search_path = public as $$
begin if not app.can_doc(p_category, p_action) then perform app.need('documents.' || p_action); end if; end $$;
create function app.need_doc_any() returns void language plpgsql security definer set search_path = public as $$
begin if not app.has_perm('documents.financial') then perform app.need('documents.read'); end if; end $$;
revoke execute on function app.can_doc(text, text), app.need_doc(text, text), app.need_doc_any() from public, anon, authenticated;

create or replace function app.digi_open(p_ref text) returns digi_documents language plpgsql security definer set search_path = public as $$
declare d digi_documents;
begin
  select * into d from digi_documents where reference = p_ref for update;
  perform app.need_doc(coalesce(d.category, ''), 'process');
  if d.id is null or d.status not in ('Uploaded','Review') then perform app.fail('This document can no longer be changed.'); end if;
  return d;
end $$;
create or replace function public.digi_create(p_category text, p_source text) returns jsonb language plpgsql security definer set search_path = public as $$
declare v uuid; ref text;
begin
  perform app.need_doc(p_category, 'process');
  if not exists (select 1 from document_templates where category = p_category) then perform app.fail('Choose a document category.'); end if;
  ref := 'DOC-' || to_char(current_date,'YYYY') || '-' || lpad(nextval('document_ref_seq')::text, 5, '0');
  insert into digi_documents(reference, category, source, uploaded_by) values (ref, p_category, p_source, auth.uid()) returning id into v;
  perform app.digi_log(v, 'Created');
  return jsonb_build_object('id', v, 'ref', ref);
end $$;
create or replace function public.digi_list(p_status text default '', p_category text default '', p_q text default '') returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform app.need_doc_any();
  return coalesce((select jsonb_agg(to_jsonb(z)) from (select d.reference ref, t.title category, d.status, d.source, d.ocr_status "ocrStatus", d.uploaded_at::date uploaded,
      (select display_name from user_profiles where id = d.uploaded_by) "uploadedBy", m.society_no "societyNo", a.reference application, d.fields->>'name' name
    from digi_documents d join document_templates t using (category) left join members m on m.id = d.member_id left join membership_applications a on a.id = d.application_id
    where app.can_doc(d.category, 'read') and (p_status = '' or d.status = p_status) and (p_category = '' or d.category = p_category)
      and (p_q = '' or strpos(lower(d.reference || ' ' || coalesce(d.fields->>'name','') || ' ' || coalesce(d.fields->>'employeeId','') || ' ' || coalesce(m.society_no,'') || ' ' || coalesce(a.reference,'')), lower(p_q)) > 0)
    order by d.uploaded_at desc limit 300) z), '[]');
end $$;
create or replace function app.digi_get(p_ref text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare d digi_documents;
begin
  perform app.need_doc_any();
  select * into d from digi_documents where reference = p_ref;
  if d.id is null or not app.can_doc(d.category, 'read') then return null; end if;
  return jsonb_build_object('id', d.id, 'ref', d.reference, 'status', d.status, 'category', d.category, 'ocrStatus', d.ocr_status, 'ocrProvider', d.ocr_provider,
    'extracted', d.extracted, 'fields', d.fields, 'notes', d.notes, 'decisionNote', d.decision_note,
    'societyNo', (select society_no from members where id = d.member_id), 'application', (select reference from membership_applications where id = d.application_id),
    'canDecide', not exists (select 1 from digi_events where document_id = d.id and actor = auth.uid() and action <> 'Returned'),
    'template', (select jsonb_build_object('title', title, 'route', route, 'fields', fields) from document_templates where category = d.category),
    'files', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'name', f.name, 'mime', f.mime, 'kind', x.kind, 'width', x.width, 'height', x.height, 'current', x.superseded_at is null, 'added', x.added_at::date,
        'duplicates', (select coalesce(jsonb_agg(distinct o.reference), '[]') from digi_files y join digi_documents o on o.id = y.document_id where y.sha256 = x.sha256 and y.document_id <> d.id)) order by x.added_at, x.id)
      from digi_files x join files f on f.id = x.file_id where x.document_id = d.id), '[]'),
    'matches', coalesce((select jsonb_agg(z.what) from (
      select 'A member already has this employee code (' || m.society_no || ').' what from member_service_details s join members m on m.id = s.member_id where s.employee_id = upper(d.fields->>'employeeId') and d.category = 'membership'
      union all select 'A member already has this mobile number (' || society_no || ').' from members where mobile = d.fields->>'mobile' and d.category = 'membership'
      union all select 'Application ' || reference || ' is open for this employee code.' from membership_applications where employee_id = upper(d.fields->>'employeeId') and status in ('Submitted','Verified') and id is distinct from d.application_id and d.category = 'membership') z), '[]'),
    'history', coalesce((select jsonb_agg(jsonb_build_object('at', e.at, 'by', u.display_name, 'action', e.action, 'detail', e.detail) order by e.id) from digi_events e join user_profiles u on u.id = e.actor where e.document_id = d.id), '[]'));
end $$;
create or replace function public.digi_templates() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not app.has_perm('settings.manage') then perform app.need_doc_any(); end if;
  return (select jsonb_agg(jsonb_build_object('category', category, 'title', title, 'fields', fields) order by category <> 'membership', title) from document_templates
    where app.has_perm('settings.manage') or app.can_doc(category, 'read'));
end $$;
create or replace function public.digi_voucher_prepare(p_ref text, p_doc jsonb, p_dry_run boolean default false) returns jsonb language plpgsql security definer set search_path = public as $$
declare d digi_documents; other text; r jsonb;
begin
  perform app.need('finance.prepare'); perform app.need_doc_any();
  select * into d from digi_documents where reference = p_ref for update;
  if d.id is null or d.category not in ('recovery-statement','financial') then perform app.fail('Choose a financial document.'); end if;
  if d.status = 'Rejected' then perform app.fail('This document was rejected.'); end if;
  if not exists (select 1 from digi_files where document_id = d.id and kind = 'page' and superseded_at is null) then perform app.fail('Upload the document first.'); end if;
  select v.reference into other from digi_files a join digi_files b on b.sha256 = a.sha256 join vouchers v on v.document_id = b.document_id
    where a.document_id = d.id and v.status in ('Pending approval','Posted') and (p_dry_run or v.idempotency_key is distinct from p_doc->>'key') limit 1;
  if other is not null then perform app.fail('This scan already has a live transaction: ' || other || '.'); end if;
  r := public.voucher_prepare(p_doc, p_dry_run);
  if r ? 'id' and not coalesce((r->>'repeated')::boolean, false) then
    update vouchers set document_id = d.id where id = (r->>'id')::uuid;
    update digi_documents set status = 'Routed', submitted_by = auth.uid() where id = d.id;
    perform app.digi_log(d.id, 'Voucher proposed', jsonb_build_object('note', r->>'reference'));
  end if;
  return r;
end $$;

alter function public.admin_applications(text, text) set schema app;
revoke execute on function app.admin_applications(text, text) from public, anon, authenticated;
create function public.admin_applications(p_status text default '', p_ref text default '') returns jsonb language plpgsql stable security definer set search_path = public as $$
begin perform app.need('members.private'); return app.admin_applications(p_status, p_ref); end $$;
revoke execute on function public.admin_applications(text, text) from public, anon;
grant execute on function public.admin_applications(text, text) to authenticated;

-- ---------- Quarantine ----------
-- A refused upload never becomes part of a record. Its details are kept here, and its bytes, when the server is able
-- to store them, in a bucket that no application role can read.
insert into storage.buckets (id, name, public, file_size_limit) values ('quarantine','quarantine',false,4194304) on conflict (id) do nothing;
create table quarantined_files (id bigint generated always as identity primary key, at timestamptz not null default now(), sha256 text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  size int not null, reason text not null, uploaded_by uuid references user_profiles, stored_path text);
alter table quarantined_files enable row level security; revoke all on quarantined_files from public, anon, authenticated;
create trigger fixed before update or delete on quarantined_files for each row execute function app.forbid_change();
create function public.quarantine_record(p_sha text, p_size int, p_reason text, p_path text default null) returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Sign-in required.' using errcode = '42501'; end if;
  insert into quarantined_files(sha256, size, reason, uploaded_by, stored_path) values (p_sha, p_size, left(p_reason, 200), auth.uid(), p_path);
  perform app.log('Upload quarantined', left(p_sha, 16), jsonb_build_object('reason', left(p_reason, 200)));
end $$;
create function public.quarantine_record_online(p_sha text, p_size int, p_reason text, p_path text default null) returns void language sql security definer set search_path = public as
$$ insert into quarantined_files(sha256, size, reason, stored_path) values (p_sha, p_size, left(p_reason, 200), p_path) $$;
create function public.quarantine_list() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not app.has_perm('audit.read') then perform app.need('documents.approve'); end if;
  return coalesce((select jsonb_agg(x) from (select q.id, q.at, left(q.sha256, 16) as fingerprint, q.size, q.reason, u.display_name as "by", q.stored_path is not null as held
    from quarantined_files q left join user_profiles u on u.id = q.uploaded_by order by q.id desc limit 200) x), '[]');
end $$;
revoke execute on function public.quarantine_record(text, int, text, text), public.quarantine_record_online(text, int, text, text), public.quarantine_list() from public, anon;
grant execute on function public.quarantine_record(text, int, text, text), public.quarantine_list() to authenticated;
revoke execute on function public.quarantine_record_online(text, int, text, text) from authenticated;
grant execute on function public.quarantine_record_online(text, int, text, text) to service_role;
