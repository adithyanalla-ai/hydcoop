-- Several bank accounts, and additional approval stages above amounts the Society chooses. No account, limit or stage
-- is assumed: with none configured, posting behaves as before. Only the last four digits of an account are kept.
create table society_bank_accounts (
  id uuid primary key default gen_random_uuid(), name text not null check (length(btrim(name)) between 3 and 60), bank_name text not null check (length(btrim(bank_name)) between 2 and 60),
  account_last4 text not null check (account_last4 ~ '^[0-9]{4}$'), ifsc text check (ifsc ~ '^[A-Z]{4}0[A-Z0-9]{6}$'), gl_account_id uuid not null unique references gl_accounts,
  status text not null default 'Draft' check (status in ('Draft','Approved','Closed')), proposed_by uuid not null references user_profiles, approved_by uuid references user_profiles,
  decided_at timestamptz, check (status <> 'Approved' or (approved_by is not null and approved_by <> proposed_by)));
alter table society_bank_accounts enable row level security; revoke all on society_bank_accounts from public, anon, authenticated;
create trigger no_delete before delete on society_bank_accounts for each row execute function app.forbid_change();
alter table vouchers add column bank_account_id uuid references society_bank_accounts, add column channel text check (channel in ('bank','cash'));
alter table bank_statements add column bank_account_id uuid references society_bank_accounts;

create function app.banks_in_use() returns boolean language sql stable security definer set search_path = public as $$ select exists (select 1 from society_bank_accounts where status = 'Approved') $$;
revoke execute on function app.banks_in_use() from public, anon, authenticated;

create function public.bank_account_save(p jsonb) returns uuid language plpgsql security definer set search_path = public as $$
declare g gl_accounts; i uuid;
begin
  perform app.need('finance.prepare');
  select * into g from gl_accounts where code = upper(btrim(p->>'code')) and active and money = 'bank';
  if g.id is null then perform app.fail('Enter the code of a ledger account marked as a bank account.'); end if;
  if coalesce(p->>'last4','') !~ '^[0-9]{4}$' then perform app.fail('Enter only the last four digits of the account number.'); end if;
  if exists (select 1 from society_bank_accounts where gl_account_id = g.id) then perform app.fail('That ledger account already belongs to a bank account.'); end if;
  insert into society_bank_accounts(name, bank_name, account_last4, ifsc, gl_account_id, proposed_by)
    values (btrim(p->>'name'), btrim(p->>'bank'), p->>'last4', nullif(upper(btrim(coalesce(p->>'ifsc',''))),''), g.id, auth.uid()) returning id into i;
  perform app.log('Bank account proposed', p->>'name');
  return i;
end $$;
create function public.bank_account_decide(p_id uuid, p_approve boolean) returns void language plpgsql security definer set search_path = public as $$
declare b society_bank_accounts;
begin
  perform app.need('finance.approve');
  select * into b from society_bank_accounts where id = p_id for update;
  if b.id is null or b.status = 'Closed' or (p_approve and b.status <> 'Draft') then perform app.fail('That account cannot be changed.'); end if;
  if p_approve and b.proposed_by = auth.uid() then perform app.fail('Maker-checker: another officer must approve this account.'); end if;
  update society_bank_accounts set status = case when p_approve then 'Approved' else 'Closed' end, approved_by = case when p_approve then auth.uid() else approved_by end, decided_at = now() where id = b.id;
  perform app.log(case when p_approve then 'Bank account approved' else 'Bank account closed' end, b.name);
end $$;
create function public.bank_account_list() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform app.need_books();
  return coalesce((select jsonb_agg(jsonb_build_object('id', b.id, 'name', b.name, 'bank', b.bank_name, 'last4', b.account_last4, 'ifsc', b.ifsc, 'code', g.code, 'status', b.status, 'mine', b.proposed_by = auth.uid()) order by b.status, b.name)
    from society_bank_accounts b join gl_accounts g on g.id = b.gl_account_id), '[]');
end $$;

