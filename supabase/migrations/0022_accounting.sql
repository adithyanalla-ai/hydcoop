-- Double-entry books beside the voucher engine. Nothing is classified in advance: the chart of accounts is empty and
-- a voucher reaches the books only through a mapping that one officer proposed and another approved. Additive.
create table gl_accounts (
  id uuid primary key default gen_random_uuid(), code text not null unique check (code ~ '^[A-Z0-9][A-Z0-9.-]{0,19}$'),
  name text not null check (length(btrim(name)) between 2 and 80), type text not null check (type in ('asset','liability','equity','income','expense')),
  money text check (money in ('cash','bank')), active boolean not null default true, test_only boolean not null default true,
  created_by uuid not null references user_profiles, created_at timestamptz not null default now(), check (money is null or type = 'asset'));
create table gl_mappings (
  id uuid primary key default gen_random_uuid(), kind text not null check (kind in ('contribution','withdrawal','adjustment','salary_recovery','loan_repayment','loan_disbursement','benefit_payment')),
  component text not null check (component in ('share','thrift','voluntary','mbf','loan_principal','loan_interest','benefit')),
  debit_id uuid not null references gl_accounts, credit_id uuid not null references gl_accounts, effective_from date not null,
  status text not null default 'Draft' check (status in ('Draft','Approved','Retired')),
  proposed_by uuid not null references user_profiles, approved_by uuid references user_profiles, decided_at timestamptz,
  check (debit_id <> credit_id), check (status <> 'Approved' or (approved_by is not null and approved_by <> proposed_by)));
create unique index one_mapping on gl_mappings (kind, component, effective_from) where status = 'Approved';
create sequence journal_numbers;
create table journals (
  id uuid primary key default gen_random_uuid(), reference text not null unique default 'JV-' || lpad(nextval('public.journal_numbers')::text, 6, '0'),
  kind text not null check (kind in ('receipt','payment','contra','adjustment','journal','voucher','closing','reversal')),
  entry_date date not null, narration text not null check (length(btrim(narration)) between 3 and 200), source_ref text,
  voucher_id uuid unique references vouchers, reverses_id uuid references journals,
  status text not null default 'Pending approval' check (status in ('Pending approval','Posted','Rejected')),
  idempotency_key text unique, prepared_by uuid not null references user_profiles, prepared_at timestamptz not null default now(),
  decided_by uuid references user_profiles, decided_at timestamptz, decision_reason text);
create unique index one_journal_reversal on journals (reverses_id) where status <> 'Rejected';
create table journal_lines (
  journal_id uuid not null references journals, line int not null, account_id uuid not null references gl_accounts,
  debit_paise bigint not null default 0 check (debit_paise >= 0), credit_paise bigint not null default 0 check (credit_paise >= 0),
  primary key (journal_id, line), check ((debit_paise > 0) <> (credit_paise > 0)));
create index on journal_lines (account_id);
alter table gl_accounts enable row level security; alter table gl_mappings enable row level security;
alter table journals enable row level security; alter table journal_lines enable row level security;
revoke all on gl_accounts, gl_mappings, journals, journal_lines from public, anon, authenticated;
revoke all on sequence journal_numbers from public, anon, authenticated;
create trigger no_delete before delete on journals for each row execute function app.forbid_change();
create trigger fixed before update or delete on journal_lines for each row execute function app.forbid_change();

-- A journal becomes Posted only when it balances and its month is open.
create function app.journal_check() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'Posted' and (tg_op = 'INSERT' or old.status <> 'Posted') then
    if exists (select 1 from accounting_periods where month = date_trunc('month', new.entry_date)::date and locked) then
      raise exception 'The accounting period % is locked.', to_char(new.entry_date, 'Mon YYYY') using errcode = 'P0001'; end if;
    if (select coalesce(sum(debit_paise),0) <> coalesce(sum(credit_paise),0) or count(*) < 2 from journal_lines where journal_id = new.id) then
      raise exception 'Total debits must equal total credits.' using errcode = 'P0001'; end if;
  elsif tg_op = 'UPDATE' and old.status = 'Posted' then
    raise exception 'A posted journal cannot be changed. Reverse it instead.' using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke execute on function app.journal_check() from public, anon, authenticated;
