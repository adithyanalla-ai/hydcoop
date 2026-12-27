-- Further import types. Some load records that then follow their ordinary approval; the rest are checked and
-- reported only, because loading them would need Society decisions about how past money is to be booked.

create function app.import_checking_only(p_kind text) returns boolean language sql immutable set search_path = public as $$
  select p_kind in ('payments','history','schedules','openings','documents') $$;
revoke execute on function app.import_checking_only(text) from public, anon, authenticated;

alter function public.import_create(text, text, jsonb, jsonb) set schema app;
alter function public.import_stage(uuid, jsonb, jsonb) set schema app;
alter function public.import_decide(uuid, boolean, date) rename to import_decide_earlier;
alter function public.import_decide_earlier(uuid, boolean, date) set schema app;
revoke execute on function app.import_create(text, text, jsonb, jsonb), app.import_stage(uuid, jsonb, jsonb), app.import_decide_earlier(uuid, boolean, date) from public, anon, authenticated;

create function public.import_create(p_kind text, p_file text, p_headers jsonb, p_rows jsonb) returns uuid language plpgsql security definer set search_path = public as $$
declare v uuid;
begin
  if p_kind not in ('accounts','claims','payments','history','schedules','openings','documents') then return app.import_create(p_kind, p_file, p_headers, p_rows); end if;
  perform app.need('imports.stage');
  if jsonb_array_length(p_rows) not between 1 and 5000 then perform app.fail('The file needs 1 to 5,000 data rows.'); end if;
  insert into import_batches(kind, file_name, headers, raw, uploaded_by, status) values (p_kind, p_file, p_headers, p_rows, auth.uid(), 'Mapping') returning id into v;
  perform app.log('Import uploaded', p_file);
  return v;
end $$;

create function public.import_stage(p_batch uuid, p_mapping jsonb, p_records jsonb) returns void language plpgsql security definer set search_path = public as $$
declare b import_batches; r jsonb; d jsonb; errs text[]; m members; key text; seen text[] := '{}'; dr bigint; cr bigint;
begin
  perform app.need('imports.stage');
  select * into b from import_batches where id = p_batch;
  if b.kind is null or b.kind not in ('accounts','claims','payments','history','schedules','openings','documents') then
    perform app.import_stage(p_batch, p_mapping, p_records); return;
  end if;
  select * into b from import_batches where id = p_batch and status in ('Mapping','Staged') for update;
  if not found or b.uploaded_by <> auth.uid() then perform app.fail('This batch cannot be mapped.'); end if;
  delete from import_records where batch_id = b.id; delete from import_validation_errors where batch_id = b.id; delete from reconciliation_records where batch_id = b.id;
  for r in select * from jsonb_array_elements(p_records) loop
    d := r->'data'; errs := array(select jsonb_array_elements_text(r->'errors'));
    select * into m from members where society_no = d->>'societyNo';
    if b.kind not in ('accounts','openings') and m.id is null then errs := errs || 'No matching member'::text; end if;
    key := case b.kind when 'accounts' then upper(d->>'code') when 'openings' then upper(d->>'code')
      when 'claims' then concat_ws('|', d->>'societyNo', lower(d->>'type'), d->>'details') when 'payments' then d->>'reference'
      when 'history' then d->>'reference' when 'schedules' then concat_ws('|', d->>'loanRef', d->>'instalment') else concat_ws('|', d->>'societyNo', d->>'fileName') end;
    if key = any(seen) then errs := errs || 'Duplicate row in this file'::text; end if; seen := seen || coalesce(key,'');
    if b.kind = 'accounts' then
      if upper(coalesce(d->>'code','')) !~ '^[A-Z0-9][A-Z0-9.-]{0,19}$' then errs := errs || 'Account code is not valid'::text; end if;
      if exists (select 1 from gl_accounts where code = upper(d->>'code')) then errs := errs || 'Account code already exists (not overwritten)'::text; end if;
      if lower(coalesce(d->>'type','')) not in ('asset','liability','equity','income','expense') then errs := errs || 'Type must be asset, liability, equity, income or expense'::text; end if;
      if lower(coalesce(d->>'money','')) not in ('','cash','bank') or (coalesce(d->>'money','') <> '' and lower(d->>'type') <> 'asset') then errs := errs || 'Cash or bank applies only to an asset account'::text; end if;
      if length(btrim(coalesce(d->>'name',''))) not between 2 and 80 then errs := errs || 'Name needs 2 to 80 characters'::text; end if;
    elsif b.kind = 'claims' then
      if lower(coalesce(d->>'type','')) not in ('welfare','scholarship','family','mbf','retirement') then errs := errs || 'Type must be welfare, scholarship, family, mbf or retirement'::text; end if;
      if length(btrim(coalesce(d->>'details',''))) not between 5 and 1000 then errs := errs || 'Details need 5 to 1,000 characters'::text; end if;
      if d->>'amount' = '0' then errs := errs || 'Amount must be above zero or left empty'::text; end if;
      if exists (select 1 from benefit_claims where member_id = m.id and kind = lower(d->>'type') and details = btrim(d->>'details')) then errs := errs || 'This application is already recorded'::text; end if;
    elsif b.kind = 'payments' then
      if not exists (select 1 from benefit_claims where reference = d->>'claimRef' and member_id = m.id and status in ('Approved','Paid') and sanctioned_paise = (d->>'amount')::bigint) then
        errs := errs || 'No approved claim of this member has this reference and amount'::text; end if;
    elsif b.kind = 'history' then
      if lower(coalesce(d->>'account','')) not in ('share','thrift','voluntary','mbf') then errs := errs || 'Account must be share, thrift, voluntary or mbf'::text; end if;
      if exists (select 1 from ledger_entries where source_ref = d->>'reference') then errs := errs || 'This reference is already recorded'::text; end if;
    elsif b.kind = 'schedules' then
      if not exists (select 1 from loan_accounts where reference = d->>'loanRef' and member_id = m.id) then errs := errs || 'Loan not found for this member'::text; end if;
    elsif b.kind = 'openings' then
      if not exists (select 1 from gl_accounts where code = upper(d->>'code')) then errs := errs || 'Unknown account code'::text; end if;
      if (coalesce((d->>'debit')::bigint,0) > 0) = (coalesce((d->>'credit')::bigint,0) > 0) then errs := errs || 'Give either a debit or a credit'::text; end if;
    end if;
    insert into import_records(batch_id, line, raw, errors) values (b.id, (r->>'line')::int, d, errs);
    insert into import_validation_errors(batch_id, line, message) select b.id, (r->>'line')::int, unnest(errs);
  end loop;
  if b.kind = 'openings' then
    select coalesce(sum((raw->>'debit')::bigint),0), coalesce(sum((raw->>'credit')::bigint),0) into dr, cr from import_records where batch_id = b.id;
    if dr <> cr then insert into reconciliation_records(batch_id, field, ledger_paise, source_paise, resolution) values (b.id, 'Opening balances: debits against credits', dr, cr, 'Debits and credits differ'); end if;
  end if;
  update import_batches set mapping = p_mapping, status = 'Staged' where id = b.id;
  perform app.log('Import validated', b.file_name);
