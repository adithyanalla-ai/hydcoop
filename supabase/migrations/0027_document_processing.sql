-- Scanned documents lead to proposed records: vouchers, claims, loan applications and nominations.
-- Additive. A document never posts, sanctions or approves anything by itself.

insert into role_permissions select r.name, x.p from (values ('accounts','documents.read'), ('accounts','documents.process')) x(r, p)
  join roles r on r.name = x.r::app_role on conflict do nothing;

alter table digi_documents add column record_ref text, add column ocr_attempts int not null default 0, add column ocr_error text;
alter table vouchers add column document_id uuid references digi_documents;
-- One live voucher per document.
create unique index one_voucher_per_document on vouchers (document_id) where document_id is not null and status in ('Pending approval','Posted');

insert into document_templates(category, title, route, fields) values
  ('recovery-statement', 'Monthly recovery statement', '/admin/posting', '[{"key":"sourceRef","label":"Statement reference","aliases":["statement reference","reference number","reference no","reference"]},{"key":"date","label":"Statement date","type":"date","aliases":["statement date","date"]},{"key":"total","label":"Statement total","aliases":["grand total","total amount"]}]'),
  ('financial', 'Financial voucher or statement', '/admin/posting', '[{"key":"sourceRef","label":"Document reference","aliases":["voucher number","receipt number","reference number","reference"]},{"key":"date","label":"Document date","type":"date","aliases":["voucher date","date"]},{"key":"total","label":"Document total","aliases":["grand total","total amount"]}]')
on conflict (category) do nothing;

-- Extra fields, only on templates nobody has edited.
update document_templates set fields = fields || '[{"key":"scheme","label":"Loan scheme","aliases":["loan scheme","type of loan"]},{"key":"amount","label":"Amount requested","aliases":["amount requested","loan amount"]},{"key":"months","label":"Instalments","aliases":["number of instalments","instalments","months"]},{"key":"purpose","label":"Purpose","aliases":["purpose of loan","purpose"]},{"key":"surety1","label":"Surety 1 society number","aliases":["surety 1 society number","surety 1"]},{"key":"surety2","label":"Surety 2 society number","aliases":["surety 2 society number","surety 2"]}]'::jsonb
  where category = 'loan' and updated_by is null and not fields @> '[{"key":"scheme"}]';
update document_templates set fields = fields || (select jsonb_agg(f) from generate_series(1,4) i, lateral (values
    (jsonb_build_object('key', 'nominee' || i || 'Name', 'label', 'Nominee ' || i || ' name', 'aliases', jsonb_build_array('nominee ' || i || ' name'))),
    (jsonb_build_object('key', 'nominee' || i || 'Relation', 'label', 'Nominee ' || i || ' relationship', 'aliases', jsonb_build_array('nominee ' || i || ' relationship', 'nominee ' || i || ' relation'))),
    (jsonb_build_object('key', 'nominee' || i || 'Dob', 'label', 'Nominee ' || i || ' date of birth', 'type', 'date', 'aliases', jsonb_build_array('nominee ' || i || ' date of birth'))),
    (jsonb_build_object('key', 'nominee' || i || 'Share', 'label', 'Nominee ' || i || ' percentage', 'type', 'percent', 'aliases', jsonb_build_array('nominee ' || i || ' percentage', 'nominee ' || i || ' share')))) v(f))
  where category = 'nominee' and updated_by is null and not fields @> '[{"key":"nominee1Name"}]';
update document_templates set fields = fields || '[{"key":"details","label":"Details of the request","aliases":["details of claim","details","particulars"]},{"key":"amount","label":"Amount requested","aliases":["amount requested","amount claimed"]}]'::jsonb
  where category in ('welfare','scholarship','retirement') and updated_by is null and not fields @> '[{"key":"details"}]';

create function app.count_reading() returns trigger language plpgsql set search_path = public as $$
begin
  new.ocr_attempts := old.ocr_attempts + 1;
  if new.ocr_status = 'Done' then new.ocr_error := null; end if;
  return new;
end $$;
create trigger digi_reading before update of ocr_status on digi_documents for each row execute function app.count_reading();

create function public.digi_ocr_error(p_ref text, p_error text) returns void language plpgsql security definer set search_path = public as $$
declare d digi_documents := app.digi_open(p_ref);
begin
  update digi_documents set ocr_error = left(p_error, 200) where id = d.id;
end $$;

