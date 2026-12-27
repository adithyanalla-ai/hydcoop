-- Repayment schedules (only under an approved rule), surety release, bank reconciliation, and one report function.
-- Reconciliation matches records to each other and never posts anything. Additive.
create function app.make_schedule(p_loan uuid) returns int language plpgsql security definer set search_path = public as $$
declare l loan_accounts; r jsonb; method text; i int; bal bigint; mr numeric; emi bigint; intr bigint; prin bigint; first date;
begin
  select * into l from loan_accounts where id = p_loan;
  if l.disbursed_on is null or exists (select 1 from repayment_schedules where loan_id = l.id) then return 0; end if;
  r := app.rule('loan.repayment', l.disbursed_on); method := r->>'method';
  if method is null then return 0; end if;
  first := (date_trunc('month', l.disbursed_on) + make_interval(months => coalesce((r->>'first_due_after_months')::int, 1)))::date;
  bal := l.sanctioned_paise; mr := l.rate_bps / 120000.0;
  if method = 'reducing_balance' and mr > 0 then emi := ceil(bal * mr / (1 - power(1 + mr, -l.months))); end if;
  for i in 1..l.months loop
    intr := round(bal * mr);
    prin := case when i = l.months then bal when emi is not null then least(bal, greatest(emi - intr, 0)) else least(bal, l.sanctioned_paise / l.months) end;
    insert into repayment_schedules values (l.id, i, (first + make_interval(months => i - 1))::date, prin, intr);
    bal := bal - prin;
  end loop;
  update loan_accounts set emi_paise = (select principal_paise + interest_paise from repayment_schedules where loan_id = l.id and instalment = 1) where id = l.id;
  return l.months;
end $$;
create function app.on_loan_created() returns trigger language plpgsql security definer set search_path = public as $$
begin if new.application_id is not null then perform app.make_schedule(new.id); end if; return null; end $$;
revoke execute on function app.make_schedule(uuid), app.on_loan_created() from public, anon, authenticated;
create trigger schedule after insert on loan_accounts for each row execute function app.on_loan_created();

create function public.surety_release(p_id uuid, p_reason text) returns void language plpgsql security definer set search_path = public as $$
declare s sureties;
begin
  perform app.need('loans.approve');
  select * into s from sureties where id = p_id for update;
  if not found or s.released_on is not null then perform app.fail('That surety is not active.'); end if;
  if exists (select 1 from loan_accounts where id = s.loan_id and closed_on is null) then perform app.fail('A surety is released only after the loan is closed.'); end if;
  if length(btrim(coalesce(p_reason,''))) < 5 then perform app.fail('Give the reason.'); end if;
  update sureties set released_on = app.today_ist() where id = s.id;
  perform app.notify(s.guarantor_member_id, 'A surety you stood has been released', '/member/sureties');
  perform app.log('Surety released', (select reference from loan_accounts where id = s.loan_id), jsonb_build_object('reason', p_reason));
end $$;
create function public.surety_list() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not (app.has_perm('loans.process') or app.has_perm('loans.approve')) then perform app.need('loans.process'); end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'loan', l.reference, 'borrower', b.full_name, 'guarantor', g.full_name || ' (' || g.society_no || ')', 'from', s.start_date, 'released', s.released_on,
      'closed', l.closed_on is not null, 'guarantorStatus', g.status, 'active', (select count(*) from sureties x where x.guarantor_member_id = g.id and x.released_on is null)) order by (s.released_on is not null), l.reference)
    from sureties s join loan_accounts l on l.id = s.loan_id join members b on b.id = l.member_id join members g on g.id = s.guarantor_member_id), '[]');
end $$;

-- ---------- Bank reconciliation ----------
create table bank_statements (id uuid primary key default gen_random_uuid(), label text not null check (length(btrim(label)) between 3 and 80), file_hash text not null unique check (file_hash ~ '^[0-9a-f]{64}$'), uploaded_by uuid not null references user_profiles, uploaded_at timestamptz not null default now());
create table bank_lines (id uuid primary key default gen_random_uuid(), statement_id uuid not null references bank_statements, line int not null, txn_date date not null, description text not null default '', reference text not null default '',
  amount_paise bigint not null check (amount_paise <> 0), note text, exception_since date, unique (statement_id, line));