end $$;

create function public.import_decide(p_batch uuid, p_accept boolean, p_as_of date default current_date) returns int language plpgsql security definer set search_path = public as $$
declare b import_batches; r record; d jsonb; c benefit_claims; n int := 0;
begin
  select * into b from import_batches where id = p_batch;
  if not p_accept or b.kind is null or b.kind not in ('accounts','claims','payments','history','schedules','openings','documents') then
    return app.import_decide_earlier(p_batch, p_accept, p_as_of);
  end if;
  perform app.need('imports.approve');
  if app.import_checking_only(b.kind) then perform app.fail('This type is checked and reported only. It is not loaded.'); end if;
  if b.kind = 'accounts' then perform app.need('finance.approve'); end if;
  select * into b from import_batches where id = p_batch and status = 'Staged' for update;
  if not found then perform app.fail('Map and validate the file first.'); end if;
  if b.uploaded_by = auth.uid() then perform app.fail('Maker-checker: the uploader cannot authorise this import.'); end if;
  for r in select * from import_records where batch_id = b.id and cardinality(errors) = 0 order by line loop
    d := r.raw;
    if b.kind = 'accounts' then
      insert into gl_accounts(code, name, type, money, test_only, created_by) values (upper(d->>'code'), btrim(d->>'name'), lower(d->>'type'), nullif(lower(d->>'money'),''), lower(coalesce(d->>'test','yes')) <> 'no', b.uploaded_by);
    else
      -- An application only: verification, approval and payment follow as for any other.
      insert into benefit_claims(kind, member_id, details, requested_paise, submitted_by)
        select lower(d->>'type'), id, btrim(d->>'details'), (d->>'amount')::bigint, b.uploaded_by from members where society_no = d->>'societyNo' returning * into c;
      insert into claim_history(claim_id, status, actor_name, remark) values (c.id, 'Submitted', app.uname(), 'Imported: ' || b.file_name);
    end if;
    n := n + 1;
  end loop;
  update import_batches set status = 'Accepted', approved_by = auth.uid() where id = b.id;
  perform app.log('Import executed', b.file_name, jsonb_build_object('rows', n));
  return n;
end $$;

do $$ declare f text; begin
  foreach f in array array['import_create(text,text,jsonb,jsonb)','import_stage(uuid,jsonb,jsonb)','import_decide(uuid,boolean,date)'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