-- Deferred so that the lines can be written after their header within one transaction.
create constraint trigger balanced after insert or update on journals deferrable initially deferred for each row execute function app.journal_check();

-- Write the journal for a posted voucher. Returns false, writing nothing, if any line has no approved mapping.
create function app.journal_voucher(p_voucher uuid) returns boolean language plpgsql security definer set search_path = public as $$
declare v vouchers; o journals; j uuid; missing int;
begin
  select * into v from vouchers where id = p_voucher;
  if exists (select 1 from journals where voucher_id = v.id) then return true; end if;
  if v.kind = 'reversal' then
    select * into o from journals where voucher_id = v.reverses_id and status = 'Posted';
    if not found then return false; end if;
  else
    select count(*) into missing from voucher_lines l where l.voucher_id = v.id and not exists (select 1 from gl_mappings m where m.kind = v.kind and m.component = l.component and m.status = 'Approved' and m.effective_from <= v.effective_date);
    if missing > 0 then return false; end if;
  end if;
  insert into journals(kind, entry_date, narration, source_ref, voucher_id, reverses_id, status, prepared_by, decided_by, decided_at)
    values (case when v.kind = 'reversal' then 'reversal' else 'voucher' end, v.effective_date, v.narration, v.reference, v.id, o.id, 'Posted', v.prepared_by, v.decided_by, now()) returning id into j;
  if v.kind = 'reversal' then
    insert into journal_lines select j, line, account_id, credit_paise, debit_paise from journal_lines where journal_id = o.id;
  else
    insert into journal_lines
      select j, row_number() over (order by s.side, s.account), s.account, case when s.side = 'D' then s.total else 0 end, case when s.side = 'C' then s.total else 0 end
      from (select x.side, x.account, sum(x.amount)::bigint total from voucher_lines l
        cross join lateral (select * from gl_mappings m where m.kind = v.kind and m.component = l.component and m.status = 'Approved' and m.effective_from <= v.effective_date order by m.effective_from desc limit 1) m
        cross join lateral (values ('D', case when l.amount_paise > 0 then m.debit_id else m.credit_id end, abs(l.amount_paise)),
                                   ('C', case when l.amount_paise > 0 then m.credit_id else m.debit_id end, abs(l.amount_paise))) x(side, account, amount)
        where l.voucher_id = v.id group by x.side, x.account) s;
  end if;
  return true;
end $$;
revoke execute on function app.journal_voucher(uuid) from public, anon, authenticated;
create function app.on_voucher_posted() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'Posted' and old.status = 'Pending approval' then perform app.journal_voucher(new.id); end if;
  return null;
end $$;
revoke execute on function app.on_voucher_posted() from public, anon, authenticated;
create trigger to_books after update of status on vouchers for each row execute function app.on_voucher_posted();

create function app.need_books() returns void language plpgsql security definer set search_path = public as $$
begin if not (app.has_perm('finance.prepare') or app.has_perm('finance.approve')) then perform app.need('financial.read'); end if; end $$;
revoke execute on function app.need_books() from public, anon, authenticated;

create function public.gl_account_save(p jsonb) returns uuid language plpgsql security definer set search_path = public as $$
declare i uuid := nullif(p->>'id','')::uuid;
begin
  perform app.need('finance.approve');
  if i is null then
    insert into gl_accounts(code, name, type, money, test_only, created_by) values (upper(btrim(p->>'code')), btrim(p->>'name'), p->>'type', nullif(p->>'money',''), coalesce((p->>'test')::boolean, true), auth.uid()) returning id into i;
  else
    update gl_accounts set name = btrim(p->>'name'), active = coalesce((p->>'active')::boolean, active) where id = i;
  end if;
  perform app.log('Ledger account saved', p->>'code');
  return i;