-- ---------- Approval stages ----------
insert into permissions values ('finance.endorse') on conflict do nothing;
insert into role_permissions select r.name, 'finance.endorse' from roles r where r.name = 'committee' on conflict do nothing;
alter table business_rules drop constraint business_rules_domain_check;
alter table business_rules add constraint business_rules_domain_check check (domain in ('share','thrift','mbf','loan.repayment','loan.interest','recovery.allocation','surety','welfare','retirement','approval.loan_sanction','approval.claim_sanction','approval.payment','approval.sanctioner_releases','approval.levels'));
create or replace function public.rule_propose(p_domain text, p_value jsonb, p_note text, p_from date) returns uuid language plpgsql security definer set search_path = public as $$
declare i uuid;
begin
  perform app.need('rules.propose');
  if p_domain = 'approval.levels' then
    if coalesce(jsonb_typeof(p_value->'stages'), '') <> 'array' or jsonb_array_length(p_value->'stages') not between 1 and 4 or exists (select 1 from jsonb_array_elements(p_value->'stages') s
        where coalesce(s->>'above_paise','') !~ '^[0-9]{1,15}$' or coalesce(s->>'by','') not in ('officer','committee')) then
      perform app.fail('Give one to four stages, each with an amount and who approves.'); end if;
  end if;
  if p_domain like 'approval.%' and p_domain not in ('approval.sanctioner_releases','approval.levels') and coalesce(p_value->>'max_paise','') !~ '^[1-9][0-9]{0,14}$' then perform app.fail('Enter the approval limit.'); end if;
  if p_domain = 'loan.repayment' and coalesce(p_value->>'method','') not in ('equal_principal','reducing_balance') then perform app.fail('Choose the repayment method.'); end if;
  insert into business_rules(domain, value, note, effective_from, proposed_by) values (p_domain, coalesce(p_value,'{}'), btrim(p_note), p_from, auth.uid()) returning id into i;
  perform app.log('Rule proposed', p_domain);
  return i;
end $$;

create table voucher_approvals (id bigint generated always as identity primary key, voucher_id uuid references vouchers, journal_id uuid references journals,
  stage int not null, approved_by uuid not null references user_profiles, at timestamptz not null default now(),
  check ((voucher_id is null) <> (journal_id is null)), unique (voucher_id, approved_by), unique (journal_id, approved_by));
alter table voucher_approvals enable row level security; revoke all on voucher_approvals from public, anon, authenticated;
create trigger fixed before update or delete on voucher_approvals for each row execute function app.forbid_change();

-- Who must approve, in order, before the final posting approval.
create function app.stages(p_total bigint) returns text[] language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(s->>'by' order by (s->>'above_paise')::bigint), '{}') from jsonb_array_elements(coalesce(app.rule('approval.levels', app.today_ist())->'stages', '[]')) s
  where p_total > (s->>'above_paise')::bigint $$;
create function app.abs_total(p_voucher uuid) returns bigint language sql stable security definer set search_path = public as
$$ select coalesce(sum(abs(amount_paise)),0)::bigint from voucher_lines where voucher_id = p_voucher $$;
revoke execute on function app.stages(bigint), app.abs_total(uuid) from public, anon, authenticated;

-- Records an earlier stage and returns true, or returns false when the final approval is what is due.
create function app.stage_step(p_voucher uuid, p_journal uuid, p_total bigint, p_maker uuid, p_ref text) returns boolean language plpgsql security definer set search_path = public as $$
declare need text[] := app.stages(p_total); done int;
begin
  select count(*) into done from voucher_approvals where voucher_id is not distinct from p_voucher and journal_id is not distinct from p_journal;
  if p_maker = auth.uid() then perform app.fail('Maker-checker: the preparer cannot approve this.'); end if;
  if exists (select 1 from voucher_approvals where voucher_id is not distinct from p_voucher and journal_id is not distinct from p_journal and approved_by = auth.uid()) then
    perform app.fail('You have already approved one stage. A different officer must take the next.'); end if;
  if done >= cardinality(need) then return false; end if;
  if need[done + 1] = 'committee' then perform app.need('finance.endorse'); else perform app.need('finance.approve'); end if;
  insert into voucher_approvals(voucher_id, journal_id, stage, approved_by) values (p_voucher, p_journal, done + 1, auth.uid());
  perform app.log('Approval stage recorded', p_ref, jsonb_build_object('stage', done + 1, 'of', cardinality(need) + 1));
  return true;
end $$;
revoke execute on function app.stage_step(uuid, uuid, bigint, uuid, text) from public, anon, authenticated;

alter function public.voucher_decide(uuid, boolean, text) rename to voucher_decide_claims;
alter function public.voucher_decide_claims(uuid, boolean, text) set schema app;
revoke execute on function app.voucher_decide_claims(uuid, boolean, text) from public, anon, authenticated;
create function public.voucher_decide(p_id uuid, p_approve boolean, p_reason text default null) returns text language plpgsql security definer set search_path = public as $$
declare v vouchers;
begin
  if not app.has_perm('finance.endorse') then perform app.need('finance.approve'); end if;
  select * into v from vouchers where id = p_id for update;
  if not found or v.status <> 'Pending approval' then perform app.fail('This transaction is not awaiting approval.'); end if;
  if p_approve then
    if v.kind not in ('adjustment','reversal') and v.channel is null and app.banks_in_use() then perform app.fail('Choose the bank account, or cash, before approval.'); end if;
    if v.channel = 'bank' and not exists (select 1 from society_bank_accounts where id = v.bank_account_id and status = 'Approved') and v.kind <> 'reversal' then perform app.fail('That bank account is no longer approved.'); end if;
    if app.stage_step(v.id, null, app.abs_total(v.id), v.prepared_by, v.reference) then return 'Awaiting further approval'; end if;
  end if;
  return app.voucher_decide_claims(p_id, p_approve, p_reason);
