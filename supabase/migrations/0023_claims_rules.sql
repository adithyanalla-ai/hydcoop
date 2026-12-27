-- Welfare, scholarship, family, MBF and retirement claims, paid through the voucher engine; effective-dated rules
-- and approval limits that a second officer must approve. No amount, eligibility or benefit is ever calculated. Additive.
insert into permissions values ('claims.process'), ('claims.approve'), ('rules.propose'), ('rules.approve') on conflict do nothing;
insert into role_permissions select x.r::app_role, x.p from (values ('staff','claims.process'), ('manager','claims.approve'), ('accounts','rules.propose'), ('manager','rules.approve')) x(r, p)
  where exists (select 1 from roles where name = x.r::app_role) on conflict do nothing;

create table business_rules (
  id uuid primary key default gen_random_uuid(), domain text not null check (domain in ('share','thrift','mbf','loan.repayment','loan.interest','recovery.allocation','surety','welfare','retirement','approval.loan_sanction','approval.claim_sanction','approval.payment','approval.sanctioner_releases')),
  value jsonb not null default '{}', note text not null check (length(btrim(note)) between 5 and 500), effective_from date not null,
  status text not null default 'Draft' check (status in ('Draft','Approved','Retired')), test_only boolean not null default true,
  proposed_by uuid not null references user_profiles, approved_by uuid references user_profiles, decided_at timestamptz,
  check (status <> 'Approved' or (approved_by is not null and approved_by <> proposed_by)));
alter table business_rules enable row level security;
revoke all on business_rules from public, anon, authenticated;
create trigger no_delete before delete on business_rules for each row execute function app.forbid_change();
-- The rule in force on a day, or nothing. Draft and retired rules are never in force.
create function app.rule(p_domain text, p_on date) returns jsonb language sql stable security definer set search_path = public as
$$ select value from business_rules where domain = p_domain and status = 'Approved' and effective_from <= p_on order by effective_from desc, decided_at desc limit 1 $$;
create function app.within_authority(p_domain text, p_amount bigint) returns void language plpgsql security definer set search_path = public as $$
declare lim bigint := (app.rule(p_domain, app.today_ist())->>'max_paise')::bigint;
begin if lim is not null and p_amount > lim then perform app.fail('This amount is above the approval limit in force.'); end if; end $$;
revoke execute on function app.rule(text, date), app.within_authority(text, bigint) from public, anon, authenticated;

create function public.rule_propose(p_domain text, p_value jsonb, p_note text, p_from date) returns uuid language plpgsql security definer set search_path = public as $$
declare i uuid;
begin
  perform app.need('rules.propose');
  if p_domain like 'approval.%' and p_domain <> 'approval.sanctioner_releases' and coalesce(p_value->>'max_paise','') !~ '^[1-9][0-9]{0,14}$' then perform app.fail('Enter the approval limit.'); end if;
  if p_domain = 'loan.repayment' and coalesce(p_value->>'method','') not in ('equal_principal','reducing_balance') then perform app.fail('Choose the repayment method.'); end if;
  insert into business_rules(domain, value, note, effective_from, proposed_by) values (p_domain, coalesce(p_value,'{}'), btrim(p_note), p_from, auth.uid()) returning id into i;
  perform app.log('Rule proposed', p_domain);
  return i;
end $$;
create function public.rule_decide(p_id uuid, p_approve boolean, p_official boolean default false) returns void language plpgsql security definer set search_path = public as $$
declare r business_rules;
begin
  perform app.need('rules.approve');
  select * into r from business_rules where id = p_id for update;
  if not found or r.status = 'Retired' or (p_approve and r.status <> 'Draft') then perform app.fail('That rule cannot be changed.'); end if;
  if p_approve and r.proposed_by = auth.uid() then perform app.fail('Maker-checker: another officer must approve this rule.'); end if;
  update business_rules set status = case when p_approve then 'Approved' else 'Retired' end, approved_by = case when p_approve then auth.uid() else approved_by end,
    test_only = case when p_approve then not p_official else test_only end, decided_at = now() where id = r.id;
  perform app.log(case when p_approve then 'Rule approved' else 'Rule retired' end, r.domain);
end $$;
create function public.rule_list() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not (app.has_perm('rules.propose') or app.has_perm('rules.approve')) then perform app.need('rules.propose'); end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', id, 'domain', domain, 'value', value, 'note', note, 'from', effective_from, 'status', status, 'test', test_only, 'mine', proposed_by = auth.uid()) order by domain, effective_from desc) from business_rules), '[]');
end $$;

