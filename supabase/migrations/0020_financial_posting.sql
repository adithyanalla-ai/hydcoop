-- Controlled financial posting: prepare, approve by a second person, post atomically once, reverse.
-- Additive only. Balances stay derived from ledger_entries and loan_transactions; nothing here
-- keeps a second set of figures. No Society interest, eligibility or allocation rule is assumed.

insert into permissions values ('finance.prepare'), ('finance.approve') on conflict do nothing;
insert into role_permissions select x.r::app_role, x.p from (values ('accounts','finance.prepare'), ('manager','finance.approve')) x(r, p)
  where exists (select 1 from roles where name = x.r::app_role) on conflict do nothing;

create table accounting_periods (
  month date primary key check (extract(day from month) = 1),
  locked boolean not null default true,
  reason text not null,
  changed_by uuid not null references user_profiles,
  changed_at timestamptz not null default now());

create sequence voucher_numbers;
create table vouchers (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique default 'VCH-' || lpad(nextval('public.voucher_numbers')::text, 6, '0'),
  kind text not null check (kind in ('contribution','withdrawal','adjustment','salary_recovery','loan_repayment','reversal')),
  status text not null default 'Pending approval' check (status in ('Pending approval','Posted','Rejected','Reversed')),
  effective_date date not null,
  narration text not null check (length(btrim(narration)) between 3 and 200),
  source_ref text not null check (length(btrim(source_ref)) between 2 and 60),
  recovery_month date check (recovery_month is null or extract(day from recovery_month) = 1),
  idempotency_key text not null unique check (length(idempotency_key) between 8 and 80),
  reverses_id uuid references vouchers,
  prepared_by uuid not null references user_profiles,
  prepared_at timestamptz not null default now(),
  decided_by uuid references user_profiles,
  decided_at timestamptz,
  decision_reason text,
  check (decided_by is null or status = 'Rejected' or decided_by <> prepared_by),
  check ((kind = 'reversal') = (reverses_id is not null)),
  check ((kind = 'salary_recovery') <= (recovery_month is not null)));
-- One live reversal per voucher, and one live voucher per external reference.
create unique index one_reversal on vouchers (reverses_id) where status <> 'Rejected';
create unique index one_source on vouchers (kind, upper(btrim(source_ref))) where status <> 'Rejected' and kind <> 'reversal';
create index vouchers_status on vouchers (status, prepared_at desc);

create table voucher_lines (
  id bigint generated always as identity primary key,
  voucher_id uuid not null references vouchers,
  line int not null,
  member_id uuid not null references members,
  component text not null check (component in ('share','thrift','voluntary','mbf','loan_principal','loan_interest')),
  amount_paise bigint not null check (amount_paise <> 0),
  account_id uuid references financial_accounts,
  loan_id uuid references loan_accounts,
  ledger_id bigint references ledger_entries,
  loan_txn_id bigint references loan_transactions,
  interest_due_applied_paise bigint not null default 0,
  unique (voucher_id, line));
create index voucher_lines_member on voucher_lines (member_id);

alter table accounting_periods enable row level security;
alter table vouchers enable row level security;
alter table voucher_lines enable row level security;
revoke all on accounting_periods, vouchers, voucher_lines from public, anon, authenticated;
revoke all on sequence voucher_numbers from public, anon, authenticated;

create trigger no_delete before delete on vouchers for each row execute function app.forbid_change();
create trigger no_delete before delete on voucher_lines for each row execute function app.forbid_change();

-- A locked month refuses every new money record, whichever route writes it.
create function app.period_open() returns trigger language plpgsql security definer set search_path = public as $$
declare d date := (to_jsonb(new)->>tg_argv[0])::date;
begin
  if exists (select 1 from accounting_periods where month = date_trunc('month', d)::date and locked) then
    raise exception 'The accounting period % is locked.', to_char(d, 'Mon YYYY') using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke execute on function app.period_open() from public, anon, authenticated;