end $$;

alter function public.journal_decide(uuid, boolean, text) set schema app;
revoke execute on function app.journal_decide(uuid, boolean, text) from public, anon, authenticated;
create function public.journal_decide(p_id uuid, p_approve boolean, p_reason text default null) returns text language plpgsql security definer set search_path = public as $$
declare j journals;
begin
  if not app.has_perm('finance.endorse') then perform app.need('finance.approve'); end if;
  select * into j from journals where id = p_id for update;
  if not found or j.status <> 'Pending approval' then perform app.fail('This journal is not awaiting approval.'); end if;
  if p_approve and app.stage_step(null, j.id, (select coalesce(sum(debit_paise),0)::bigint from journal_lines where journal_id = j.id), j.prepared_by, j.reference) then return 'Awaiting further approval'; end if;
  return app.journal_decide(p_id, p_approve, p_reason);
end $$;

-- What an endorsing officer needs to see, and nothing else: entries whose next stage is theirs.
create function public.approval_queue() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not app.has_perm('finance.endorse') then perform app.need('finance.approve'); end if;
  return coalesce((select jsonb_agg(x order by x.date, x.reference) from (
    select q.id, q.type, q.reference, q.date, q.narration, q.total, q.lines, q.done + 1 as stage, cardinality(app.stages(q.total)) + 1 as of, (app.stages(q.total))[q.done + 1] as by
    from (
      select v.id, 'voucher' as type, v.reference, v.effective_date as date, v.narration, app.abs_total(v.id) as total, (select count(*) from voucher_lines l where l.voucher_id = v.id) as lines,
        (select count(*)::int from voucher_approvals a where a.voucher_id = v.id) as done, v.prepared_by from vouchers v where v.status = 'Pending approval'
      union all
      select j.id, 'journal', j.reference, j.entry_date, j.narration, (select coalesce(sum(debit_paise),0)::bigint from journal_lines l where l.journal_id = j.id), (select count(*) from journal_lines l where l.journal_id = j.id),
        (select count(*)::int from voucher_approvals a where a.journal_id = j.id), j.prepared_by from journals j where j.status = 'Pending approval'
    ) q
    where q.prepared_by <> auth.uid() and cardinality(app.stages(q.total)) > q.done
      and not exists (select 1 from voucher_approvals a where (a.voucher_id = q.id or a.journal_id = q.id) and a.approved_by = auth.uid())
      and case (app.stages(q.total))[q.done + 1] when 'committee' then app.has_perm('finance.endorse') else app.has_perm('finance.approve') end) x), '[]');
end $$;

-- ---------- Bank account on transactions and statements ----------
create function public.voucher_set_bank(p_id uuid, p_choice text) returns void language plpgsql security definer set search_path = public as $$
declare v vouchers; b society_bank_accounts;
begin
  if not app.has_perm('finance.approve') then perform app.need('finance.prepare'); end if;
  select * into v from vouchers where id = p_id for update;
  if not found or v.status <> 'Pending approval' or v.kind in ('adjustment','reversal') then perform app.fail('The payment route of this transaction cannot be changed.'); end if;
  if exists (select 1 from voucher_approvals where voucher_id = v.id) then perform app.fail('An approval has been given. Reject and prepare again to change the account.'); end if;
  if p_choice = 'cash' then update vouchers set channel = 'cash', bank_account_id = null where id = v.id;
  else
    select * into b from society_bank_accounts where id = p_choice::uuid and status = 'Approved';
    if b.id is null then perform app.fail('Choose an approved bank account.'); end if;
    update vouchers set channel = 'bank', bank_account_id = b.id where id = v.id;
  end if;
  perform app.log('Payment route chosen', v.reference, jsonb_build_object('route', coalesce(b.name, 'Cash')));