create table bank_matches (id bigint generated always as identity primary key, line_id uuid not null references bank_lines, voucher_id uuid not null references vouchers, amount_paise bigint not null check (amount_paise > 0),
  matched_by uuid not null references user_profiles, matched_at timestamptz not null default now(), removed_by uuid references user_profiles, removed_at timestamptz);
create index on bank_matches (line_id); create index on bank_matches (voucher_id);
alter table bank_statements enable row level security; alter table bank_lines enable row level security; alter table bank_matches enable row level security;
revoke all on bank_statements, bank_lines, bank_matches from public, anon, authenticated;
create trigger no_delete before delete on bank_lines for each row execute function app.forbid_change();
create trigger no_delete before delete on bank_matches for each row execute function app.forbid_change();

create function app.matched_line(p uuid) returns bigint language sql stable security definer set search_path = public as $$ select coalesce(sum(amount_paise),0)::bigint from bank_matches where line_id = p and removed_at is null $$;
create function app.matched_voucher(p uuid) returns bigint language sql stable security definer set search_path = public as $$ select coalesce(sum(amount_paise),0)::bigint from bank_matches where voucher_id = p and removed_at is null $$;
create function app.voucher_total(p uuid) returns bigint language sql stable security definer set search_path = public as $$ select coalesce(sum(abs(amount_paise)),0)::bigint from voucher_lines where voucher_id = p $$;
revoke execute on function app.matched_line(uuid), app.matched_voucher(uuid), app.voucher_total(uuid) from public, anon, authenticated;
-- Money coming into the bank is positive. Payments out (disbursements, claims, withdrawals) match negative lines.
create function app.money_sign(p_kind text) returns int language sql immutable set search_path = public as $$ select case when p_kind in ('withdrawal','loan_disbursement','benefit_payment') then -1 else 1 end $$;
revoke execute on function app.money_sign(text) from public, anon, authenticated;

create function public.bank_import(p_label text, p_hash text, p_rows jsonb) returns int language plpgsql security definer set search_path = public as $$
declare s uuid; r jsonb; i int := 0;
begin
  perform app.need('finance.prepare');
  if exists (select 1 from bank_statements where file_hash = p_hash) then perform app.fail('This statement has already been imported.'); end if;
  if coalesce(jsonb_array_length(p_rows), 0) not between 1 and 5000 then perform app.fail('A statement must have between 1 and 5000 rows.'); end if;
  insert into bank_statements(label, file_hash, uploaded_by) values (btrim(p_label), p_hash, auth.uid()) returning id into s;
  for r in select * from jsonb_array_elements(p_rows) loop
    i := i + 1;
    insert into bank_lines(statement_id, line, txn_date, description, reference, amount_paise)
      values (s, i, (r->>'date')::date, left(coalesce(r->>'description',''), 200), left(btrim(coalesce(r->>'reference','')), 60), (r->>'amount')::bigint);
  end loop;
  perform app.log('Bank statement imported', p_label, jsonb_build_object('rows', i));
  return i;
end $$;
create function public.bank_match(p_line uuid, p_voucher text, p_amount bigint default null) returns void language plpgsql security definer set search_path = public as $$
declare l bank_lines; v vouchers; amt bigint; left_line bigint; left_v bigint;
begin
  perform app.need('finance.prepare');
  select * into l from bank_lines where id = p_line for update;
  select * into v from vouchers where reference = upper(btrim(p_voucher)) for update;
  if l.id is null or v.id is null or v.status <> 'Posted' or v.kind = 'reversal' then perform app.fail('Choose a posted transaction.'); end if;
  if sign(l.amount_paise) <> app.money_sign(v.kind) then perform app.fail('The direction of money does not agree.'); end if;
  left_line := abs(l.amount_paise) - app.matched_line(l.id); left_v := app.voucher_total(v.id) - app.matched_voucher(v.id);
  amt := coalesce(p_amount, least(left_line, left_v));
  if amt <= 0 or amt > left_line or amt > left_v then perform app.fail('That amount is more than what remains unmatched.'); end if;
  insert into bank_matches(line_id, voucher_id, amount_paise, matched_by) values (l.id, v.id, amt, auth.uid());
  if amt = left_line then update bank_lines set exception_since = null where id = l.id; end if;
  perform app.log('Bank line matched', v.reference, jsonb_build_object('amount', amt));