end $$;
create function public.gl_mapping_propose(p jsonb) returns uuid language plpgsql security definer set search_path = public as $$
declare i uuid;
begin
  perform app.need('finance.prepare');
  insert into gl_mappings(kind, component, debit_id, credit_id, effective_from, proposed_by)
    values (p->>'kind', p->>'component', (p->>'debit')::uuid, (p->>'credit')::uuid, (p->>'from')::date, auth.uid()) returning id into i;
  perform app.log('Accounting mapping proposed', p->>'kind' || ' / ' || (p->>'component'));
  return i;
end $$;
create function public.gl_mapping_decide(p_id uuid, p_approve boolean) returns void language plpgsql security definer set search_path = public as $$
declare m gl_mappings;
begin
  perform app.need('finance.approve');
  select * into m from gl_mappings where id = p_id for update;
  if not found or m.status = 'Retired' then perform app.fail('That mapping is not available.'); end if;
  if p_approve then
    if m.status <> 'Draft' then perform app.fail('Already decided.'); end if;
    if m.proposed_by = auth.uid() then perform app.fail('Maker-checker: another officer must approve this mapping.'); end if;
    update gl_mappings set status = 'Approved', approved_by = auth.uid(), decided_at = now() where id = m.id;
  else
    update gl_mappings set status = 'Retired', decided_at = now() where id = m.id;
  end if;
  perform app.log(case when p_approve then 'Accounting mapping approved' else 'Accounting mapping retired' end, m.kind || ' / ' || m.component);
end $$;
create function public.journal_prepare(p_doc jsonb) returns text language plpgsql security definer set search_path = public as $$
declare j journals; l jsonb; i int := 0; d bigint := 0; c bigint := 0; a gl_accounts; dr bigint; cr bigint; k text := p_doc->>'kind'; money int := 0;
begin
  perform app.need('finance.prepare');
  select * into j from journals where idempotency_key = p_doc->>'key';
  if found then return j.reference; end if;
  if k is null or k not in ('receipt','payment','contra','adjustment','journal') then perform app.fail('Choose the voucher type.'); end if;
  if (p_doc->>'date')::date > app.today_ist() or p_doc->>'date' is null then perform app.fail('Enter a date that is not in the future.'); end if;
  insert into journals(kind, entry_date, narration, source_ref, idempotency_key, prepared_by)
    values (k, (p_doc->>'date')::date, btrim(p_doc->>'narration'), nullif(btrim(coalesce(p_doc->>'sourceRef','')),''), p_doc->>'key', auth.uid()) returning * into j;
  for l in select * from jsonb_array_elements(p_doc->'lines') loop
    i := i + 1; dr := coalesce((l->>'debit')::bigint, 0); cr := coalesce((l->>'credit')::bigint, 0);
    select * into a from gl_accounts where code = upper(btrim(l->>'account')) and active;
    if a.id is null then perform app.fail('Line ' || i || ': unknown account code ' || coalesce(l->>'account','')); end if;
    if dr < 0 or cr < 0 or (dr > 0) = (cr > 0) then perform app.fail('Line ' || i || ': enter either a debit or a credit.'); end if;
    if a.money is not null then money := money + 1; end if;
    if k = 'contra' and a.money is null then perform app.fail('A contra voucher moves money between cash and bank accounts only.'); end if;
    if k = 'receipt' and a.money is not null and cr > 0 then perform app.fail('A receipt debits cash or bank.'); end if;
    if k = 'payment' and a.money is not null and dr > 0 then perform app.fail('A payment credits cash or bank.'); end if;
    d := d + dr; c := c + cr;
    insert into journal_lines values (j.id, i, a.id, dr, cr);
  end loop;
  if i < 2 or d <> c then perform app.fail('Total debits must equal total credits.'); end if;
  if k in ('receipt','payment') and money = 0 then perform app.fail('A receipt or payment needs a cash or bank line.'); end if;
  perform app.log('Journal prepared', j.reference, jsonb_build_object('total', d));
  return j.reference;