end $$;
create function public.voucher_route(p_id uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v vouchers;
begin
  perform app.need_books();
  select * into v from vouchers where id = p_id;
  return jsonb_build_object('channel', v.channel, 'bankAccount', v.bank_account_id, 'name', (select name || ' (…' || account_last4 || ')' from society_bank_accounts where id = v.bank_account_id),
    'required', app.banks_in_use() and v.kind not in ('adjustment','reversal'),
    'accounts', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', name || ' (…' || account_last4 || ')') order by name) from society_bank_accounts where status = 'Approved'), '[]'),
    'approvals', coalesce((select jsonb_agg(jsonb_build_object('stage', a.stage, 'by', u.display_name, 'at', a.at) order by a.stage) from voucher_approvals a join user_profiles u on u.id = a.approved_by where a.voucher_id = v.id), '[]'),
    'stages', cardinality(app.stages(app.abs_total(v.id))) + 1);
end $$;
-- A reversal uses the same route as the transaction it reverses.
create function app.reversal_route() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.kind = 'reversal' then select channel, bank_account_id into new.channel, new.bank_account_id from vouchers where id = new.reverses_id; end if;
  return new;
end $$;
revoke execute on function app.reversal_route() from public, anon, authenticated;
create trigger reversal_route before insert on vouchers for each row execute function app.reversal_route();
create or replace function app.journal_voucher(p_voucher uuid) returns boolean language plpgsql security definer set search_path = public as $$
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
      select j, row_number() over (order by s.side, s.account), coalesce(case
          when (select money from gl_accounts where id = s.account) = 'bank' and v.bank_account_id is not null then (select gl_account_id from society_bank_accounts where id = v.bank_account_id)
          when (select money from gl_accounts where id = s.account) = 'bank' and v.channel = 'cash' then (select id from gl_accounts where money = 'cash' and active order by code limit 1) end, s.account), case when s.side = 'D' then s.total else 0 end, case when s.side = 'C' then s.total else 0 end
      from (select x.side, x.account, sum(x.amount)::bigint total from voucher_lines l
        cross join lateral (select * from gl_mappings m where m.kind = v.kind and m.component = l.component and m.status = 'Approved' and m.effective_from <= v.effective_date order by m.effective_from desc limit 1) m
        cross join lateral (values ('D', case when l.amount_paise > 0 then m.debit_id else m.credit_id end, abs(l.amount_paise)),
                                   ('C', case when l.amount_paise > 0 then m.credit_id else m.debit_id end, abs(l.amount_paise))) x(side, account, amount)
        where l.voucher_id = v.id group by x.side, x.account) s;
  end if;
  return true;
end $$;

create function public.bank_import_for(p_bank text, p_label text, p_hash text, p_rows jsonb) returns int language plpgsql security definer set search_path = public as $$
declare n int; b uuid := nullif(p_bank,'')::uuid;
begin
  perform app.need('finance.prepare');
  if app.banks_in_use() and b is null then perform app.fail('Choose the bank account of this statement.'); end if;
  if b is not null and not exists (select 1 from society_bank_accounts where id = b and status = 'Approved') then perform app.fail('Choose an approved bank account.'); end if;
  n := public.bank_import(p_label, p_hash, p_rows);
  update bank_statements set bank_account_id = b where file_hash = p_hash;
  return n;
end $$;
revoke execute on function public.bank_import(text, text, jsonb) from authenticated;

alter function public.bank_match(uuid, text, bigint) set schema app;
revoke execute on function app.bank_match(uuid, text, bigint) from public, anon, authenticated;
create function public.bank_match(p_line uuid, p_voucher text, p_amount bigint default null) returns void language plpgsql security definer set search_path = public as $$
declare a uuid; v vouchers;
begin
  perform app.need('finance.prepare');
  select s.bank_account_id into a from bank_lines l join bank_statements s on s.id = l.statement_id where l.id = p_line;
  select * into v from vouchers where reference = upper(btrim(p_voucher));
  if a is not null and v.id is not null and v.bank_account_id is distinct from a then perform app.fail('That transaction was not paid through this statement''s bank account.'); end if;
  perform app.bank_match(p_line, p_voucher, p_amount);
end $$;

alter function public.bank_open() set schema app;
revoke execute on function app.bank_open() from public, anon, authenticated;
create function public.bank_open() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare base jsonb;
begin
  perform app.need_books();
  base := app.bank_open();
  return coalesce((select jsonb_agg(x || jsonb_build_object('bankAccount', b.name, 'suggestions',
      coalesce((select jsonb_agg(z) from jsonb_array_elements(x->'suggestions') z left join vouchers v on v.reference = z->>'reference'
        where s.bank_account_id is null or v.bank_account_id = s.bank_account_id), '[]')) order by n)
    from jsonb_array_elements(base) with ordinality q(x, n) join bank_lines l on l.id = (x->>'id')::uuid join bank_statements s on s.id = l.statement_id
      left join society_bank_accounts b on b.id = s.bank_account_id), '[]');
end $$;

do $$ declare f text; begin
  foreach f in array array['bank_account_save(jsonb)','bank_account_decide(uuid,boolean)','bank_account_list()','voucher_decide(uuid,boolean,text)','journal_decide(uuid,boolean,text)','approval_queue()',
      'voucher_set_bank(uuid,text)','voucher_route(uuid)','bank_import_for(text,text,text,jsonb)','bank_match(uuid,text,bigint)','bank_open()'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