create sequence claim_numbers;
create table benefit_claims (
  id uuid primary key default gen_random_uuid(), reference text not null unique default 'CLM-' || lpad(nextval('public.claim_numbers')::text, 6, '0'),
  kind text not null check (kind in ('welfare','scholarship','family','mbf','retirement')), member_id uuid not null references members,
  details text not null check (length(btrim(details)) between 5 and 1000), requested_paise bigint check (requested_paise > 0),
  sanctioned_paise bigint check (sanctioned_paise > 0), files uuid[] not null default '{}',
  status text not null default 'Submitted' check (status in ('Submitted','Verified','Approved','Rejected','Paid')),
  submitted_by uuid not null references user_profiles, verified_by uuid references user_profiles, approved_by uuid references user_profiles,
  created_at timestamptz not null default now(), check (status not in ('Approved','Paid') or sanctioned_paise is not null));
create table claim_history (id bigint generated always as identity primary key, claim_id uuid not null references benefit_claims, status text not null, actor_name text not null, remark text, at timestamptz not null default now());
alter table benefit_claims enable row level security; alter table claim_history enable row level security;
revoke all on benefit_claims, claim_history from public, anon, authenticated;
revoke all on sequence claim_numbers from public, anon, authenticated;
create trigger no_delete before delete on benefit_claims for each row execute function app.forbid_change();
create trigger fixed before update or delete on claim_history for each row execute function app.forbid_change();

create function public.claim_submit(p_kind text, p_details text, p_requested bigint default null, p_member_no text default '', p_files jsonb default '[]') returns text language plpgsql security definer set search_path = public as $$
declare who uuid; c benefit_claims; f uuid[] := array(select value::uuid from jsonb_array_elements_text(coalesce(p_files,'[]')));
begin
  if app.is_admin() then
    perform app.need('claims.process');
    select id into who from members where society_no = btrim(p_member_no);
    if who is null then perform app.fail('No member has that membership number.'); end if;
  else who := app.me();
  end if;
  if exists (select 1 from files where id = any(f) and owner_member is distinct from who) then raise exception 'Attachment not allowed.' using errcode = '42501'; end if;
  insert into benefit_claims(kind, member_id, details, requested_paise, files, submitted_by) values (p_kind, who, btrim(p_details), p_requested, f, auth.uid()) returning * into c;
  insert into claim_history(claim_id, status, actor_name) values (c.id, 'Submitted', case when app.is_admin() then app.uname() else 'Member' end);
  perform app.log('Claim submitted', c.reference);
  return c.reference;
end $$;
create function public.claim_act(p_id uuid, p_action text, p_amount bigint default null, p_remark text default '') returns text language plpgsql security definer set search_path = public as $$
declare c benefit_claims; next_status text;
begin
  select * into c from benefit_claims where id = p_id for update;
  if p_action = 'verify' then
    perform app.need('claims.process');
    if c.status is distinct from 'Submitted' then perform app.fail('This claim is not awaiting verification.'); end if;
    next_status := 'Verified';
    update benefit_claims set status = next_status, verified_by = auth.uid() where id = c.id;
  elsif p_action = 'approve' then
    perform app.need('claims.approve');
    if c.status is distinct from 'Verified' then perform app.fail('This claim is not awaiting sanction.'); end if;
    if auth.uid() in (c.verified_by, c.submitted_by) then perform app.fail('Maker-checker: another officer must sanction this claim.'); end if;
    if p_amount is null or p_amount <= 0 then perform app.fail('Enter the sanctioned amount.'); end if;
    perform app.within_authority('approval.claim_sanction', p_amount);
    next_status := 'Approved';
    update benefit_claims set status = next_status, sanctioned_paise = p_amount, approved_by = auth.uid() where id = c.id;
  elsif p_action = 'reject' then
    if not (app.has_perm('claims.process') or app.has_perm('claims.approve')) then perform app.need('claims.approve'); end if;
    if c.status is null or c.status not in ('Submitted','Verified') then perform app.fail('This claim can no longer be rejected.'); end if;
    if length(btrim(coalesce(p_remark,''))) < 5 then perform app.fail('Give the reason for rejecting.'); end if;
    next_status := 'Rejected';
    update benefit_claims set status = next_status where id = c.id;
  else perform app.fail('Unknown action.');
  end if;
  insert into claim_history(claim_id, status, actor_name, remark) values (c.id, next_status, app.uname(), nullif(btrim(coalesce(p_remark,'')),''));
  perform app.notify(c.member_id, 'Your claim ' || c.reference || ' is now ' || lower(next_status), '/member/claims');
  perform app.log('Claim ' || lower(next_status), c.reference);
  return next_status;
