-- Document digitisation, online application uploads and tracking, application assignment.
-- Additive: no existing row is changed or deleted.

insert into permissions values ('documents.read'), ('documents.process'), ('documents.approve') on conflict do nothing;
-- On an existing project the roles are already there; a new one receives the same grants from seed/reference.sql.
insert into role_permissions select r.name, x.p from (values
  ('staff','documents.read'), ('staff','documents.process'), ('manager','documents.read'), ('manager','documents.approve')) x(r, p)
  join roles r on r.name = x.r::app_role on conflict do nothing;

-- ---------- Templates: which fields are read from each kind of form ----------
create table document_templates (category text primary key, title text not null, route text, fields jsonb not null, updated_by uuid references user_profiles, updated_at timestamptz);
create sequence document_ref_seq;
revoke all on sequence document_ref_seq from anon, authenticated;
create table digi_documents (
  id uuid primary key default gen_random_uuid(), reference text not null unique, category text not null references document_templates,
  status text not null default 'Uploaded' check (status in ('Uploaded','Review','Pending Approval','Approved','Rejected','Routed')),
  source text not null check (source in ('upload','camera')), member_id uuid references members, application_id uuid references membership_applications,
  ocr_status text not null default 'Not run' check (ocr_status in ('Not run','Done','Unavailable','Failed')), ocr_provider text,
  extracted jsonb not null default '{}', fields jsonb not null default '{}', notes text,
  uploaded_by uuid not null references user_profiles, uploaded_at timestamptz not null default now(),
  submitted_by uuid references user_profiles, decided_by uuid references user_profiles, decided_at timestamptz, decision_note text,
  check (status <> 'Approved' or (decided_by is not null and decided_by <> uploaded_by and decided_by is distinct from submitted_by)));
-- Originals are never overwritten: a replacement supersedes the old row, which stays.
create table digi_files (
  id uuid primary key default gen_random_uuid(), document_id uuid not null references digi_documents, file_id uuid not null unique references files,
  kind text not null check (kind in ('page','member-photo','nominee-photo','support')), sha256 text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  width int, height int, added_by uuid not null references user_profiles, added_at timestamptz not null default now(), superseded_at timestamptz);
create index on digi_files (sha256);
create table digi_events (id bigint generated always as identity primary key, document_id uuid not null references digi_documents, at timestamptz not null default now(),
  actor uuid not null references user_profiles, action text not null, detail jsonb);
create trigger digi_events_fixed before update or delete on digi_events for each row execute function app.forbid_change();
alter table document_templates enable row level security;
alter table digi_documents enable row level security;
alter table digi_files enable row level security;
alter table digi_events enable row level security;
revoke all on document_templates, digi_documents, digi_files, digi_events from anon, authenticated;

create function app.is_digitised_file(p_file uuid) returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from digi_files where file_id = p_file) $$;
revoke execute on function app.is_digitised_file(uuid) from public;
grant execute on function app.is_digitised_file(uuid) to anon, authenticated;
drop policy admin_content_read on files;
create policy admin_content_read on files for select to authenticated using (owner_member is null and
  (uploaded_by = auth.uid() or (bucket = 'public-content' and (app.has_perm('content.edit') or app.has_perm('content.publish')))));
create policy document_read on files for select to authenticated using (app.has_perm('documents.read') and app.is_digitised_file(id));