alter function public.digi_get(text) set schema app;
revoke execute on function app.digi_get(text) from public, anon, authenticated;
create function public.digi_get(p_ref text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare base jsonb := app.digi_get(p_ref); d digi_documents;
begin
  if base is null then return null; end if;
  select * into d from digi_documents where reference = p_ref;
  return base || jsonb_build_object('recordRef', d.record_ref, 'ocrError', d.ocr_error, 'ocrAttempts', d.ocr_attempts,
    'vouchers', coalesce((select jsonb_agg(jsonb_build_object('id', v.id, 'reference', v.reference, 'status', v.status) order by v.prepared_at) from vouchers v where v.document_id = d.id), '[]'));
end $$;

-- The ordinary voucher checks apply in full; this only ties the voucher to its source document.
create function public.digi_voucher_prepare(p_ref text, p_doc jsonb, p_dry_run boolean default false) returns jsonb language plpgsql security definer set search_path = public as $$
declare d digi_documents; other text; r jsonb;
begin
  perform app.need('finance.prepare'); perform app.need('documents.read');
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

-- A reviewed form becomes an ordinary record that still goes through its own verification and approval.
create function public.digi_to_record(p_ref text) returns text language plpgsql security definer set search_path = public as $$
declare d digi_documents := app.digi_open(p_ref); mem members; s loan_schemes; amt bigint; months int; g text[]; ref text; a uuid; raw text;
begin
  if d.status <> 'Review' then perform app.fail('Review and save the fields first.'); end if;
  if d.member_id is null then perform app.fail('Enter the member''s society number.'); end if;
  if not exists (select 1 from digi_files where document_id = d.id and kind = 'page' and superseded_at is null) then perform app.fail('Upload the form first.'); end if;
  select * into mem from members where id = d.member_id;
  raw := replace(replace(coalesce(d.fields->>'amount',''), ',', ''), '₹', '');
  if btrim(raw) <> '' then
    if btrim(raw) !~ '^[0-9]{1,12}(\.[0-9]{1,2})?$' then perform app.fail('The amount is not readable. Correct it first.'); end if;
    amt := round(btrim(raw)::numeric * 100);
  end if;
  if d.category in ('welfare','scholarship','retirement') then
    ref := public.claim_submit(d.category, coalesce(nullif(btrim(d.fields->>'details'),''), nullif(btrim(d.fields->>'subject'),''), ''), amt, mem.society_no);
  elsif d.category = 'nominee' then
    perform public.nomination_propose(mem.id, app.nominees_from(d.fields), 'From scanned form ' || d.reference);
    ref := 'Nomination for ' || mem.society_no;
  elsif d.category = 'loan' then
    perform app.need('loans.process');
    select * into s from loan_schemes where lower(name) = lower(btrim(coalesce(d.fields->>'scheme',''))) and active;
    if not found then perform app.fail('Enter the loan scheme exactly as it is named.'); end if;
    months := case when coalesce(d.fields->>'months','') ~ '^[0-9]{1,3}$' then (d.fields->>'months')::int end;
    if amt is null or months is null then perform app.fail('Enter the amount and number of instalments.'); end if;
    if amt < 100000 or amt > s.max_amount_paise or months < 1 or months > s.max_months then perform app.fail('Amount or tenure is outside the scheme limits.'); end if;
    if length(btrim(coalesce(d.fields->>'purpose',''))) < 3 then perform app.fail('Enter the purpose of the loan.'); end if;
    g := array(select upper(btrim(x)) from unnest(array[d.fields->>'surety1', d.fields->>'surety2']) x where btrim(coalesce(x,'')) <> '');
    if cardinality(g) <> s.surety_count or (select count(distinct x) from unnest(g) x) <> s.surety_count
       or (select count(*) from members where society_no = any(g) and status = 'Active' and id <> mem.id) <> s.surety_count then perform app.fail('The surety society numbers could not be verified.'); end if;
    ref := 'LA-' || to_char(now(),'YYYY') || '-' || lpad(nextval('grievance_ref_seq')::text, 5, '0');
    insert into loan_applications(reference, member_id, scheme_id, amount_paise, months, purpose, stage, sureties, files)
      values (ref, mem.id, s.id, amt, months, btrim(d.fields->>'purpose'), 'Submitted', g, '{}') returning id into a;
    insert into loan_application_history(application_id, member_id, stage, actor, actor_name) values (a, mem.id, 'Submitted', auth.uid(), app.uname());
    perform app.log('Loan application recorded from a document', ref);
  else
    perform app.fail('No record is created from this kind of document.');
  end if;
  update digi_documents set status = 'Routed', record_ref = ref, submitted_by = auth.uid() where id = d.id;
  perform app.digi_log(d.id, 'Record created', jsonb_build_object('note', ref));
  return ref;
end $$;

do $$ declare f text; begin
  foreach f in array array['digi_get(text)','digi_ocr_error(text,text)','digi_voucher_prepare(text,jsonb,boolean)','digi_to_record(text)'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
revoke execute on function app.count_reading() from public, anon, authenticated;