create trigger period_open before insert on ledger_entries for each row execute function app.period_open('entry_date');
create trigger period_open before insert on loan_transactions for each row execute function app.period_open('txn_date');
create trigger period_open before insert on recovery_transactions for each row execute function app.period_open('recovered_on');

create function app.account_balance(p_account uuid) returns bigint language sql stable security definer set search_path = public as $$
  select a.opening_paise + coalesce(sum(case when e.kind = 'withdrawal' then -e.amount_paise else e.amount_paise end), 0)::bigint
  from financial_accounts a left join ledger_entries e on e.account_id = a.id where a.id = p_account group by a.id $$;
revoke execute on function app.account_balance(uuid) from public, anon, authenticated;

-- Prepare a voucher. With p_dry_run the same checks run and nothing is written.
create function public.voucher_prepare(p_doc jsonb, p_dry_run boolean default false) returns jsonb language plpgsql security definer set search_path = public as $$
declare errs text[] := '{}'; k text := p_doc->>'kind'; d date; mon date; src text := btrim(coalesce(p_doc->>'sourceRef','')); note text := btrim(coalesce(p_doc->>'narration',''));
  key text := p_doc->>'key'; l jsonb; i int := 0; m uuid; comp text; amt bigint; acc uuid; ln loan_accounts; v vouchers; total bigint := 0; seen text[] := '{}'; tag text;
  rows jsonb := '[]';