insert into document_templates(category, title, route, fields)
select c, t, r, f::jsonb from (values
 ('membership','Membership application','/admin/applications','[
  {"key":"name","label":"Full name","aliases":["name of applicant","applicant name","full name","name"],"required":true},
  {"key":"relativeName","label":"Father or spouse name","aliases":["father / spouse name","father or spouse name","father name","spouse name"]},
  {"key":"dob","label":"Date of birth","type":"date","aliases":["date of birth","dob"],"required":true},
  {"key":"gender","label":"Gender","aliases":["gender","sex"]},
  {"key":"employeeId","label":"Employee Code","type":"code","aliases":["employee code","employee id"],"required":true},
  {"key":"generalNo","label":"General number","aliases":["general number","general no"]},
  {"key":"rank","label":"Rank","aliases":["rank"]},
  {"key":"designation","label":"Designation","aliases":["designation"]},
  {"key":"department","label":"Department","aliases":["department"]},
  {"key":"unit","label":"Current unit","aliases":["current unit","unit"]},
  {"key":"joined","label":"Joining date","type":"date","aliases":["date of joining","joining date"]},
  {"key":"retirement","label":"Retirement date","type":"date","aliases":["date of retirement","retirement date"]},
  {"key":"mobile","label":"Mobile number","type":"mobile","aliases":["mobile number","mobile no","mobile"],"required":true},
  {"key":"email","label":"Email","aliases":["e-mail","email"]},
  {"key":"address","label":"Residential address","aliases":["residential address","address"],"required":true},
  {"key":"nominee1Name","label":"Nominee 1 name","aliases":["nominee 1 name"]},
  {"key":"nominee1Relation","label":"Nominee 1 relationship","aliases":["nominee 1 relationship","nominee 1 relation"]},
  {"key":"nominee1Dob","label":"Nominee 1 date of birth","type":"date","aliases":["nominee 1 date of birth"]},
  {"key":"nominee1Share","label":"Nominee 1 percentage","type":"percent","aliases":["nominee 1 percentage","nominee 1 share"]},
  {"key":"nominee2Name","label":"Nominee 2 name","aliases":["nominee 2 name"]},
  {"key":"nominee2Relation","label":"Nominee 2 relationship","aliases":["nominee 2 relationship","nominee 2 relation"]},
  {"key":"nominee2Dob","label":"Nominee 2 date of birth","type":"date","aliases":["nominee 2 date of birth"]},
  {"key":"nominee2Share","label":"Nominee 2 percentage","type":"percent","aliases":["nominee 2 percentage","nominee 2 share"]},
  {"key":"applicationDate","label":"Application date","type":"date","aliases":["application date","date of application"]}]')
) x(c, t, r, f);
insert into document_templates(category, title, route, fields)
select c, t, r, '[{"key":"societyNo","label":"Society number","aliases":["society number","society no","membership number"]},{"key":"name","label":"Member name","aliases":["name of member","member name","name"]},{"key":"formDate","label":"Date on form","type":"date","aliases":["date"]},{"key":"subject","label":"Subject","aliases":["subject","purpose"]}]'::jsonb
from (values ('loan','Loan application','/admin/loans'), ('nominee','Nominee addition or change','/admin/nominees'), ('surety','Surety declaration','/admin/loans'),
  ('retirement','Retirement or settlement application','/admin/grievances'), ('welfare','Welfare application','/admin/grievances'), ('scholarship','Scholarship application','/admin/grievances'),
  ('correction','Member profile correction','/admin/grievances'), ('grievance','Grievance letter','/admin/grievances'), ('other','Other administrative form','/admin/correspondence')) y(c, t, r);

create function app.digi_log(p_doc uuid, p_action text, p_detail jsonb default null) returns void language plpgsql security definer set search_path = public as $$
begin
  insert into digi_events(document_id, actor, action, detail) values (p_doc, auth.uid(), p_action, p_detail);
  perform app.log('Document: ' || p_action, (select reference from digi_documents where id = p_doc));
end $$;
create function app.digi_open(p_ref text) returns digi_documents language plpgsql security definer set search_path = public as $$
declare d digi_documents;
begin
  perform app.need('documents.process');
  select * into d from digi_documents where reference = p_ref for update;
  if d.id is null or d.status not in ('Uploaded','Review') then perform app.fail('This document can no longer be changed.'); end if;
  return d;
end $$;
revoke execute on function app.digi_log(uuid, text, jsonb), app.digi_open(text) from public, anon, authenticated;