end $$;
create function public.claim_list() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare mine uuid;
begin
  if app.is_admin() then
    if not (app.has_perm('claims.process') or app.has_perm('claims.approve') or app.has_perm('finance.prepare') or app.has_perm('finance.approve')) then perform app.need('claims.process'); end if;
  else mine := app.me();
  end if;
  return coalesce((select jsonb_agg(x) from (select c.id, c.reference, c.kind, c.status, c.details, c.requested_paise as requested, c.sanctioned_paise as sanctioned, c.created_at::date as date,
      case when mine is null then m.full_name || ' (' || m.society_no || ')' end as member, case when mine is null then to_jsonb(c.files) else '[]' end as files,
      (select jsonb_agg(jsonb_build_object('status', h.status, 'at', h.at::date, 'by', case when mine is null then h.actor_name end, 'remark', h.remark) order by h.id) from claim_history h where h.claim_id = c.id) as history,
      (select jsonb_build_object('id', case when mine is null then v.id end, 'reference', v.reference, 'status', v.status, 'paidOn', v.effective_date) from vouchers v where v.claim_id = c.id and v.status in ('Pending approval','Posted') limit 1) as payment
    from benefit_claims c join members m on m.id = c.member_id where mine is null or c.member_id = mine order by c.created_at desc limit 200) x), '[]');
end $$;

-- Payment of a sanctioned claim.
alter table vouchers drop constraint vouchers_kind_check;
alter table vouchers add constraint vouchers_kind_check check (kind in ('contribution','withdrawal','adjustment','salary_recovery','loan_repayment','reversal','loan_disbursement','benefit_payment'));
alter table vouchers add column claim_id uuid references benefit_claims;
create unique index one_claim_payment on vouchers (claim_id) where status in ('Pending approval','Posted');
alter table voucher_lines drop constraint voucher_lines_component_check;
alter table voucher_lines add constraint voucher_lines_component_check check (component in ('share','thrift','voluntary','mbf','loan_principal','loan_interest','benefit'));

create function public.claim_pay(p_claim uuid, p_paid_on date, p_mode text, p_reference text, p_key text) returns uuid language plpgsql security definer set search_path = public as $$
declare c benefit_claims; v vouchers; ref text := btrim(coalesce(p_reference,''));
begin
  perform app.need('finance.prepare');
  select * into v from vouchers where idempotency_key = p_key;
  if found then return v.id; end if;
  select * into c from benefit_claims where id = p_claim for update;
  if c.status is distinct from 'Approved' then perform app.fail('Only a sanctioned claim can be paid.'); end if;
  if c.approved_by = auth.uid() and app.rule('approval.sanctioner_releases', app.today_ist())->>'allow' is distinct from 'true' then perform app.fail('Maker-checker: the officer who sanctioned the claim cannot pay it.'); end if;
  if p_paid_on is null or p_paid_on > app.today_ist() then perform app.fail('Enter the date the payment was made. It cannot be in the future.'); end if;
  if exists (select 1 from accounting_periods where month = date_trunc('month', p_paid_on)::date and locked) then perform app.fail('The accounting period of the payment date is locked.'); end if;
  if p_mode is null or p_mode not in ('Bank transfer','Cheque','Cash') then perform app.fail('Choose how the payment was made.'); end if;
  if length(ref) not between 2 and 60 then perform app.fail('Enter the reference of the payment.'); end if;
  if exists (select 1 from vouchers where claim_id = c.id and status in ('Pending approval','Posted')) then perform app.fail('A payment is already recorded for this claim.'); end if;
  if exists (select 1 from vouchers where kind = 'benefit_payment' and upper(btrim(source_ref)) = upper(ref) and status <> 'Rejected') then perform app.fail('That payment reference has already been used.'); end if;
  insert into vouchers(kind, effective_date, narration, source_ref, idempotency_key, claim_id, payment_mode, prepared_by)
    values ('benefit_payment', p_paid_on, 'Payment of claim ' || c.reference || ' by ' || lower(p_mode), ref, p_key, c.id, p_mode, auth.uid()) returning * into v;
  insert into voucher_lines(voucher_id, line, member_id, component, amount_paise) values (v.id, 1, c.member_id, 'benefit', c.sanctioned_paise);
  perform app.log('Claim payment prepared', v.reference, jsonb_build_object('claim', c.reference));
  return v.id;