begin
  perform app.need('finance.prepare');
  if not p_dry_run then
    select * into v from vouchers where idempotency_key = key;
    if found then -- a retried request returns the first result and creates nothing
      return jsonb_build_object('errors', '[]'::jsonb, 'id', v.id, 'reference', v.reference, 'repeated', true);
    end if;
  end if;
  if k is null or k not in ('contribution','withdrawal','adjustment','salary_recovery','loan_repayment') then errs := errs || 'Choose a transaction type.'::text; end if;
  begin d := (p_doc->>'date')::date; exception when others then d := null; end;
  if d is null then errs := errs || 'Enter a valid transaction date.'::text;
  elsif d > app.today_ist() then errs := errs || 'The transaction date cannot be in the future.'::text;
  elsif exists (select 1 from accounting_periods where month = date_trunc('month', d)::date and locked) then errs := errs || ('The accounting period ' || to_char(d, 'Mon YYYY') || ' is locked.');
  end if;
  if k = 'salary_recovery' then
    begin mon := ((p_doc->>'month') || '-01')::date; exception when others then mon := null; end;
    if mon is null then errs := errs || 'Choose the recovery month.'::text; end if;
  end if;
  if length(note) not between 3 and 200 then errs := errs || 'Describe the transaction (3 to 200 characters).'::text; end if;
  if length(src) not between 2 and 60 then errs := errs || 'Enter the source or batch reference.'::text;
  elsif exists (select 1 from vouchers x where x.kind = k and upper(btrim(x.source_ref)) = upper(src) and x.status <> 'Rejected') then
    errs := errs || ('Reference ' || src || ' has already been used for this transaction type.');
  end if;
  if key is null or length(key) not between 8 and 80 then errs := errs || 'Missing request key.'::text; end if;
  if coalesce(jsonb_typeof(p_doc->'lines'), '') <> 'array' or jsonb_array_length(p_doc->'lines') = 0 then errs := errs || 'Add at least one line.'::text;
  elsif jsonb_array_length(p_doc->'lines') > 5000 then errs := errs || 'A batch may hold at most 5000 lines.'::text;
  else
    for l in select * from jsonb_array_elements(p_doc->'lines') loop
      i := i + 1; comp := l->>'component'; m := null; acc := null; ln := null;
      tag := 'Line ' || i || ': ';
      if coalesce(l->>'employeeCode','') <> '' then select member_id into m from member_service_details where employee_id = upper(btrim(l->>'employeeCode'));
      else select id into m from members where society_no = btrim(l->>'societyNo'); end if;
      if m is null then errs := errs || (tag || 'no member matches ' || coalesce(nullif(l->>'employeeCode',''), l->>'societyNo', '(blank)') || '.'); continue; end if;
      if coalesce(l->>'employeeCode','') <> '' and coalesce(l->>'societyNo','') <> '' and not exists (select 1 from members where id = m and society_no = btrim(l->>'societyNo')) then
        errs := errs || (tag || 'Employee Code and membership number belong to different members.'); continue; end if;
      if coalesce(l->>'amount','') !~ '^-?[0-9]{1,15}$' then errs := errs || (tag || 'invalid amount.'); continue; end if;
      amt := (l->>'amount')::bigint;
      if amt = 0 or (amt < 0 and k <> 'adjustment') then errs := errs || (tag || 'the amount must be more than zero.'); continue; end if;
      if comp is null or comp not in ('share','thrift','voluntary','mbf','loan_principal','loan_interest') then errs := errs || (tag || 'unknown component.'); continue; end if;
      if (k = 'loan_repayment' and comp not like 'loan\_%') or (k in ('contribution','withdrawal','adjustment') and comp like 'loan\_%') then
        errs := errs || (tag || 'that component does not belong to this transaction type.'); continue; end if;
      if (m::text || comp || coalesce(l->>'loanRef','')) = any(seen) then errs := errs || (tag || 'duplicate of an earlier line.'); continue; end if;
      seen := seen || (m::text || comp || coalesce(l->>'loanRef',''));
      if comp like 'loan\_%' then
        select * into ln from loan_accounts where reference = l->>'loanRef' and member_id = m;
        if ln.id is null then errs := errs || (tag || 'loan reference does not match this member.'); continue; end if;
        if ln.closed_on is not null then errs := errs || (tag || 'that loan is closed.'); continue; end if;
        if comp = 'loan_principal' and amt > ln.outstanding_principal_paise then errs := errs || (tag || 'principal is more than the amount outstanding.'); continue; end if;
      else
        select id into acc from financial_accounts where member_id = m and account_type = comp;
        if acc is null then errs := errs || (tag || 'the member has no ' || comp || ' account.'); continue; end if;
        if k = 'withdrawal' then
          -- Only account types the Society has marked withdrawable may be withdrawn from.
          if not exists (select 1 from account_types where code = comp and withdrawable) then errs := errs || (tag || 'withdrawals are not enabled for this account type.'); continue; end if;
        end if;
        if (k = 'withdrawal' and amt > app.account_balance(acc)) or (k = 'adjustment' and app.account_balance(acc) + amt < 0) then
          errs := errs || (tag || 'the balance would fall below zero.'); continue; end if;
      end if;
      if k = 'salary_recovery' and mon is not null and not exists (select 1 from monthly_demands where member_id = m and demand_month = mon) then
        errs := errs || (tag || 'no monthly demand exists for that month.'); continue; end if;
      total := total + amt;
      rows := rows || jsonb_build_object('line', i, 'member', m, 'component', comp, 'amount', amt, 'account', acc, 'loan', ln.id);
    end loop;
  end if;
  if p_dry_run or cardinality(errs) > 0 then
    return jsonb_build_object('errors', to_jsonb(errs), 'total', total, 'lines', jsonb_array_length(rows));
  end if;
  insert into vouchers(kind, effective_date, narration, source_ref, recovery_month, idempotency_key, prepared_by)
    values (k, d, note, src, mon, key, auth.uid()) returning * into v;
  insert into voucher_lines(voucher_id, line, member_id, component, amount_paise, account_id, loan_id)
    select v.id, (x->>'line')::int, (x->>'member')::uuid, x->>'component', (x->>'amount')::bigint, (x->>'account')::uuid, (x->>'loan')::uuid from jsonb_array_elements(rows) x;
  perform app.log('Voucher prepared', v.reference, jsonb_build_object('kind', k, 'total', total, 'lines', jsonb_array_length(rows)));
  return jsonb_build_object('errors', '[]'::jsonb, 'id', v.id, 'reference', v.reference, 'total', total, 'lines', jsonb_array_length(rows));