create function public.digi_create(p_category text, p_source text) returns jsonb language plpgsql security definer set search_path = public as $$
declare v uuid; ref text;
begin
  perform app.need('documents.process');
  if not exists (select 1 from document_templates where category = p_category) then perform app.fail('Choose a document category.'); end if;
  ref := 'DOC-' || to_char(current_date,'YYYY') || '-' || lpad(nextval('document_ref_seq')::text, 5, '0');
  insert into digi_documents(reference, category, source, uploaded_by) values (ref, p_category, p_source, auth.uid()) returning id into v;
  perform app.digi_log(v, 'Created');
  return jsonb_build_object('id', v, 'ref', ref);
end $$;

create function public.digi_attach(p_ref text, p_kind text, p_path text, p_name text, p_mime text, p_size int, p_sha text, p_width int default null, p_height int default null, p_replaces uuid default null)
returns void language plpgsql security definer set search_path = public as $$
declare d digi_documents := app.digi_open(p_ref); f uuid;
begin
  if p_path not like 'digitisation/' || d.id || '/%' or p_path like '%..%' then perform app.fail('Invalid file path.'); end if;
  if (select count(*) from digi_files where document_id = d.id and superseded_at is null) >= 20 and p_replaces is null then perform app.fail('A document can hold 20 files.'); end if;
  insert into files(bucket, path, name, mime, size, uploaded_by) values ('member-documents', p_path, p_name, p_mime, p_size, auth.uid()) returning id into f;
  if p_replaces is not null then
    update digi_files set superseded_at = now() where document_id = d.id and file_id = p_replaces and superseded_at is null;
    if not found then perform app.fail('Choose the file to replace.'); end if;
  end if;
  insert into digi_files(document_id, file_id, kind, sha256, width, height, added_by) values (d.id, f, p_kind, p_sha, p_width, p_height, auth.uid());
  perform app.digi_log(d.id, case when p_replaces is null then 'File added' else 'File replaced' end, jsonb_build_object('name', p_name, 'sha256', p_sha));
end $$;

-- What the machine read is kept as it was read. It only fills fields that nobody has typed.
create function public.digi_extraction(p_ref text, p_status text, p_provider text, p_values jsonb) returns void language plpgsql security definer set search_path = public as $$
declare d digi_documents := app.digi_open(p_ref);
begin
  update digi_documents set ocr_status = p_status, ocr_provider = p_provider, extracted = case when p_status = 'Done' then p_values else extracted end,
    fields = case when p_status = 'Done' then coalesce((select jsonb_object_agg(key, value->>'value') from jsonb_each(p_values) where coalesce(value->>'value','') <> ''), '{}') || fields else fields end where id = d.id;
  perform app.digi_log(d.id, 'Extraction ' || p_status, jsonb_build_object('provider', p_provider, 'values', p_values));
end $$;

create function public.digi_save(p_ref text, p_fields jsonb, p_notes text, p_society_no text default '') returns void language plpgsql security definer set search_path = public as $$
declare d digi_documents := app.digi_open(p_ref); clean jsonb; changed jsonb; m uuid;
begin
  select coalesce(jsonb_object_agg(f->>'key', left(btrim(p_fields->>(f->>'key')), 300)), '{}') into clean
    from document_templates t, jsonb_array_elements(t.fields) f where t.category = d.category and coalesce(btrim(p_fields->>(f->>'key')),'') <> '';
  select coalesce(jsonb_object_agg(k, jsonb_build_array(d.fields->k, clean->k)), '{}') into changed
    from (select jsonb_object_keys(d.fields || clean) k) keys where d.fields->k is distinct from clean->k;
  if btrim(coalesce(p_society_no,'')) <> '' then
    select id into m from members where society_no = upper(btrim(p_society_no));
    if m is null then perform app.fail('No member has that society number.'); end if;
  end if;
  update digi_documents set fields = clean, notes = nullif(left(p_notes, 1000),''), member_id = m, status = 'Review' where id = d.id;
  perform app.digi_log(d.id, 'Reviewed', jsonb_build_object('changed', changed));
end $$;

