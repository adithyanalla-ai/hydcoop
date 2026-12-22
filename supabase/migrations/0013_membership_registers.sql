-- Membership applications with mandatory office verification, transaction history, inward/outward registers,
-- event galleries, committee history and the website announcement ticker.
-- Additive: no existing row is changed or deleted. Two direct member-creation functions stop being callable.

-- ---------- Membership applications ----------
create sequence application_ref_seq;
revoke all on sequence application_ref_seq from anon, authenticated;
create table membership_applications (
  id uuid primary key default gen_random_uuid(), reference text not null unique,
  channel text not null check (channel in ('online','office')),
  status text not null default 'Submitted' check (status in ('Submitted','Verified','Approved','Rejected')),
  full_name text not null check (length(full_name) between 2 and 80), relative_name text, gender text, date_of_birth date not null,
  mobile text not null check (mobile ~ '^\d{10}$'), email text, address text not null check (length(address) between 5 and 300),
  employee_id text not null check (employee_id ~ '^[A-Z0-9][A-Z0-9/-]{1,19}$'), general_no text, rank text, unit text, joined_service date,
  submitted_at timestamptz not null default now(), recorded_by uuid references user_profiles,
  verified_by uuid references user_profiles, verified_at timestamptz, verification jsonb, verification_note text,
  decided_by uuid references user_profiles, decided_at timestamptz, decision_note text, member_id uuid unique references members,
  check (status not in ('Verified','Approved') or (verified_by is not null and verified_at is not null)),
  check (status <> 'Approved' or (member_id is not null and decided_by is not null and decided_by <> verified_by and decided_by is distinct from recorded_by)));
create unique index one_open_application on membership_applications (employee_id) where status in ('Submitted','Verified');
create table application_documents (id uuid primary key default gen_random_uuid(), application_id uuid not null references membership_applications,
  file_id uuid not null unique references files, kind text not null check (kind in ('signed-form','identity','service-proof','other')), added_at timestamptz not null default now());
alter table membership_applications enable row level security;
alter table application_documents enable row level security;
revoke all on membership_applications, application_documents from anon, authenticated;
insert into app_settings values ('online_applications', 'false') on conflict do nothing;

-- Application scans are personal documents: website editors must not read them.
create function app.is_application_file(p_file uuid) returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from application_documents where file_id = p_file) $$;
revoke execute on function app.is_application_file(uuid) from public;
grant execute on function app.is_application_file(uuid) to anon, authenticated;
drop policy admin_content_read on files;
create policy admin_content_read on files for select to authenticated using (owner_member is null and
  (uploaded_by = auth.uid() or (bucket = 'public-content' and (app.has_perm('content.edit') or app.has_perm('content.publish')))));
create policy application_read on files for select to authenticated using (app.has_perm('members.read') and app.is_application_file(id));

create function app.new_application(p jsonb, p_channel text, p_by uuid) returns text language plpgsql security definer set search_path = public as $$
declare code text := upper(btrim(coalesce(p->>'employeeId',''))); ref text; dob date := nullif(p->>'dob','')::date;
begin
  if length(btrim(coalesce(p->>'name',''))) < 2 or dob is null or coalesce(p->>'mobile','') !~ '^\d{10}$' or length(btrim(coalesce(p->>'address',''))) < 5 or code !~ '^[A-Z0-9][A-Z0-9/-]{1,19}$' then
    perform app.fail('Enter your name, date of birth, 10 digit mobile, address and employee code.'); end if;
  if dob > current_date - interval '18 years' then perform app.fail('The applicant must be at least 18 years old.'); end if;
  ref := 'APP-' || to_char(current_date,'YYYY') || '-' || lpad(nextval('application_ref_seq')::text, 5, '0');
  -- A duplicate gets a reference like any other, so the form cannot be used to find out who is already a member or applicant.
  if p_channel = 'online' and (exists (select 1 from member_service_details where employee_id = code) or exists (select 1 from membership_applications where employee_id = code and status in ('Submitted','Verified'))) then
    return ref; end if;
  if exists (select 1 from member_service_details where employee_id = code) then perform app.fail('A member with this employee code already exists.'); end if;
  if exists (select 1 from membership_applications where employee_id = code and status in ('Submitted','Verified')) then perform app.fail('An application for this employee code is already open.'); end if;
  insert into membership_applications(reference, channel, full_name, relative_name, gender, date_of_birth, mobile, email, address, employee_id, general_no, rank, unit, joined_service, recorded_by)
  values (ref, p_channel, btrim(p->>'name'), nullif(left(p->>'relativeName',80),''), nullif(left(p->>'gender',20),''), dob, p->>'mobile', nullif(left(p->>'email',120),''), btrim(p->>'address'),
    code, nullif(left(p->>'generalNo',40),''), nullif(left(p->>'rank',60),''), nullif(left(p->>'unit',60),''), nullif(p->>'joined','')::date, p_by);
  return ref;