exception when unique_violation then
  return jsonb_build_object('errors', jsonb_build_array('This request or reference was submitted at the same moment by another session.'), 'total', 0, 'lines', 0);
end $$;

-- Ask for a posted voucher to be reversed. The reversal is itself a voucher needing approval.
create function public.voucher_reverse(p_id uuid, p_reason text, p_key text) returns text language plpgsql security definer set search_path = public as $$
declare o vouchers; v vouchers;
begin
  perform app.need('finance.prepare');
  select * into v from vouchers where idempotency_key = p_key;
  if found then return v.reference; end if;
  select * into o from vouchers where id = p_id for update;
  if not found or o.status <> 'Posted' or o.kind = 'reversal' then perform app.fail('Only a posted transaction can be reversed.'); end if;
  if length(btrim(coalesce(p_reason,''))) < 5 then perform app.fail('Give the reason for the reversal.'); end if;
  if exists (select 1 from vouchers where reverses_id = o.id and status <> 'Rejected') then perform app.fail('A reversal of this transaction has already been requested.'); end if;
  insert into vouchers(kind, effective_date, narration, source_ref, recovery_month, idempotency_key, reverses_id, prepared_by)
    values ('reversal', app.today_ist(), left('Reversal of ' || o.reference || ': ' || btrim(p_reason), 200), o.reference, o.recovery_month, p_key, o.id, auth.uid()) returning * into v;
  insert into voucher_lines(voucher_id, line, member_id, component, amount_paise, account_id, loan_id)
    select v.id, line, member_id, component, amount_paise, account_id, loan_id from voucher_lines where voucher_id = o.id;
  perform app.log('Reversal requested', o.reference, jsonb_build_object('reason', p_reason, 'voucher', v.reference));
  return v.reference;
end $$;