create function app.nominees_from(p jsonb) returns jsonb language sql immutable set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('name', left(p->>('nominee' || i || 'Name'),80), 'relation', left(p->>('nominee' || i || 'Relation'),40),
    'dob', left(p->>('nominee' || i || 'Dob'),10), 'share', left(p->>('nominee' || i || 'Share'),3)) order by i), '[]')
  from generate_series(1,4) i where coalesce(btrim(p->>('nominee' || i || 'Name')),'') <> '' $$;
revoke execute on function app.nominees_from(jsonb) from public, anon, authenticated;

alter table membership_applications add column nominees jsonb not null default '[]', add column assigned_to uuid references user_profiles;
alter table application_documents drop constraint application_documents_kind_check;
alter table application_documents add constraint application_documents_kind_check check (kind in ('signed-form','identity','service-proof','member-photo','nominee-photo','other'));

-- A membership form becomes an ordinary office application: physical verification and a different approver still follow.
create function public.digi_submit(p_ref text) returns text language plpgsql security definer set search_path = public as $$
declare d digi_documents := app.digi_open(p_ref); t document_templates; missing text; ref text; a uuid;
begin
  select * into t from document_templates where category = d.category;
  if d.status <> 'Review' then perform app.fail('Review and save the fields first.'); end if;
  if not exists (select 1 from digi_files where document_id = d.id and kind = 'page' and superseded_at is null) then perform app.fail('Upload the form first.'); end if;
  select string_agg(f->>'label', ', ') into missing from jsonb_array_elements(t.fields) f where coalesce((f->>'required')::boolean, false) and coalesce(d.fields->>(f->>'key'),'') = '';
  if missing is not null then perform app.fail('Fill in: ' || missing || '.'); end if;
  if d.category = 'membership' then
    perform app.need('members.write');
    ref := app.new_application(d.fields, 'office', auth.uid());
    update membership_applications set nominees = app.nominees_from(d.fields) where reference = ref returning id into a;
    insert into application_documents(application_id, file_id, kind)
      select a, file_id, case kind when 'page' then 'signed-form' when 'support' then 'other' else kind end from digi_files where document_id = d.id and superseded_at is null;
    update digi_documents set status = 'Routed', application_id = a, submitted_by = auth.uid() where id = d.id;
    perform app.digi_log(d.id, 'Sent for verification', jsonb_build_object('application', ref));
    return ref;
  end if;
  if d.member_id is null then perform app.fail('Enter the member''s society number.'); end if;
  update digi_documents set status = 'Pending Approval', submitted_by = auth.uid() where id = d.id;
  perform app.digi_log(d.id, 'Submitted for approval');
  return d.reference;
end $$;

-- Approving a document files it against the member. It posts nothing and sanctions nothing.
create function public.digi_decide(p_ref text, p_action text, p_note text) returns void language plpgsql security definer set search_path = public as $$
declare d digi_documents;
begin
  perform app.need('documents.approve');
  select * into d from digi_documents where reference = p_ref for update;
  if d.id is null or d.status <> 'Pending Approval' then perform app.fail('This document is not awaiting approval.'); end if;
  if exists (select 1 from digi_events where document_id = d.id and actor = auth.uid() and action <> 'Returned') then perform app.fail('Maker-checker: a different officer must decide.'); end if;
  if p_action = 'approve' then update digi_documents set status = 'Approved', decided_by = auth.uid(), decided_at = now(), decision_note = nullif(left(p_note,500),'') where id = d.id;
  elsif p_action in ('return','reject') then
    if length(btrim(coalesce(p_note,''))) < 5 then perform app.fail('Give the reason.'); end if;
    update digi_documents set status = case p_action when 'return' then 'Review' else 'Rejected' end, decided_by = auth.uid(), decided_at = now(), decision_note = left(p_note,500) where id = d.id;
  else perform app.fail('Unknown action.'); end if;
  perform app.digi_log(d.id, case p_action when 'approve' then 'Approved' when 'return' then 'Returned' else 'Rejected' end, jsonb_build_object('note', p_note));