end $$;
revoke execute on function app.new_application(jsonb, text, uuid) from public, anon, authenticated;

-- Online: only the web server may call this, so the per-address limit cannot be skipped with the publishable key.
create function public.application_submit_online(p jsonb, p_source text) returns text language plpgsql security definer set search_path = public as $$
declare n int; ref text;
begin
  if (select value from app_settings where key = 'online_applications') is distinct from 'true'::jsonb then perform app.fail('Online applications are not open. Please apply at the Society office.'); end if;
  delete from auth_throttle where key like 'apply:%' and window_start < now() - interval '1 hour';
  insert into auth_throttle values ('apply:' || p_source, 1, now()) on conflict (key) do update set attempts = auth_throttle.attempts + 1 returning attempts into n;
  if n > 5 then return null; end if;
  ref := app.new_application(p, 'online', null);
  perform app.log('Online membership application received', ref);
  return ref;
end $$;
revoke execute on function public.application_submit_online(jsonb, text) from public, anon, authenticated;
grant execute on function public.application_submit_online(jsonb, text) to service_role;

create function public.application_record(p jsonb) returns text language plpgsql security definer set search_path = public as $$
declare ref text;
begin
  perform app.need('members.write');
  ref := app.new_application(p, 'office', auth.uid());
  perform app.log('Office membership application recorded', ref);
  return ref;
end $$;

create function public.application_attach(p_ref text, p_kind text, p_path text, p_name text, p_mime text, p_size int) returns uuid language plpgsql security definer set search_path = public as $$
declare a membership_applications; f uuid;
begin
  perform app.need('members.write');
  select * into a from membership_applications where reference = p_ref for update;
  if a.id is null or a.status <> 'Submitted' then perform app.fail('Documents can be added only before verification.'); end if;
  if p_path not like 'applications/' || a.id || '/%' or p_path like '%..%' then perform app.fail('Invalid file path.'); end if;
  insert into files(bucket, path, name, mime, size, uploaded_by) values ('member-documents', p_path, p_name, p_mime, p_size, auth.uid()) returning id into f;
  insert into application_documents(application_id, file_id, kind) values (a.id, f, p_kind);
  perform app.log('Application document added', p_ref);
  return f;
end $$;

-- Physical verification at the office: every item must be confirmed and the signed form must be on file.
create function public.application_verify(p_ref text, p_checks jsonb, p_note text) returns void language plpgsql security definer set search_path = public as $$
declare a membership_applications;
begin
  perform app.need('members.write');
  select * into a from membership_applications where reference = p_ref for update;
  if a.id is null or a.status <> 'Submitted' then perform app.fail('This application is not awaiting verification.'); end if;
  if not exists (select 1 from application_documents where application_id = a.id and kind = 'signed-form') then perform app.fail('Upload the signed application form first.'); end if;
  if not coalesce((p_checks->>'present')::boolean and (p_checks->>'identity')::boolean and (p_checks->>'service')::boolean and (p_checks->>'signature')::boolean, false) then
    perform app.fail('Confirm every verification item. The applicant must attend the office with original documents.'); end if;
  if length(btrim(coalesce(p_note,''))) < 5 then perform app.fail('Record which original documents were seen.'); end if;
  update membership_applications set status = 'Verified', verified_by = auth.uid(), verified_at = now(), verification = p_checks, verification_note = left(p_note, 500) where id = a.id;
  perform app.log('Physical verification recorded', p_ref);
end $$;