-- Approve (and post) or reject. Everything happens in one transaction: all lines or none.
create function public.voucher_decide(p_id uuid, p_approve boolean, p_reason text default null) returns text language plpgsql security definer set search_path = public as $$
declare v vouchers; o vouchers; l voucher_lines; src voucher_lines; ln loan_accounts; lid bigint; tid bigint; applied bigint; r record;
begin
  perform app.need('finance.approve');
  select * into v from vouchers where id = p_id for update;
  if not found or v.status <> 'Pending approval' then perform app.fail('This transaction is not awaiting approval.'); end if;
  if not p_approve then
    if length(btrim(coalesce(p_reason,''))) < 5 then perform app.fail('Give the reason for rejecting.'); end if;
    update vouchers set status = 'Rejected', decided_by = auth.uid(), decided_at = now(), decision_reason = btrim(p_reason) where id = v.id;
    perform app.log('Voucher rejected', v.reference, jsonb_build_object('reason', p_reason));
    return 'Rejected';
  end if;
  if v.prepared_by = auth.uid() then perform app.fail('Maker-checker: the preparer cannot approve this transaction.'); end if;
  if v.kind = 'reversal' then
    select * into o from vouchers where id = v.reverses_id for update;
    if o.status <> 'Posted' then perform app.fail('The original transaction is no longer posted.'); end if;
  end if;
  -- Lock the affected rows in a fixed order so that concurrent approvals queue instead of colliding.
  perform 1 from financial_accounts where id in (select account_id from voucher_lines where voucher_id = v.id) order by id for update;
  perform 1 from loan_accounts where id in (select loan_id from voucher_lines where voucher_id = v.id) order by id for update;

  -- Checked before posting, so that a final principal line does not block its own interest line.
  if v.kind <> 'reversal' and exists (select 1 from voucher_lines x join loan_accounts a on a.id = x.loan_id where x.voucher_id = v.id and a.closed_on is not null) then
    perform app.fail('A loan in this batch has been closed since it was prepared.'); end if;

  for l in select * from voucher_lines where voucher_id = v.id order by line loop
    lid := null; tid := null; applied := 0; src := null;
    if v.kind = 'reversal' then
      select * into src from voucher_lines where voucher_id = o.id and line = l.line;
    end if;
    if l.account_id is not null then
      if v.kind = 'reversal' then
        insert into ledger_entries(account_id, member_id, entry_date, kind, amount_paise, narration, reverses_id, source_ref)
          select account_id, member_id, v.effective_date, 'reversal', case when kind = 'withdrawal' then amount_paise else -amount_paise end, v.narration, id, v.reference
          from ledger_entries where id = src.ledger_id returning id into lid;
      else
        insert into ledger_entries(account_id, member_id, entry_date, kind, amount_paise, narration, source_ref)
          values (l.account_id, l.member_id, v.effective_date, case when v.kind in ('withdrawal','adjustment') then v.kind else 'contribution' end, l.amount_paise, v.narration, v.reference) returning id into lid;
      end if;
      if app.account_balance(l.account_id) < 0 then perform app.fail('Line ' || l.line || ': the balance would fall below zero.'); end if;
    else
      select * into ln from loan_accounts where id = l.loan_id;
      if v.kind = 'reversal' then
        insert into loan_transactions(loan_id, member_id, txn_date, principal_paise, interest_paise, reverses_id, source_ref)
          select loan_id, member_id, v.effective_date, -principal_paise, -interest_paise, id, v.reference from loan_transactions where id = src.loan_txn_id returning id into tid;
        if l.component = 'loan_principal' then
          update loan_accounts set outstanding_principal_paise = outstanding_principal_paise + l.amount_paise, closed_on = null where id = l.loan_id;
        else
          update loan_accounts set interest_due_paise = interest_due_paise + src.interest_due_applied_paise where id = l.loan_id;
        end if;
      else
        if l.component = 'loan_principal' then
          if l.amount_paise > ln.outstanding_principal_paise then perform app.fail('Line ' || l.line || ': principal is more than the amount outstanding.'); end if;
          insert into loan_transactions(loan_id, member_id, txn_date, principal_paise, source_ref) values (l.loan_id, l.member_id, v.effective_date, l.amount_paise, v.reference) returning id into tid;
          update loan_accounts set outstanding_principal_paise = outstanding_principal_paise - l.amount_paise,
            closed_on = case when outstanding_principal_paise = l.amount_paise then v.effective_date end where id = l.loan_id;
        else
          applied := least(l.amount_paise, greatest(ln.interest_due_paise, 0));
          insert into loan_transactions(loan_id, member_id, txn_date, interest_paise, source_ref) values (l.loan_id, l.member_id, v.effective_date, l.amount_paise, v.reference) returning id into tid;
          update loan_accounts set interest_due_paise = interest_due_paise - applied where id = l.loan_id;
        end if;
      end if;
    end if;
    update voucher_lines set ledger_id = lid, loan_txn_id = tid, interest_due_applied_paise = applied where id = l.id;
  end loop;

  -- The monthly-deduction record: one receipt per member, or its negative when reversed.
  if v.recovery_month is not null then
    for r in select x.member_id, sum(x.amount_paise)::bigint total, d.id demand from voucher_lines x
      join monthly_demands d on d.member_id = x.member_id and d.demand_month = v.recovery_month where x.voucher_id = v.id group by x.member_id, d.id loop
      insert into recovery_transactions(demand_id, member_id, recovered_on, amount_paise, source_ref)
        values (r.demand, r.member_id, v.effective_date, case when v.kind = 'reversal' then -r.total else r.total end, v.reference);
    end loop;
  end if;

  update vouchers set status = 'Posted', decided_by = auth.uid(), decided_at = now(), decision_reason = nullif(btrim(coalesce(p_reason,'')),'') where id = v.id;
  if v.kind = 'reversal' then update vouchers set status = 'Reversed' where id = o.id; end if;
  insert into notifications(member_id, title, href)
    select distinct member_id, case v.kind when 'salary_recovery' then 'Your monthly recovery has been posted' when 'reversal' then 'A transaction on your account was reversed' else 'A transaction was posted to your account' end, '/member/transactions'
    from voucher_lines where voucher_id = v.id;
  perform app.log(case when v.kind = 'reversal' then 'Reversal posted' else 'Voucher posted' end, v.reference, jsonb_build_object('prepared_by', v.prepared_by));
  return 'Posted';
