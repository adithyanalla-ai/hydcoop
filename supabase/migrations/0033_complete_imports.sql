-- Completes the import types that were only checked. Money is never written by an import itself: payments and
-- recoveries become vouchers, and opening balances become a journal, each approved by another officer through the
-- ordinary engine. Earlier transactions are kept as a record that does not change any balance.
alter table import_batches drop constraint if exists import_batches_status_check;
do $$ declare c text; begin
  for c in select conname from pg_constraint where conrelid = 'public.import_batches'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%Mapping%' loop
    execute format('alter table import_batches drop constraint %I', c); end loop;
end $$;
alter table import_batches add constraint import_batches_status_check check (status in ('Mapping','Staged','Accepted','Discarded','Submitted'));

create or replace function app.import_checking_only(p_kind text) returns boolean language sql immutable set search_path = public as $$ select false $$;

create table historical_transactions (
  id bigint generated always as identity primary key, member_id uuid not null references members, account_type text not null references account_types, txn_date date not null,
  amount_paise bigint not null check (amount_paise <> 0), reference text not null unique, batch_id uuid not null references import_batches, added_at timestamptz not null default now());
create index on historical_transactions (member_id, txn_date);
alter table historical_transactions enable row level security; revoke all on historical_transactions from public, anon, authenticated;
create trigger fixed before update or delete on historical_transactions for each row execute function app.forbid_change();

create table document_references (
  id uuid primary key default gen_random_uuid(), member_id uuid not null references members, file_name text not null check (length(file_name) between 3 and 80),
  document_type text not null check (document_type in ('Photograph','Identity proof','Service proof','Application form','Other')),
  file_id uuid references files, batch_id uuid not null references import_batches, attached_by uuid references user_profiles, attached_at timestamptz, unique (member_id, file_name));
alter table document_references enable row level security; revoke all on document_references from public, anon, authenticated;
create trigger no_delete before delete on document_references for each row execute function app.forbid_change();

create function public.history_records(p_member uuid default null) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare who uuid := case when app.is_admin() then p_member else app.member_id() end;
begin
  if app.is_admin() then perform app.need('financial.read'); end if;
  return coalesce((select jsonb_agg(jsonb_build_object('date', txn_date, 'account', t.name, 'amount', h.amount_paise, 'reference', h.reference) order by txn_date desc, h.id desc)
    from historical_transactions h join account_types t on t.code = h.account_type where h.member_id = who), '[]');
end $$;

-- A recovery row can become a voucher only when it pays that month's demand exactly and every part of the demand has
-- a ledger component. Anything else needs a person to allocate it: no allocation order is assumed.
create function app.recovery_lines(p_member uuid, p_month date, p_amount bigint, p_problem out text, p_lines out jsonb) language plpgsql stable security definer set search_path = public as $$
declare d monthly_demands; loan text; n int;
begin
  p_lines := '[]';
  select * into d from monthly_demands where member_id = p_member and demand_month = p_month;
  if d.id is null then p_problem := 'No monthly demand exists for that month'; return; end if;
  if exists (select 1 from recovery_transactions where demand_id = d.id) then p_problem := 'A recovery is already recorded for that month'; return; end if;
  if p_amount <> d.total_paise then p_problem := 'The amount differs from the demand; prepare this one by hand'; return; end if;
  if d.entrance_paise + d.surety_recovery_paise + d.other_paise > 0 then p_problem := 'The demand has parts with no account; prepare this one by hand'; return; end if;
  if d.loan_principal_paise + d.loan_interest_paise > 0 then
    select count(*), min(reference) into n, loan from loan_accounts where member_id = p_member and closed_on is null and cancelled_on is null;
    if n <> 1 then p_problem := 'The loan part cannot be assigned to one loan; prepare this one by hand'; return; end if;
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('component', c, 'amount', a::text) || case when c like 'loan%' then jsonb_build_object('loanRef', loan) else '{}' end), '[]') into p_lines
    from (values ('share', d.share_paise), ('thrift', d.thrift_paise), ('voluntary', d.voluntary_paise), ('mbf', d.mbf_paise), ('loan_principal', d.loan_principal_paise), ('loan_interest', d.loan_interest_paise)) x(c, a) where a > 0;
end $$;
revoke execute on function app.recovery_lines(uuid, date, bigint) from public, anon, authenticated;