end $$;
create function public.journal_decide(p_id uuid, p_approve boolean, p_reason text default null) returns text language plpgsql security definer set search_path = public as $$
declare j journals;
begin
  perform app.need('finance.approve');
  select * into j from journals where id = p_id for update;
  if not found or j.status <> 'Pending approval' then perform app.fail('This journal is not awaiting approval.'); end if;
  if p_approve and j.prepared_by = auth.uid() then perform app.fail('Maker-checker: the preparer cannot approve this journal.'); end if;
  if not p_approve and length(btrim(coalesce(p_reason,''))) < 5 then perform app.fail('Give the reason for rejecting.'); end if;
  update journals set status = case when p_approve then 'Posted' else 'Rejected' end, decided_by = auth.uid(), decided_at = now(), decision_reason = nullif(btrim(coalesce(p_reason,'')),'') where id = j.id;
  perform app.log(case when p_approve then 'Journal posted' else 'Journal rejected' end, j.reference);
  return case when p_approve then 'Posted' else 'Rejected' end;
end $$;
create function public.journal_reverse(p_id uuid, p_reason text) returns text language plpgsql security definer set search_path = public as $$
declare o journals; j journals;
begin
  perform app.need('finance.prepare');
  select * into o from journals where id = p_id for update;
  if not found or o.status <> 'Posted' or o.voucher_id is not null or o.kind = 'reversal' then perform app.fail('Only a posted manual journal can be reversed here. Reverse member transactions under Posting and approvals.'); end if;
  if length(btrim(coalesce(p_reason,''))) < 5 then perform app.fail('Give the reason for the reversal.'); end if;
  insert into journals(kind, entry_date, narration, source_ref, reverses_id, prepared_by)
    values ('reversal', app.today_ist(), left('Reversal of ' || o.reference || ': ' || btrim(p_reason), 200), o.reference, o.id, auth.uid()) returning * into j;
  insert into journal_lines select j.id, line, account_id, credit_paise, debit_paise from journal_lines where journal_id = o.id;
  return j.reference;
end $$;
-- Bring posted vouchers that had no mapping at the time into the books.
create function public.journal_backfill() returns int language plpgsql security definer set search_path = public as $$
declare r record; n int := 0;
begin
  perform app.need('finance.approve');
  for r in select id from vouchers v where status in ('Posted','Reversed') and not exists (select 1 from journals j where j.voucher_id = v.id) order by (kind = 'reversal'), effective_date, reference loop
    if not exists (select 1 from accounting_periods p, vouchers v where v.id = r.id and p.locked and p.month = date_trunc('month', v.effective_date)::date) and app.journal_voucher(r.id) then n := n + 1; end if;
  end loop;
  return n;