end $$;

create function public.voucher_list(p_status text default null, p_offset int default 0) returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not (app.has_perm('finance.prepare') or app.has_perm('finance.approve')) then perform app.need('financial.read'); end if;
  return jsonb_build_object(
    'count', (select count(*) from vouchers where p_status is null or status = p_status),
    'rows', coalesce((select jsonb_agg(x) from (
      select v.id, v.reference, v.kind, v.status, v.effective_date as date, v.source_ref as "sourceRef", v.narration,
        (select count(*) from voucher_lines l where l.voucher_id = v.id) as lines, (select coalesce(sum(l.amount_paise),0) from voucher_lines l where l.voucher_id = v.id) as total,
        (select display_name from user_profiles u where u.id = v.prepared_by) as "preparedBy", v.prepared_by = auth.uid() as mine,
        (select display_name from user_profiles u where u.id = v.decided_by) as "decidedBy"
      from vouchers v where p_status is null or v.status = p_status order by v.prepared_at desc, v.reference desc limit 25 offset greatest(p_offset, 0)) x), '[]'),
    'periods', coalesce((select jsonb_agg(jsonb_build_object('month', to_char(month, 'YYYY-MM'), 'locked', locked, 'reason', reason) order by month desc) from accounting_periods), '[]'));
end $$;