alter function public.import_stage(uuid, jsonb, jsonb) rename to import_stage_checks;
alter function public.import_stage_checks(uuid, jsonb, jsonb) set schema app;
revoke execute on function app.import_stage_checks(uuid, jsonb, jsonb) from public, anon, authenticated;
create function public.import_stage(p_batch uuid, p_mapping jsonb, p_records jsonb) returns void language plpgsql security definer set search_path = public as $$
declare b import_batches; r import_records; d jsonb; m uuid; e text; errs text[];
begin
  select * into b from import_batches where id = p_batch;
  if b.kind = 'documents' then perform app.need('members.private'); end if;
  perform app.import_stage_checks(p_batch, p_mapping, p_records);
  select * into b from import_batches where id = p_batch;
  if b.kind not in ('recoveries','payments','history','schedules','documents') then return; end if;
  for r in select * from import_records where batch_id = b.id order by line loop
    d := r.raw; errs := '{}'; e := null;
    select id into m from members where society_no = d->>'societyNo';
    if m is null then continue; end if;
    if b.kind = 'recoveries' and d ? 'month' and d ? 'amount' then
      select p_problem into e from app.recovery_lines(m, ((d->>'month') || '-01')::date, (d->>'amount')::bigint);
      if (d->>'date')::date > app.today_ist() then errs := errs || 'The date is in the future'::text; end if;
      if (select count(*) from import_records x where x.batch_id = b.id and x.raw->>'societyNo' = d->>'societyNo' and x.raw->>'month' = d->>'month') > 1 then errs := errs || 'Give one row per member and month'::text; end if;
    elsif b.kind = 'payments' then
      if exists (select 1 from vouchers v join benefit_claims c on c.id = v.claim_id where c.reference = d->>'claimRef' and v.status in ('Pending approval','Posted')) then e := 'A payment is already recorded for this claim'; end if;
      if exists (select 1 from vouchers where kind = 'benefit_payment' and upper(btrim(source_ref)) = upper(d->>'reference') and status <> 'Rejected') then errs := errs || 'That payment reference has already been used'::text; end if;
      if (d->>'date')::date > app.today_ist() then errs := errs || 'The date is in the future'::text; end if;
    elsif b.kind = 'history' then
      if (d->>'date')::date > app.today_ist() then errs := errs || 'The date is in the future'::text; end if;
      if d->>'amount' = '0' then errs := errs || 'Amount must be above zero'::text; end if;
    elsif b.kind = 'schedules' then
      select 'This loan already has a schedule' into e from loan_accounts l join repayment_schedules s on s.loan_id = l.id where l.reference = d->>'loanRef' limit 1;
      if e is null and exists (select 1 from loan_accounts l where l.reference = d->>'loanRef' and l.sanctioned_paise <> (select sum((x.raw->>'principal')::bigint) from import_records x where x.batch_id = b.id and x.raw->>'loanRef' = d->>'loanRef')) then
        e := 'The principal of all instalments must add up to the sanctioned amount'; end if;
      if exists (select 1 from (select count(*) c, min((raw->>'instalment')::int) lo, max((raw->>'instalment')::int) hi from import_records where batch_id = b.id and raw->>'loanRef' = d->>'loanRef') q where lo <> 1 or hi <> c) then
        errs := errs || 'Instalments must be numbered from 1 without gaps'::text; end if;
    elsif b.kind = 'documents' then
      if d->>'fileName' !~ '^[A-Za-z0-9][A-Za-z0-9 ._-]{1,75}\.(jpg|jpeg|png|webp|pdf|JPG|JPEG|PNG|PDF)$' then errs := errs || 'File name must end in jpg, png, webp or pdf'::text; end if;
      if d->>'documentType' not in ('Photograph','Identity proof','Service proof','Application form','Other') then errs := errs || 'Type must be Photograph, Identity proof, Service proof, Application form or Other'::text; end if;
      if exists (select 1 from document_references x where x.member_id = m and x.file_name = d->>'fileName') then errs := errs || 'This reference is already recorded'::text; end if;
    end if;
    if e is not null then errs := errs || e; end if;
    if cardinality(errs) > 0 then
      update import_records set errors = errors || errs where id = r.id;
      insert into import_validation_errors(batch_id, line, message) select b.id, r.line, unnest(errs);
    end if;
  end loop;
end $$;