end $$;
-- Close a financial year: every month ended, nothing pending; the year's surplus moves to the account the officer names.
create function public.year_close(p_start date, p_surplus text) returns text language plpgsql security definer set search_path = public as $$
declare last_day date := (p_start + interval '1 year' - interval '1 day')::date; s gl_accounts; j journals; r record; i int := 0; net bigint := 0; m date;
begin
  perform app.need('finance.approve');
  if p_start is null or extract(day from p_start) <> 1 then perform app.fail('Enter the first day of the financial year.'); end if;
  if last_day >= app.today_ist() then perform app.fail('The financial year has not ended.'); end if;
  if exists (select 1 from journals where kind = 'closing' and entry_date = last_day and status = 'Posted') then perform app.fail('That year is already closed.'); end if;
  if exists (select 1 from vouchers where status = 'Pending approval' and effective_date between p_start and last_day)
     or exists (select 1 from journals where status = 'Pending approval' and entry_date between p_start and last_day) then perform app.fail('Approve or reject the pending entries for that year first.'); end if;
  if exists (select 1 from vouchers v where status in ('Posted','Reversed') and effective_date between p_start and last_day and not exists (select 1 from journals x where x.voucher_id = v.id)) then
    perform app.fail('Some posted transactions are not yet in the books.'); end if;
  select * into s from gl_accounts where code = upper(btrim(p_surplus)) and type = 'equity' and active;
  if s.id is null then perform app.fail('Name an equity account to receive the surplus or deficit.'); end if;
  if exists (select 1 from journal_lines l join journals x on x.id = l.journal_id join gl_accounts a on a.id = l.account_id where x.status = 'Posted' and x.entry_date between p_start and last_day and a.type in ('income','expense')) then
    insert into journals(kind, entry_date, narration, status, prepared_by, decided_by, decided_at)
      values ('closing', last_day, 'Year-end transfer of income and expenditure', 'Posted', auth.uid(), auth.uid(), now()) returning * into j;
    for r in select l.account_id, sum(l.debit_paise - l.credit_paise)::bigint bal from journal_lines l join journals x on x.id = l.journal_id join gl_accounts a on a.id = l.account_id
      where x.status = 'Posted' and x.entry_date between p_start and last_day and a.type in ('income','expense') group by 1 having sum(l.debit_paise - l.credit_paise) <> 0 loop
      i := i + 1; net := net + r.bal;
      insert into journal_lines values (j.id, i, r.account_id, greatest(-r.bal, 0), greatest(r.bal, 0));
    end loop;
    if net <> 0 then insert into journal_lines values (j.id, i + 1, s.id, greatest(net, 0), greatest(-net, 0)); end if;
    set constraints balanced immediate;
  end if;
  for m in select generate_series(p_start, last_day, interval '1 month')::date loop
    insert into accounting_periods(month, locked, reason, changed_by) values (m, true, 'Financial year closed', auth.uid())
      on conflict (month) do update set locked = true, reason = excluded.reason, changed_by = excluded.changed_by, changed_at = now();
  end loop;
  perform app.log('Financial year closed', to_char(p_start, 'YYYY-MM'));
  return coalesce(j.reference, 'closed');
end $$;

create function public.books_overview() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform app.need_books();
  return jsonb_build_object(
    'accounts', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'code', code, 'name', name, 'type', type, 'money', money, 'active', active, 'test', test_only) order by code) from gl_accounts), '[]'),
    'mappings', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'kind', m.kind, 'component', m.component, 'debit', d.code || ' ' || d.name, 'credit', c.code || ' ' || c.name, 'from', m.effective_from, 'status', m.status, 'mine', m.proposed_by = auth.uid()) order by m.status, m.kind, m.component)
      from gl_mappings m join gl_accounts d on d.id = m.debit_id join gl_accounts c on c.id = m.credit_id where m.status <> 'Retired'), '[]'),
    'journals', coalesce((select jsonb_agg(x) from (select j.id, j.reference, j.kind, j.status, j.entry_date as date, j.narration, j.voucher_id is not null as "fromVoucher", j.prepared_by = auth.uid() as mine,
        (select sum(debit_paise) from journal_lines l where l.journal_id = j.id) as total,
        (select jsonb_agg(jsonb_build_object('account', a.code || ' ' || a.name, 'debit', l.debit_paise, 'credit', l.credit_paise) order by l.line) from journal_lines l join gl_accounts a on a.id = l.account_id where l.journal_id = j.id) as lines
      from journals j order by (j.status = 'Pending approval') desc, j.prepared_at desc, j.reference desc limit 30) x), '[]'),
    'unbooked', (select count(*) from vouchers v where status in ('Posted','Reversed') and not exists (select 1 from journals j where j.voucher_id = v.id)));
end $$;
do $$ declare f text; begin
  foreach f in array array['gl_account_save(jsonb)','gl_mapping_propose(jsonb)','gl_mapping_decide(uuid,boolean)','journal_prepare(jsonb)','journal_decide(uuid,boolean,text)','journal_reverse(uuid,text)','journal_backfill()','year_close(date,text)','books_overview()'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