create function public.voucher_detail(p_id uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not (app.has_perm('finance.prepare') or app.has_perm('finance.approve')) then perform app.need('financial.read'); end if;
  return (select jsonb_build_object('id', v.id, 'reference', v.reference, 'kind', v.kind, 'status', v.status, 'date', v.effective_date, 'month', to_char(v.recovery_month, 'YYYY-MM'),
      'narration', v.narration, 'sourceRef', v.source_ref, 'reason', v.decision_reason, 'mine', v.prepared_by = auth.uid(),
      'preparedBy', (select display_name from user_profiles where id = v.prepared_by), 'preparedAt', v.prepared_at,
      'decidedBy', (select display_name from user_profiles where id = v.decided_by), 'decidedAt', v.decided_at,
      'reversal', (select reference from vouchers x where x.reverses_id = v.id and x.status <> 'Rejected'),
      'total', (select sum(amount_paise) from voucher_lines where voucher_id = v.id),
      'count', (select count(*) from voucher_lines where voucher_id = v.id),
      'lines', (select jsonb_agg(x) from (select l.line, m.society_no as "societyNo", m.full_name as name, l.component, l.amount_paise as amount, a.reference as "loanRef"
          from voucher_lines l join members m on m.id = l.member_id left join loan_accounts a on a.id = l.loan_id where l.voucher_id = v.id order by l.line limit 500) x))
    from vouchers v where v.id = p_id);
end $$;

create function public.period_set(p_month date, p_lock boolean, p_reason text) returns void language plpgsql security definer set search_path = public as $$
declare mon date := date_trunc('month', p_month)::date; prior accounting_periods;
begin
  perform app.need('finance.approve');
  if length(btrim(coalesce(p_reason,''))) < 5 then perform app.fail('Give the reason.'); end if;
  if mon > app.today_ist() then perform app.fail('A future month cannot be locked.'); end if;
  select * into prior from accounting_periods where month = mon for update;
  if p_lock then
    if exists (select 1 from vouchers where status = 'Pending approval' and date_trunc('month', effective_date)::date = mon) then
      perform app.fail('Approve or reject the pending transactions for that month first.'); end if;
  elsif prior.month is null or not prior.locked then perform app.fail('That month is not locked.');
  end if;
  insert into accounting_periods(month, locked, reason, changed_by) values (mon, p_lock, btrim(p_reason), auth.uid())
    on conflict (month) do update set locked = excluded.locked, reason = excluded.reason, changed_by = excluded.changed_by, changed_at = now();
  perform app.log(case when p_lock then 'Accounting period locked' else 'Accounting period reopened' end, to_char(mon, 'YYYY-MM'), jsonb_build_object('reason', p_reason));
end $$;

revoke execute on function public.voucher_prepare(jsonb, boolean), public.voucher_reverse(uuid, text, text), public.voucher_decide(uuid, boolean, text),
  public.voucher_list(text, int), public.voucher_detail(uuid), public.period_set(date, boolean, text) from public, anon;
grant execute on function public.voucher_prepare(jsonb, boolean), public.voucher_reverse(uuid, text, text), public.voucher_decide(uuid, boolean, text),
  public.voucher_list(text, int), public.voucher_detail(uuid), public.period_set(date, boolean, text) to authenticated;

-- Fix: the member statement treated a withdrawal (stored as a positive amount) as money in,
-- which overstated the running balance. Same function, signed amounts.
create or replace function public.member_history(p_member uuid default null, p_from date default null, p_to date default null) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare who uuid := app.member_id();
begin
  if not (who is not null and not app.is_admin()) then perform app.need('financial.read'); who := p_member; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('date', t.d, 'source', t.source, 'account', t.account, 'detail', t.detail, 'amount', t.amount, 'ref', t.ref,
      'id', t.uid, 'type', t.type, 'opening', t.opening, 'closing', t.closing, 'status', t.status) order by t.d desc, t.source, t.n desc) from (
    select e.entry_date d, 'Savings' source, ty.name account, e.narration || ' (' || e.kind || ')' detail, e.signed amount, e.source_ref ref, e.id n,
      'SAV-' || lpad(e.id::text, 6, '0') uid, case when e.signed < 0 then 'Debit' else 'Credit' end type,
      fa.opening_paise + sum(e.signed) over w - e.signed opening, fa.opening_paise + sum(e.signed) over w closing,
      case when exists (select 1 from ledger_entries r where r.reverses_id = e.id) then 'Reversed' else 'Posted' end status
      from (select le.*, case when le.kind = 'withdrawal' then -le.amount_paise else le.amount_paise end signed from ledger_entries le where le.member_id = who) e
      join financial_accounts fa on fa.id = e.account_id join account_types ty on ty.code = fa.account_type
      window w as (partition by e.account_id order by e.entry_date, e.id)
    union all
    select x.txn_date, 'Loan repayment', l.reference, 'Principal ' || to_char(x.principal_paise / 100.0, 'FM99999999990.00') || ', interest ' || to_char(x.interest_paise / 100.0, 'FM99999999990.00'),
      x.principal_paise + x.interest_paise, x.source_ref, x.id, 'LRP-' || lpad(x.id::text, 6, '0'), case when x.principal_paise + x.interest_paise < 0 then 'Debit' else 'Credit' end,
      l.sanctioned_paise - sum(x.principal_paise) over w + x.principal_paise, l.sanctioned_paise - sum(x.principal_paise) over w,
      case when exists (select 1 from loan_transactions r where r.reverses_id = x.id) then 'Reversed' else 'Posted' end
      from loan_transactions x join loan_accounts l on l.id = x.loan_id where x.member_id = who
      window w as (partition by x.loan_id order by x.txn_date, x.id)
    union all
    select l.disbursed_on, 'Loan disbursement', l.reference, 'Loan amount disbursed', l.sanctioned_paise, l.reference, 0, l.reference || '/D', 'Debit', 0, l.sanctioned_paise, 'Posted'
      from loan_accounts l where l.member_id = who and l.disbursed_on is not null
    union all
    select r.recovered_on, 'Salary recovery', to_char(md.demand_month, 'Mon YYYY'), 'Recovered against monthly demand', r.amount_paise, r.source_ref, r.id,
      'RCV-' || lpad(r.id::text, 6, '0'), case when r.amount_paise < 0 then 'Credit' else 'Debit' end, null, null, 'Posted'
      from recovery_transactions r join monthly_demands md on md.id = r.demand_id where r.member_id = who
  ) t where (p_from is null or t.d >= p_from) and (p_to is null or t.d <= p_to)), '[]');
end $$;