-- The uploader turns accepted rows into vouchers or a journal. Each then needs another officer's approval.
create function public.import_to_entries(p_batch uuid, p_as_of date default current_date) returns int language plpgsql security definer set search_path = public as $$
declare b import_batches; r record; d jsonb; m uuid; x record; res jsonb; n int := 0; c benefit_claims; l jsonb := '[]'; mode text;
begin
  perform app.need('imports.stage'); perform app.need('finance.prepare');
  select * into b from import_batches where id = p_batch and status = 'Staged' for update;
  if not found or b.kind not in ('recoveries','payments','openings') then perform app.fail('This batch cannot be sent for approval.'); end if;
  if b.uploaded_by <> auth.uid() then perform app.fail('The officer who uploaded the file sends it for approval.'); end if;
  if b.kind = 'openings' then
    if exists (select 1 from reconciliation_records where batch_id = b.id) or exists (select 1 from import_records where batch_id = b.id and cardinality(errors) > 0) then
      perform app.fail('Opening balances load only when every row is valid and debits equal credits.'); end if;
    select jsonb_agg(jsonb_build_object('account', raw->>'code', 'debit', coalesce(raw->>'debit','0'), 'credit', coalesce(raw->>'credit','0')) order by line) into l from import_records where batch_id = b.id;
    perform public.journal_prepare(jsonb_build_object('kind','journal','date', p_as_of, 'narration', 'Opening balances from an import file', 'sourceRef', 'IMP-' || left(b.id::text, 8), 'key', 'open-' || b.id, 'lines', l));
    n := jsonb_array_length(l);
  elsif b.kind = 'payments' then
    for r in select * from import_records where batch_id = b.id and cardinality(errors) = 0 order by line loop
      d := r.raw;
      select * into c from benefit_claims where reference = d->>'claimRef';
      mode := case when d->>'mode' in ('Cheque','Cash') then d->>'mode' else 'Bank transfer' end;
      perform public.claim_pay(c.id, (d->>'date')::date, mode, d->>'reference', 'imp-' || left(b.id::text, 8) || '-' || r.line);
      n := n + 1;
    end loop;
  else
    for x in select raw->>'month' as month, raw->>'date' as date from import_records where batch_id = b.id and cardinality(errors) = 0 group by 1, 2 order by 1, 2 loop
      l := '[]';
      for r in select * from import_records where batch_id = b.id and cardinality(errors) = 0 and raw->>'month' = x.month and raw->>'date' = x.date order by line loop
        select id into m from members where society_no = r.raw->>'societyNo';
        l := l || coalesce((select jsonb_agg(e || jsonb_build_object('societyNo', r.raw->>'societyNo')) from jsonb_array_elements((app.recovery_lines(m, (x.month || '-01')::date, (r.raw->>'amount')::bigint)).p_lines) e), '[]');
        n := n + 1;
      end loop;
      res := public.voucher_prepare(jsonb_build_object('kind','salary_recovery','date', x.date, 'month', x.month, 'narration', 'Salary recovery from an import file',
        'sourceRef', 'IMP-' || left(b.id::text, 8) || '-' || x.month || '-' || x.date, 'key', 'imp-' || left(b.id::text, 8) || '-' || x.month || '-' || x.date, 'lines', l));
      if jsonb_array_length(res->'errors') > 0 then perform app.fail(res->'errors'->>0); end if;
    end loop;
  end if;
  if n = 0 then perform app.fail('No valid row to send.'); end if;
  update import_batches set status = 'Submitted' where id = b.id;
  perform app.log('Import sent for approval', b.file_name, jsonb_build_object('rows', n));
  return n;
end $$;