end $$;
create function public.digi_discard(p_ref text, p_note text) returns void language plpgsql security definer set search_path = public as $$
declare d digi_documents := app.digi_open(p_ref);
begin
  if length(btrim(coalesce(p_note,''))) < 5 then perform app.fail('Give the reason for rejecting.'); end if;
  update digi_documents set status = 'Rejected', decided_by = auth.uid(), decided_at = now(), decision_note = left(p_note,500) where id = d.id;
  perform app.digi_log(d.id, 'Rejected', jsonb_build_object('note', p_note));
end $$;

create function public.digi_list(p_status text default '', p_category text default '', p_q text default '') returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform app.need('documents.read');
  return coalesce((select jsonb_agg(to_jsonb(z)) from (select d.reference ref, t.title category, d.status, d.source, d.ocr_status "ocrStatus", d.uploaded_at::date uploaded,
      (select display_name from user_profiles where id = d.uploaded_by) "uploadedBy", m.society_no "societyNo", a.reference application, d.fields->>'name' name
    from digi_documents d join document_templates t using (category) left join members m on m.id = d.member_id left join membership_applications a on a.id = d.application_id
    where (p_status = '' or d.status = p_status) and (p_category = '' or d.category = p_category)
      and (p_q = '' or strpos(lower(d.reference || ' ' || coalesce(d.fields->>'name','') || ' ' || coalesce(d.fields->>'employeeId','') || ' ' || coalesce(m.society_no,'') || ' ' || coalesce(a.reference,'')), lower(p_q)) > 0)
    order by d.uploaded_at desc limit 300) z), '[]');
end $$;

create function public.digi_get(p_ref text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare d digi_documents;
begin
  perform app.need('documents.read');
  select * into d from digi_documents where reference = p_ref;
  if d.id is null then return null; end if;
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

create function public.digi_templates() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not app.has_perm('settings.manage') then perform app.need('documents.read'); end if;
  return (select jsonb_agg(jsonb_build_object('category', category, 'title', title, 'fields', fields) order by category <> 'membership', title) from document_templates);
end $$;
create function public.digi_template_save(p_category text, p_fields jsonb) returns void language plpgsql security definer set search_path = public as $$
begin
  perform app.need('settings.manage');
  if jsonb_typeof(p_fields) <> 'array' or jsonb_array_length(p_fields) not between 1 and 60 or exists (select 1 from jsonb_array_elements(p_fields) f
      where coalesce(f->>'key','') !~ '^[A-Za-z][A-Za-z0-9]{0,30}$' or length(coalesce(f->>'label','')) < 2) then perform app.fail('Each line needs a key and a label.'); end if;
  if p_category = 'membership' and (select count(*) from jsonb_array_elements(p_fields) f where f->>'key' in ('name','dob','mobile','address','employeeId')) < 5 then
    perform app.fail('Keep the fields an application needs: name, dob, mobile, address and employeeId.'); end if;
  update document_templates set fields = p_fields, updated_by = auth.uid(), updated_at = now() where category = p_category;
  if not found then perform app.fail('Unknown category.'); end if;
  perform app.log('Document template changed', p_category);
end $$;

-- ---------- Unified applications ----------
create or replace function app.application_json(a membership_applications) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', a.id, 'ref', a.reference, 'channel', case when exists (select 1 from digi_documents where application_id = a.id) then 'scanned' else a.channel end, 'status', a.status,
    'name', a.full_name, 'relativeName', a.relative_name, 'gender', a.gender, 'dob', a.date_of_birth,
    'mobile', a.mobile, 'email', a.email, 'address', a.address, 'employeeId', a.employee_id, 'generalNo', a.general_no, 'rank', a.rank, 'unit', a.unit, 'joined', a.joined_service,
    'submitted', a.submitted_at::date, 'verifiedBy', (select display_name from user_profiles where id = a.verified_by), 'verifiedAt', a.verified_at::date, 'verificationNote', a.verification_note,
    'decidedBy', (select display_name from user_profiles where id = a.decided_by), 'decisionNote', a.decision_note, 'memberId', a.member_id,
    'canDecide', a.verified_by is distinct from auth.uid() and a.recorded_by is distinct from auth.uid(),
    'nominees', a.nominees, 'assignedTo', (select display_name from user_profiles where id = a.assigned_to),
    'accountProvisioned', exists (select 1 from member_logins l where l.member_id = a.member_id),
    'documents', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'name', f.name, 'kind', d.kind) order by d.added_at) from application_documents d join files f on f.id = d.file_id where d.application_id = a.id), '[]')) $$;