create function public.application_decide(p_ref text, p_action text, p_note text, p_society_no text default null) returns uuid language plpgsql security definer set search_path = public as $$
declare a membership_applications; m uuid; no_ text := upper(btrim(coalesce(p_society_no,'')));
begin
  perform app.need('members.approve');
  select * into a from membership_applications where reference = p_ref for update;
  if a.id is null or a.status not in ('Submitted','Verified') then perform app.fail('This application has already been decided.'); end if;
  if p_action = 'reject' then
    if length(btrim(coalesce(p_note,''))) < 5 then perform app.fail('Give the reason for rejecting.'); end if;
    update membership_applications set status = 'Rejected', decided_by = auth.uid(), decided_at = now(), decision_note = left(p_note, 500) where id = a.id;
    perform app.log('Membership application rejected', p_ref); return null;
  elsif p_action = 'return' then
    if length(btrim(coalesce(p_note,''))) < 5 then perform app.fail('Say what has to be checked again.'); end if;
    update membership_applications set status = 'Submitted', verified_by = null, verified_at = null, verification = null, verification_note = null, decision_note = left(p_note, 500) where id = a.id;
    perform app.log('Membership application returned for verification', p_ref); return null;
  elsif p_action <> 'approve' then perform app.fail('Unknown action.'); end if;
  if a.status <> 'Verified' then perform app.fail('Physical verification at the office is required before approval.'); end if;
  if a.verified_by = auth.uid() or a.recorded_by = auth.uid() then perform app.fail('Maker-checker: a different officer must approve.'); end if;
  if no_ !~ '^[A-Z0-9-]{3,20}$' then perform app.fail('Enter the new society number.'); end if;
  if exists (select 1 from members where society_no = no_ or mobile = a.mobile) then perform app.fail('A member with this society number or mobile already exists.'); end if;
  if exists (select 1 from member_service_details where employee_id = a.employee_id) then perform app.fail('A member with this employee code already exists.'); end if;
  insert into members(society_no, full_name, relative_name, gender, date_of_birth, mobile, email, address, admission_date, status, created_by)
    values (no_, a.full_name, a.relative_name, a.gender, a.date_of_birth, a.mobile, a.email, a.address, current_date, 'Active', a.recorded_by) returning id into m;
  insert into member_service_details(member_id, employee_id, general_no, rank, unit, posting, joined_service, service_status)
    values (m, a.employee_id, a.general_no, a.rank, a.unit, a.unit, a.joined_service, 'Serving');
  update files set owner_member = m where id in (select file_id from application_documents where application_id = a.id);
  update membership_applications set status = 'Approved', member_id = m, decided_by = auth.uid(), decided_at = now(), decision_note = nullif(left(p_note, 500),'') where id = a.id;
  insert into record_corrections(member_id, field, old_value, new_value, reason, made_by, made_by_name) values (m, 'status', '', 'Active', 'Membership approved on ' || p_ref, auth.uid(), app.uname());
  perform app.log('Membership approved', p_ref);
  return m;
end $$;

create function app.application_json(a membership_applications) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', a.id, 'ref', a.reference, 'channel', a.channel, 'status', a.status, 'name', a.full_name, 'relativeName', a.relative_name, 'gender', a.gender, 'dob', a.date_of_birth,
    'mobile', a.mobile, 'email', a.email, 'address', a.address, 'employeeId', a.employee_id, 'generalNo', a.general_no, 'rank', a.rank, 'unit', a.unit, 'joined', a.joined_service,
    'submitted', a.submitted_at::date, 'verifiedBy', (select display_name from user_profiles where id = a.verified_by), 'verifiedAt', a.verified_at::date, 'verificationNote', a.verification_note,
    'decidedBy', (select display_name from user_profiles where id = a.decided_by), 'decisionNote', a.decision_note, 'memberId', a.member_id,
    'canDecide', a.verified_by is distinct from auth.uid() and a.recorded_by is distinct from auth.uid(),
    'documents', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'name', f.name, 'kind', d.kind) order by d.added_at) from application_documents d join files f on f.id = d.file_id where d.application_id = a.id), '[]')) $$;
revoke execute on function app.application_json(membership_applications) from public, anon, authenticated;

create function public.admin_applications(p_status text default '', p_ref text default '') returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform app.need('members.read');
  return coalesce((select jsonb_agg(app.application_json(a) order by a.submitted_at desc) from
    (select * from membership_applications where (p_status = '' or status = p_status) and (p_ref = '' or reference = p_ref) order by submitted_at desc limit 200) a), '[]');
end $$;
create function public.admin_application_setting(p_open boolean) returns void language plpgsql security definer set search_path = public as $$
begin
  perform app.need('settings.manage');
  update app_settings set value = to_jsonb(p_open) where key = 'online_applications';
  perform app.log('Online applications ' || case when p_open then 'opened' else 'closed' end, 'settings');
end $$;

-- A new member can now only be created through a verified application or the two-officer import.
revoke execute on function public.admin_add_member(jsonb), public.admin_approve_member(uuid) from authenticated;