end $$;

-- Approval limit applies to every payment approval; claim payments and their reversals are posted here.
alter function public.voucher_decide(uuid, boolean, text) rename to voucher_decide_loans;
alter function public.voucher_decide_loans(uuid, boolean, text) set schema app;
revoke execute on function app.voucher_decide_loans(uuid, boolean, text) from public, anon, authenticated;
create function public.voucher_decide(p_id uuid, p_approve boolean, p_reason text default null) returns text language plpgsql security definer set search_path = public as $$
declare v vouchers; o vouchers; c benefit_claims;
begin
  perform app.need('finance.approve');
  select * into v from vouchers where id = p_id for update;
  if v.kind = 'reversal' then select * into o from vouchers where id = v.reverses_id for update; end if;
  if p_approve and v.status = 'Pending approval' and v.kind in ('withdrawal','loan_disbursement','benefit_payment') then
    perform app.within_authority('approval.payment', (select sum(abs(amount_paise))::bigint from voucher_lines where voucher_id = v.id)); end if;
  if not p_approve or v.status is distinct from 'Pending approval' or not (v.kind = 'benefit_payment' or o.kind is not distinct from 'benefit_payment') then
    return app.voucher_decide_loans(p_id, p_approve, p_reason);
  end if;
  if v.prepared_by = auth.uid() then perform app.fail('Maker-checker: the preparer cannot approve this transaction.'); end if;
  if exists (select 1 from accounting_periods where month = date_trunc('month', v.effective_date)::date and locked) then perform app.fail('The accounting period is locked.'); end if;
  if v.kind = 'benefit_payment' then
    select * into c from benefit_claims where id = v.claim_id for update;
    if c.status <> 'Approved' then perform app.fail('The claim is no longer awaiting payment.'); end if;
    update benefit_claims set status = 'Paid' where id = c.id;
    insert into claim_history(claim_id, status, actor_name) values (c.id, 'Paid', app.uname());
    perform app.notify(c.member_id, 'Payment on your claim ' || c.reference || ' has been recorded', '/member/claims');
  else
    if o.status <> 'Posted' then perform app.fail('The original transaction is no longer posted.'); end if;
    select * into c from benefit_claims where id = o.claim_id for update;
    update benefit_claims set status = 'Approved' where id = c.id;
    insert into claim_history(claim_id, status, actor_name, remark) values (c.id, 'Approved', app.uname(), 'Payment reversed');
    update vouchers set status = 'Reversed' where id = o.id;
    perform app.notify(c.member_id, 'The payment on your claim ' || c.reference || ' was reversed', '/member/claims');
  end if;
  update vouchers set status = 'Posted', decided_by = auth.uid(), decided_at = now(), decision_reason = nullif(btrim(coalesce(p_reason,'')),'') where id = v.id;
  perform app.log('Claim payment posted', v.reference, jsonb_build_object('claim', c.reference));
  return 'Posted';
end $$;

-- Loan sanction honours the configured limit.
alter function public.loan_advance(uuid, text) rename to loan_advance_base;
alter function public.loan_advance_base(uuid, text) set schema app;
revoke execute on function app.loan_advance_base(uuid, text) from public, anon, authenticated;
create function public.loan_advance(p_id uuid, p_to text) returns void language plpgsql security definer set search_path = public as $$
begin
  if not (app.has_perm('loans.process') or app.has_perm('loans.approve')) then perform app.need('loans.process'); end if;
  if p_to = 'Approved' then perform app.within_authority('approval.loan_sanction', (select amount_paise from loan_applications where id = p_id)); end if;
  perform app.loan_advance_base(p_id, p_to);
end $$;

do $$ declare f text; begin
  foreach f in array array['rule_propose(text,jsonb,text,date)','rule_decide(uuid,boolean,boolean)','rule_list()','claim_submit(text,text,bigint,text,jsonb)','claim_act(uuid,text,bigint,text)','claim_list()','claim_pay(uuid,date,text,text,text)','voucher_decide(uuid,boolean,text)','loan_advance(uuid,text)'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