create function public.application_take(p_ref text) returns void language plpgsql security definer set search_path = public as $$
begin
  perform app.need('members.write');
  update membership_applications set assigned_to = auth.uid() where reference = p_ref and status in ('Submitted','Verified');
  if not found then perform app.fail('This application is closed.'); end if;
  perform app.log('Application assigned', p_ref);
end $$;

-- ---------- Online applicants: nominees, uploads and tracking. Only the web server may call these. ----------
create function public.application_nominees_online(p_ref text, p_nominees jsonb) returns void language sql security definer set search_path = public as $$
  update membership_applications set nominees = app.nominees_from(p_nominees) where reference = p_ref and channel = 'online' and status = 'Submitted' and nominees = '[]' $$;
create function public.application_upload_slot(p_ref text) returns uuid language sql stable security definer set search_path = public as $$
  select a.id from membership_applications a where a.reference = p_ref and a.channel = 'online' and a.status = 'Submitted' and a.submitted_at > now() - interval '1 hour'
    and (select count(*) from application_documents d where d.application_id = a.id) < 8 $$;
create function public.application_attach_online(p_ref text, p_kind text, p_path text, p_name text, p_mime text, p_size int) returns void language plpgsql security definer set search_path = public as $$
declare a uuid; f uuid;
begin
  perform 1 from membership_applications where reference = p_ref for update;
  a := public.application_upload_slot(p_ref);
  if a is null then return; end if;
  if p_kind not in ('identity','service-proof','member-photo','nominee-photo','other') then perform app.fail('Choose the kind of document.'); end if;
  if p_path not like 'applications/' || a || '/%' or p_path like '%..%' then perform app.fail('Invalid file path.'); end if;
  insert into files(bucket, path, name, mime, size) values ('member-documents', p_path, p_name, p_mime, p_size) returning id into f;
  insert into application_documents(application_id, file_id, kind) values (a, f, p_kind);
end $$;
-- Status only, and only to someone who knows the reference, the date of birth and the mobile number.
create function public.application_status(p_ref text, p_dob date, p_mobile text, p_source text) returns jsonb language plpgsql security definer set search_path = public as $$
declare n int;
begin
  delete from auth_throttle where key like 'track:%' and window_start < now() - interval '1 hour';
  insert into auth_throttle values ('track:' || p_source, 1, now()) on conflict (key) do update set attempts = auth_throttle.attempts + 1 returning attempts into n;
  if n > 10 then return jsonb_build_object('limited', true); end if;
  return (select jsonb_build_object('status', status, 'submitted', submitted_at::date) from membership_applications where reference = upper(btrim(p_ref)) and date_of_birth = p_dob and mobile = p_mobile);
end $$;
revoke execute on function public.application_nominees_online(text, jsonb), public.application_upload_slot(text), public.application_attach_online(text, text, text, text, text, int), public.application_status(text, date, text, text) from public, anon, authenticated;
grant execute on function public.application_nominees_online(text, jsonb), public.application_upload_slot(text), public.application_attach_online(text, text, text, text, text, int), public.application_status(text, date, text, text) to service_role;

-- ---------- Grants ----------
do $$ declare f text; begin
  foreach f in array array['digi_create(text,text)','digi_attach(text,text,text,text,text,int,text,int,int,uuid)','digi_extraction(text,text,text,jsonb)','digi_save(text,jsonb,text,text)','digi_submit(text)',
    'digi_decide(text,text,text)','digi_discard(text,text)','digi_list(text,text,text)','digi_get(text)','digi_templates()','digi_template_save(text,jsonb)','application_take(text)'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