-- ---------- Transaction history ----------
create function public.member_history(p_member uuid default null, p_from date default null, p_to date default null) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare who uuid := app.member_id();
begin
  if not (who is not null and not app.is_admin()) then perform app.need('financial.read'); who := p_member; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('date', t.d, 'source', t.source, 'account', t.account, 'detail', t.detail, 'amount', t.amount, 'ref', t.ref) order by t.d desc, t.source, t.n desc) from (
    select e.entry_date d, 'Savings' source, ty.name account, e.narration || ' (' || e.kind || ')' detail, e.amount_paise amount, e.source_ref ref, e.id n
      from ledger_entries e join financial_accounts fa on fa.id = e.account_id join account_types ty on ty.code = fa.account_type where e.member_id = who
    union all
    select x.txn_date, 'Loan repayment', l.reference, 'Principal ' || to_char(x.principal_paise / 100.0, 'FM99999999990.00') || ', interest ' || to_char(x.interest_paise / 100.0, 'FM99999999990.00'),
      x.principal_paise + x.interest_paise, x.source_ref, x.id from loan_transactions x join loan_accounts l on l.id = x.loan_id where x.member_id = who
    union all
    select r.recovered_on, 'Salary recovery', to_char(md.demand_month, 'Mon YYYY'), 'Recovered against monthly demand', r.amount_paise, r.source_ref, r.id
      from recovery_transactions r join monthly_demands md on md.id = r.demand_id where r.member_id = who
  ) t where (p_from is null or t.d >= p_from) and (p_to is null or t.d <= p_to)), '[]');
end $$;

-- ---------- Inward and outward registers ----------
alter table correspondence add column mode text, add column their_reference text, add column handled_by text, add column remarks text,
  add column created_by uuid references user_profiles, add column created_at timestamptz not null default now(), add column cancelled_at timestamptz, add column cancelled_by uuid references user_profiles, add column cancel_reason text;
create table register_counters (direction text not null, year int not null, last int not null, primary key (direction, year));
alter table register_counters enable row level security;
revoke all on register_counters from anon, authenticated;
revoke execute on function public.add_correspondence(text, text, text) from authenticated;

-- Numbers run per register and per year without gaps: the counter rolls back with a failed entry. Entries are never edited or deleted.
create function public.register_add(p jsonb) returns text language plpgsql security definer set search_path = public as $$
declare dir text := p->>'direction'; on_ date := coalesce(nullif(p->>'date','')::date, current_date); n int; ref text;
begin
  perform app.need('correspondence');
  if dir not in ('Inward','Outward') or length(btrim(coalesce(p->>'party',''))) < 2 or length(btrim(coalesce(p->>'subject',''))) < 3 then perform app.fail('Enter the register, the sender or recipient, and the subject.'); end if;
  if on_ > current_date then perform app.fail('The date cannot be in the future.'); end if;
  insert into register_counters values (dir, extract(year from on_), 1) on conflict (direction, year) do update set last = register_counters.last + 1 returning last into n;
  ref := case dir when 'Inward' then 'IN' else 'OUT' end || '/' || extract(year from on_)::int || '/' || lpad(n::text, 4, '0');
  insert into correspondence(direction, reference, party, subject, on_date, mode, their_reference, handled_by, remarks, created_by)
    values (dir, ref, left(btrim(p->>'party'),100), left(btrim(p->>'subject'),200), on_, nullif(left(p->>'mode',40),''), nullif(left(p->>'theirReference',80),''), nullif(left(p->>'handledBy',80),''), nullif(left(p->>'remarks',300),''), auth.uid());
  perform app.log('Register entry', ref);
  return ref;
end $$;
create function public.register_cancel(p_ref text, p_reason text) returns void language plpgsql security definer set search_path = public as $$
begin
  perform app.need('correspondence');
  if length(btrim(coalesce(p_reason,''))) < 5 then perform app.fail('Give the reason for cancelling the entry.'); end if;
  update correspondence set cancelled_at = now(), cancelled_by = auth.uid(), cancel_reason = left(p_reason, 200) where reference = p_ref and cancelled_at is null;
  if not found then perform app.fail('That entry cannot be cancelled.'); end if;
  perform app.log('Register entry cancelled', p_ref);