end $$;
create function public.bank_unmatch(p_match bigint) returns void language plpgsql security definer set search_path = public as $$
begin
  perform app.need('finance.approve');
  update bank_matches set removed_by = auth.uid(), removed_at = now() where id = p_match and removed_at is null;
  if not found then perform app.fail('That match is not active.'); end if;
  perform app.log('Bank match removed', p_match::text);
end $$;
create function public.bank_note(p_line uuid, p_note text) returns void language plpgsql security definer set search_path = public as $$
begin
  perform app.need('finance.prepare');
  if length(btrim(coalesce(p_note,''))) < 5 then perform app.fail('Describe the exception.'); end if;
  update bank_lines set note = left(btrim(p_note), 300), exception_since = coalesce(exception_since, app.today_ist()) where id = p_line;
  perform app.log('Bank exception recorded', p_line::text);
end $$;
-- Lines still open, each with suggested transactions: same direction and amount, or the same reference.
create function public.bank_open() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform app.need_books();
  return coalesce((select jsonb_agg(x) from (select l.id, s.label as statement, l.txn_date as date, l.description, l.reference, l.amount_paise as amount, app.matched_line(l.id) as matched, l.note, l.exception_since as "exceptionSince",
      coalesce((select jsonb_agg(z) from (select v.reference, v.source_ref as "sourceRef", v.effective_date as date, app.voucher_total(v.id) - app.matched_voucher(v.id) as open,
          (upper(v.source_ref) = upper(l.reference)) as "sameRef"
        from vouchers v where v.status = 'Posted' and v.kind <> 'reversal' and app.money_sign(v.kind) = sign(l.amount_paise) and app.voucher_total(v.id) > app.matched_voucher(v.id)
          and (upper(v.source_ref) = upper(l.reference) or (app.voucher_total(v.id) - app.matched_voucher(v.id) = abs(l.amount_paise) - app.matched_line(l.id) and abs(v.effective_date - l.txn_date) <= 7))
        order by (upper(v.source_ref) = upper(l.reference)) desc, abs(v.effective_date - l.txn_date) limit 5) z), '[]') as suggestions,
      coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'voucher', v.reference, 'amount', m.amount_paise)) from bank_matches m join vouchers v on v.id = m.voucher_id where m.line_id = l.id and m.removed_at is null), '[]') as matches
    from bank_lines l join bank_statements s on s.id = l.statement_id where app.matched_line(l.id) < abs(l.amount_paise) order by l.txn_date, l.line limit 100) x), '[]');
end $$;

-- ---------- Member statement: include claim payments ----------
alter function public.member_history(uuid, date, date) rename to member_history_base;
alter function public.member_history_base(uuid, date, date) set schema app;
revoke execute on function app.member_history_base(uuid, date, date) from public, anon, authenticated;
create function public.member_history(p_member uuid default null, p_from date default null, p_to date default null) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare base jsonb := app.member_history_base(p_member, p_from, p_to); who uuid := case when app.is_admin() then p_member else app.member_id() end;
begin
  return coalesce((select jsonb_agg(t.x order by t.x->>'date' desc, t.n) from (
    select x, n from jsonb_array_elements(base) with ordinality a(x, n)
    union all
    select jsonb_build_object('date', v.effective_date, 'source', 'Claim payment', 'account', c.reference, 'detail', initcap(c.kind) || ' claim paid', 'amount', l.amount_paise, 'ref', v.source_ref,
        'id', v.reference, 'type', 'Credit', 'opening', null, 'closing', null, 'status', 'Posted'), 0
      from vouchers v join voucher_lines l on l.voucher_id = v.id join benefit_claims c on c.id = v.claim_id
      where v.status = 'Posted' and v.kind = 'benefit_payment' and l.member_id = who and (p_from is null or v.effective_date >= p_from) and (p_to is null or v.effective_date <= p_to)) t), '[]');
end $$;