alter function public.import_decide(uuid, boolean, date) rename to import_decide_types;
alter function public.import_decide_types(uuid, boolean, date) set schema app;
revoke execute on function app.import_decide_types(uuid, boolean, date) from public, anon, authenticated;
create function public.import_decide(p_batch uuid, p_accept boolean, p_as_of date default current_date) returns int language plpgsql security definer set search_path = public as $$
declare b import_batches; r import_records; d jsonb; m uuid; n int := 0;
begin
  select * into b from import_batches where id = p_batch;
  if p_accept and b.kind in ('recoveries','payments','openings') then perform app.fail('This file is sent for approval as entries by the officer who uploaded it.'); end if;
  if not p_accept or b.kind is null or b.kind not in ('history','schedules','documents') then return app.import_decide_types(p_batch, p_accept, p_as_of); end if;
  perform app.need('imports.approve');
  if b.kind = 'documents' then perform app.need('members.private'); end if;
  select * into b from import_batches where id = p_batch and status = 'Staged' for update;
  if not found then perform app.fail('Map and validate the file first.'); end if;
  if b.uploaded_by = auth.uid() then perform app.fail('Maker-checker: the uploader cannot authorise this import.'); end if;
  if b.kind = 'schedules' and exists (select 1 from import_records where batch_id = b.id and cardinality(errors) > 0) then perform app.fail('Schedules load only when every row is valid.'); end if;
  for r in select * from import_records where batch_id = b.id and cardinality(errors) = 0 order by line loop
    d := r.raw; select id into m from members where society_no = d->>'societyNo';
    if b.kind = 'history' then
      insert into historical_transactions(member_id, account_type, txn_date, amount_paise, reference, batch_id)
        values (m, lower(d->>'account'), (d->>'date')::date, (d->>'amount')::bigint, d->>'reference', b.id);
    elsif b.kind = 'schedules' then
      insert into repayment_schedules(loan_id, instalment, due_month, principal_paise, interest_paise)
        select id, (d->>'instalment')::int, date_trunc('month', (d->>'date')::date)::date, (d->>'principal')::bigint, (d->>'interest')::bigint from loan_accounts where reference = d->>'loanRef' and member_id = m;
    else
      insert into document_references(member_id, file_name, document_type, batch_id) values (m, d->>'fileName', d->>'documentType', b.id);
    end if;
    n := n + 1;
  end loop;
  update import_batches set status = 'Accepted', approved_by = auth.uid() where id = b.id;
  perform app.log('Import executed', b.file_name, jsonb_build_object('rows', n));
  return n;
end $$;

-- What has happened to the entries a file produced, and the references still waiting for their file.
create function public.import_outcome(p_batch uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare b import_batches; key text;
begin
  if not app.has_perm('imports.approve') then perform app.need('imports.stage'); end if;
  select * into b from import_batches where id = p_batch;
  key := 'imp-' || left(b.id::text, 8) || '-%';
  return jsonb_build_object(
    'vouchers', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'reference', reference, 'status', status, 'total', app.abs_total(id)) order by reference) from vouchers where idempotency_key like key), '[]'),
    'journals', coalesce((select jsonb_agg(jsonb_build_object('reference', reference, 'status', status, 'total', (select sum(debit_paise) from journal_lines l where l.journal_id = j.id))) from journals j where idempotency_key = 'open-' || b.id), '[]'),
    'fileTotal', (select coalesce(sum((raw->>'amount')::bigint),0) from import_records where batch_id = b.id and cardinality(errors) = 0 and b.kind in ('recoveries','payments','history')),
    'loadedTotal', (select coalesce(sum(amount_paise),0) from historical_transactions where batch_id = b.id),
    'references', case when app.has_perm('members.private') then coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'member', x.member_id, 'societyNo', m.society_no, 'name', x.file_name, 'type', x.document_type, 'attached', x.file_id is not null) order by m.society_no, x.file_name)
      from document_references x join members m on m.id = x.member_id where x.batch_id = b.id), '[]') else '[]' end);
end $$;

-- Attaching the file itself. The file must belong to the same member and carry the recorded name.
create function public.document_reference_attach(p_id uuid, p_file uuid) returns void language plpgsql security definer set search_path = public as $$
declare x document_references; f files;
begin
  perform app.need('members.private'); perform app.need('members.write');
  select * into x from document_references where id = p_id for update;
  select * into f from files where id = p_file;
  if x.id is null or x.file_id is not null then perform app.fail('That reference is not waiting for a file.'); end if;
  if f.id is null or f.owner_member is distinct from x.member_id or lower(f.name) <> lower(x.file_name) then raise exception 'Attachment not allowed.' using errcode = '42501'; end if;
  insert into member_documents(member_id, category, title, storage_path) values (x.member_id, x.document_type, x.file_name, f.path);
  if x.document_type = 'Photograph' and f.mime like 'image/%' and not exists (select 1 from member_photographs where member_id = x.member_id and approved and replaced_at is null) then
    insert into member_photographs(member_id, storage_path, approved, file_id) values (x.member_id, f.path, true, f.id);
  end if;
  update document_references set file_id = f.id, attached_by = auth.uid(), attached_at = now() where id = x.id;
  perform app.log('Imported document attached', x.file_name);
end $$;

do $$ declare f text; begin
  foreach f in array array['history_records(uuid)','import_stage(uuid,jsonb,jsonb)','import_to_entries(uuid,date)','import_decide(uuid,boolean,date)','import_outcome(uuid)','document_reference_attach(uuid,uuid)'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