end $$;
create function public.register_list(p_direction text default '', p_from date default null, p_to date default null, p_q text default '') returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform app.need('correspondence');
  return coalesce((select jsonb_agg(to_jsonb(z)) from (select direction, reference, on_date date, party, subject, mode, their_reference, handled_by, remarks, cancel_reason from correspondence
    where (p_direction = '' or direction = p_direction) and (p_from is null or on_date >= p_from) and (p_to is null or on_date <= p_to)
      and (p_q = '' or strpos(lower(reference || ' ' || party || ' ' || subject || ' ' || coalesce(their_reference,'')), lower(p_q)) > 0)
    order by on_date desc, reference desc limit 1000) z), '[]');
end $$;

-- ---------- Event galleries ----------
alter table event_gallery_images add column file_id uuid references files;
create function app.gallery_visibility() returns trigger language plpgsql security definer set search_path = public as $$
begin
  update files set is_public = (new.state = 'Published' and new.audience = 'public') where bucket = 'public-content' and id in (select file_id from event_gallery_images where content_id = new.id);
  return new;
end $$;
revoke execute on function app.gallery_visibility() from public, anon, authenticated;
create trigger gallery_visibility after update of state, audience on content_items for each row execute function app.gallery_visibility();
-- Members may open attachments and photographs of items published to members.
create function app.is_member_content_file(p_file uuid) returns boolean language sql stable security definer set search_path = public as $$
  select app.member_id() is not null and exists (select 1 from content_items c where c.state = 'Published' and (c.expires_on is null or c.expires_on >= current_date)
    and (c.attachment_file = p_file or c.image_file = p_file or exists (select 1 from event_gallery_images g where g.content_id = c.id and g.file_id = p_file))) $$;
revoke execute on function app.is_member_content_file(uuid) from public;
grant execute on function app.is_member_content_file(uuid) to anon, authenticated;
create policy member_content_read on files for select to authenticated using (bucket = 'public-content' and app.is_member_content_file(id));

-- A change to the photographs sends the item back to Draft, so a second officer sees every published picture.
create function public.gallery_change(p_content uuid, p_add uuid default null, p_alt text default '', p_remove uuid default null) returns void language plpgsql security definer set search_path = public as $$
begin
  perform app.need('content.edit');
  if not exists (select 1 from content_items where id = p_content and type = 'activity') then perform app.fail('Photographs can be added to events only.'); end if;
  if p_add is not null then
    if length(btrim(coalesce(p_alt,''))) < 3 then perform app.fail('Describe the photograph.'); end if;
    if (select count(*) from event_gallery_images where content_id = p_content) >= 30 then perform app.fail('An event can hold 30 photographs.'); end if;
    insert into event_gallery_images(content_id, storage_path, alt_text, file_id, sort_order)
      select p_content, f.path, left(btrim(p_alt),150), f.id, (select count(*) from event_gallery_images where content_id = p_content) from files f where f.id = p_add and f.bucket = 'public-content';
    if not found then perform app.fail('Choose a photograph.'); end if;
  elsif p_remove is not null then
    update files set is_public = false where id = p_remove and id in (select file_id from event_gallery_images where content_id = p_content);
    delete from event_gallery_images where content_id = p_content and file_id = p_remove;
  end if;
  perform app.set_public(attachment_file, false), app.set_public(image_file, false) from content_items where id = p_content;
  update content_items set state = 'Draft', author = auth.uid(), approved_by = null where id = p_content;
  perform app.log('Event photographs changed', p_content::text);
end $$;