-- ---------- Reports: one shape for the screen, PDF, Excel and CSV ----------
create function public.books_report(p_report text, p_from date default null, p_to date default null, p_arg text default '') returns jsonb language plpgsql stable security definer set search_path = public as $$
declare f date := coalesce(p_from, date '2000-01-01'); t date := coalesce(p_to, app.today_ist()); head text[]; money int[]; rows jsonb; title text; a gl_accounts; mon date;
begin
  if p_report in ('loan_register','overdue','surety_register') then
    if not (app.has_perm('loans.process') or app.has_perm('loans.approve')) then perform app.need('financial.read'); end if;
  else perform app.need_books();
  end if;
  if p_report = 'trial_balance' then
    title := 'Trial balance as on ' || t; head := array['Code','Account','Type','Debit','Credit']; money := array[3,4];
    select jsonb_agg(jsonb_build_array(code, name, type, greatest(bal,0), greatest(-bal,0)) order by code) into rows from (
      select g.code, g.name, g.type, sum(l.debit_paise - l.credit_paise)::bigint bal from journal_lines l join journals j on j.id = l.journal_id join gl_accounts g on g.id = l.account_id
      where j.status = 'Posted' and j.entry_date <= t group by g.id) q where bal <> 0;
    if rows is not null then rows := rows || (select jsonb_build_array(jsonb_build_array('', 'Total', '', sum((r->>3)::bigint), sum((r->>4)::bigint))) from jsonb_array_elements(rows) r); end if;
  elsif p_report in ('ledger','cash_book','bank_book') then
    if p_report = 'ledger' then select * into a from gl_accounts where code = upper(btrim(p_arg)); if a.id is null then perform app.fail('Enter a ledger account code.'); end if; end if;
    title := case p_report when 'cash_book' then 'Cash book' when 'bank_book' then 'Bank book' else 'General ledger: ' || a.code || ' ' || a.name end;
    head := array['Date','Journal','Account','Narration','Debit','Credit','Balance']; money := array[4,5,6];
    select jsonb_agg(jsonb_build_array(entry_date, reference, code, narration, debit_paise, credit_paise, bal) order by entry_date, reference, line) into rows from (
      select j.entry_date, j.reference, g.code, j.narration, l.line, l.debit_paise, l.credit_paise, sum(l.debit_paise - l.credit_paise) over (order by j.entry_date, j.reference, l.line)::bigint bal
      from journal_lines l join journals j on j.id = l.journal_id join gl_accounts g on g.id = l.account_id
      where j.status = 'Posted' and ((p_report = 'ledger' and g.id = a.id) or (p_report = 'cash_book' and g.money = 'cash') or (p_report = 'bank_book' and g.money = 'bank'))) q where entry_date between f and t;
  elsif p_report = 'income_expenditure' then
    title := 'Income and expenditure, ' || f || ' to ' || t; head := array['Type','Code','Account','Amount']; money := array[3];
    select jsonb_agg(jsonb_build_array(type, code, name, amount) order by type desc, code) into rows from (
      select g.type, g.code, g.name, sum(case when g.type = 'income' then l.credit_paise - l.debit_paise else l.debit_paise - l.credit_paise end)::bigint amount
      from journal_lines l join journals j on j.id = l.journal_id join gl_accounts g on g.id = l.account_id
      where j.status = 'Posted' and j.kind <> 'closing' and g.type in ('income','expense') and j.entry_date between f and t group by g.id) q;
    if rows is not null then rows := rows || (select jsonb_build_array(jsonb_build_array('', '', 'Surplus or (deficit)', sum(case when r->>0 = 'income' then (r->>3)::bigint else -(r->>3)::bigint end))) from jsonb_array_elements(rows) r); end if;
  elsif p_report = 'unbooked' then
    title := 'Posted transactions not yet in the books'; head := array['Reference','Date','Type','Amount']; money := array[3];
    select jsonb_agg(jsonb_build_array(v.reference, v.effective_date, v.kind, app.voucher_total(v.id)) order by v.effective_date) into rows from vouchers v
      where v.status in ('Posted','Reversed') and v.effective_date between f and t and not exists (select 1 from journals j where j.voucher_id = v.id);
  elsif p_report = 'loan_register' then
    title := 'Loan register'; head := array['Loan','Member','Scheme','Disbursed','Sanctioned','Outstanding principal','Interest due','Status']; money := array[4,5,6];
    select jsonb_agg(jsonb_build_array(l.reference, m.full_name || ' (' || m.society_no || ')', s.name, l.disbursed_on, l.sanctioned_paise, l.outstanding_principal_paise, l.interest_due_paise,
      case when l.cancelled_on is not null then 'Cancelled' when l.closed_on is not null then 'Closed' else 'Active' end) order by l.reference) into rows
      from loan_accounts l join members m on m.id = l.member_id join loan_schemes s on s.id = l.scheme_id;
  elsif p_report = 'overdue' then
    title := 'Overdue principal (scheduled loans only)'; head := array['Loan','Member','Scheduled to date','Repaid','Overdue principal','Interest due','Unpaid since']; money := array[2,3,4,5];
    select jsonb_agg(jsonb_build_array(reference, member, due, paid, due - paid, interest, since) order by due - paid desc) into rows from (
      select l.reference, m.full_name || ' (' || m.society_no || ')' member, sum(s.principal_paise)::bigint due, l.sanctioned_paise - l.outstanding_principal_paise paid, l.interest_due_paise interest,
        (select min(y.due_month) from (select x.due_month, sum(x.principal_paise) over (order by x.instalment) c from repayment_schedules x where x.loan_id = l.id) y where y.c > l.sanctioned_paise - l.outstanding_principal_paise) since
      from loan_accounts l join members m on m.id = l.member_id join repayment_schedules s on s.loan_id = l.id and s.due_month < date_trunc('month', app.today_ist())::date
      where l.closed_on is null group by l.id, m.id) q where due > paid;
  elsif p_report = 'surety_register' then
    title := 'Surety register'; head := array['Loan','Borrower','Surety','From','Released'];  money := '{}';
    select jsonb_agg(jsonb_build_array(l.reference, b.full_name, g.full_name || ' (' || g.society_no || ')', s.start_date, s.released_on) order by l.reference) into rows
      from sureties s join loan_accounts l on l.id = s.loan_id join members b on b.id = l.member_id join members g on g.id = s.guarantor_member_id;
  elsif p_report = 'claims' then
    title := 'Welfare and retirement claims'; head := array['Claim','Type','Member','Date','Status','Sanctioned','Paid on']; money := array[5];
    select jsonb_agg(jsonb_build_array(c.reference, c.kind, m.full_name || ' (' || m.society_no || ')', c.created_at::date, c.status, c.sanctioned_paise, v.effective_date) order by c.reference) into rows
      from benefit_claims c join members m on m.id = c.member_id left join vouchers v on v.claim_id = c.id and v.status = 'Posted' where c.created_at::date between f and t;
  elsif p_report = 'payroll_recovery' then
    mon := date_trunc('month', t)::date; title := 'Salary recovery reconciliation, ' || to_char(mon, 'Mon YYYY'); head := array['Membership no','Member','Demanded','Recovered','Difference']; money := array[2,3,4];
    select jsonb_agg(jsonb_build_array(m.society_no, m.full_name, d.total_paise, q.got, d.total_paise - q.got) order by (d.total_paise - q.got) desc, m.society_no) into rows
      from monthly_demands d join members m on m.id = d.member_id cross join lateral (select coalesce(sum(amount_paise),0)::bigint got from recovery_transactions r where r.demand_id = d.id) q
      where d.demand_month = mon and d.total_paise <> q.got;
  elsif p_report = 'reconciliation' then
    title := 'Bank reconciliation, ' || f || ' to ' || t; head := array['Date','Statement','Reference','Description','Amount','Matched','Unmatched','Exception age (days)','Note']; money := array[4,5,6];
    select jsonb_agg(jsonb_build_array(l.txn_date, s.label, l.reference, l.description, l.amount_paise, app.matched_line(l.id), abs(l.amount_paise) - app.matched_line(l.id), app.today_ist() - l.exception_since, l.note) order by l.txn_date, l.line) into rows
      from bank_lines l join bank_statements s on s.id = l.statement_id where l.txn_date between f and t;
  else perform app.fail('Unknown report.');
  end if;
  return jsonb_build_object('title', title, 'head', to_jsonb(head), 'money', to_jsonb(money), 'rows', coalesce(rows, '[]'));
end $$;

do $$ declare f text; begin
  foreach f in array array['surety_release(uuid,text)','surety_list()','bank_import(text,text,jsonb)','bank_match(uuid,text,bigint)','bank_unmatch(bigint)','bank_note(uuid,text)','bank_open()','member_history(uuid,date,date)','books_report(text,date,date,text)'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