create function public.event_photos(p_content uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform app.need('content.edit');
  return coalesce((select jsonb_agg(jsonb_build_object('fileId', file_id, 'alt', alt_text) order by sort_order) from event_gallery_images where content_id = p_content and file_id is not null), '[]');
end $$;

-- ---------- Management committee history ----------
alter table management_committees add column photo_file uuid references files, add column author uuid references user_profiles, add column approved_by uuid references user_profiles;
-- The original table could only list current office-bearer profiles. Former members are recorded by name.
alter table committee_memberships drop constraint committee_memberships_pkey;
alter table committee_memberships alter column profile_id drop not null;
alter table committee_memberships add column id uuid not null default gen_random_uuid() primary key, add column member_name text, add column designation text;

create function public.committee_save(p jsonb) returns uuid language plpgsql security definer set search_path = public as $$
declare v uuid := nullif(p->>'id','')::uuid; row_ jsonb; i int := 0; s date := nullif(p->>'startsOn','')::date; e date := nullif(p->>'endsOn','')::date;
begin
  perform app.need('content.edit');
  if length(btrim(coalesce(p->>'name',''))) < 3 or s is null then perform app.fail('Enter the committee name and the start of its tenure.'); end if;
  if e is not null and e < s then perform app.fail('The tenure ends before it starts.'); end if;
  if jsonb_array_length(coalesce(p->'members','[]')) not between 1 and 40 then perform app.fail('List between 1 and 40 committee members.'); end if;
  if v is null then insert into management_committees(name) values (p->>'name') returning id into v;
  elsif not exists (select 1 from management_committees where id = v) then perform app.fail('Committee not found.'); end if;
  perform app.set_public(photo_file, false) from management_committees where id = v;
  update management_committees set name = btrim(p->>'name'), starts_on = s, ends_on = e, is_current = e is null, photo_file = coalesce(nullif(p->>'photoId','')::uuid, photo_file), state = 'Draft', author = auth.uid(), approved_by = null where id = v;
  delete from committee_memberships where committee_id = v;
  for row_ in select value from jsonb_array_elements(p->'members') loop
    if length(btrim(coalesce(row_->>'name',''))) < 2 or length(btrim(coalesce(row_->>'designation',''))) < 2 then perform app.fail('Each line needs a name and a designation.'); end if;
    insert into committee_memberships(committee_id, member_name, designation, sort_order) values (v, left(btrim(row_->>'name'),80), left(btrim(row_->>'designation'),80), i); i := i + 1;
  end loop;
  perform app.log('Committee saved as draft', p->>'name');
  return v;
end $$;
create function public.committee_move(p_id uuid, p_to text) returns void language plpgsql security definer set search_path = public as $$
declare c management_committees; t content_state := p_to::content_state;
begin
  perform app.need(case when t in ('Approved','Published','Archived') then 'content.publish' else 'content.edit' end);
  select * into c from management_committees where id = p_id for update;
  if c.id is null or not app.next_ok(c.state, t) then perform app.fail('That step is not allowed.'); end if;
  if t = 'Approved' and c.author = auth.uid() then perform app.fail('Maker-checker: the author cannot approve their own content.'); end if;
  update management_committees set state = t, approved_by = case when t = 'Approved' then auth.uid() when t = 'Draft' then null else approved_by end where id = p_id;
  perform app.set_public(c.photo_file, t = 'Published');
  perform app.log('Committee ' || p_to, c.name);
end $$;
create function app.committees(p_all boolean) returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'startsOn', c.starts_on, 'endsOn', c.ends_on, 'photoId', c.photo_file, 'state', c.state, 'author', case when p_all then c.author end,
    'members', coalesce((select jsonb_agg(jsonb_build_object('name', m.member_name, 'designation', m.designation) order by m.sort_order) from committee_memberships m where m.committee_id = c.id and m.member_name is not null), '[]')) order by c.starts_on desc), '[]')
  from management_committees c where p_all or c.state = 'Published' $$;
revoke execute on function app.committees(boolean) from public, anon, authenticated;
create function public.admin_committees() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not (app.has_perm('content.edit') or app.has_perm('content.publish')) then perform app.need('content.edit'); end if;
  return app.committees(true);
end $$;

-- ---------- Public extras: published committees and event photographs, and whether online applications are open ----------
create function public.public_extras() returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('applicationsOpen', coalesce((select value = 'true'::jsonb from app_settings where key = 'online_applications'), false),
    'committees', app.committees(false),
    'photos', coalesce((select jsonb_agg(jsonb_build_object('contentId', g.content_id, 'fileId', g.file_id, 'alt', g.alt_text) order by c.publish_date desc, g.sort_order)
      from event_gallery_images g join content_items c on c.id = g.content_id
      where c.state = 'Published' and g.file_id is not null and (c.expires_on is null or c.expires_on >= current_date) and (c.audience = 'public' or app.member_id() is not null)), '[]')) $$;

-- ---------- Grants ----------
do $$ declare f text; begin
  foreach f in array array['application_record(jsonb)','application_attach(text,text,text,text,text,int)','application_verify(text,jsonb,text)','application_decide(text,text,text,text)',
    'admin_applications(text,text)','admin_application_setting(boolean)','member_history(uuid,date,date)','register_add(jsonb)','register_cancel(text,text)','register_list(text,date,date,text)',
    'gallery_change(uuid,uuid,text,uuid)','event_photos(uuid)','committee_save(jsonb)','committee_move(uuid,text)','admin_committees()','public_extras()'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
grant execute on function public.public_extras() to anon;

-- New Supabase projects grant nothing by default. scripts/create-admin.mjs writes these two tables with the server key.
grant select, insert on user_profiles, user_roles to service_role;
