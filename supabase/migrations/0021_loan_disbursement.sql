-- Loan disbursement goes through the voucher engine: one officer records the payment that was made, a second
-- approves it, and only then does the loan account exist. Status-only and receipt-only routes are closed.
-- Additive. No interest, EMI or repayment-schedule rule is assumed: the rate is the scheme's, nothing is scheduled.

alter table vouchers drop constraint vouchers_kind_check;
alter table vouchers add constraint vouchers_kind_check check (kind in ('contribution','withdrawal','adjustment','salary_recovery','loan_repayment','reversal','loan_disbursement'));
alter table vouchers add column application_id uuid references loan_applications,
  add column payment_mode text check (payment_mode in ('Bank transfer','Cheque','Cash'));
create unique index one_disbursement on vouchers (application_id) where status in ('Pending approval','Posted');
alter table loan_accounts add column cancelled_on date;
create unique index one_loan_per_application on loan_accounts (application_id) where cancelled_on is null;
create sequence loan_numbers;
revoke all on sequence loan_numbers from public, anon, authenticated;

-- Disbursed -> Approved happens only when a disbursement is reversed; loan_advance below refuses it.
create or replace function app.check_loan_stage() returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  if new.stage = old.stage then return new; end if;
  if (old.stage, new.stage) in (('Draft','Submitted'),('Submitted','Under document verification'),('Under document verification','Under eligibility verification'),('Under eligibility verification','Surety verification'),('Surety verification','Pending approval'),('Pending approval','Approved'),('Approved','Disbursed'),('Disbursed','Closed'),('Disbursed','Approved'))
     or (new.stage = 'Rejected' and old.stage in ('Submitted','Under document verification','Under eligibility verification','Surety verification','Pending approval')) then return new; end if;
  raise exception 'invalid loan stage transition % -> %', old.stage, new.stage;
end $$;

alter function public.loan_advance(uuid, text) set schema app;
revoke execute on function app.loan_advance(uuid, text) from public, anon, authenticated;
create function public.loan_advance(p_id uuid, p_to text) returns void language plpgsql security definer set search_path = public as $$
declare a loan_applications;
begin
  select * into a from loan_applications where id = p_id for update;
  if not (app.has_perm('loans.process') or app.has_perm('loans.approve')) then perform app.need('loans.process'); end if;
  if p_to = 'Disbursed' then perform app.fail('Record the payment as a disbursement. A second officer then approves it.'); end if;
  if a.stage = 'Disbursed' and p_to <> 'Closed' then perform app.fail('A disbursed loan can only be undone by reversing its disbursement.'); end if;
  if p_to = 'Closed' and exists (select 1 from loan_accounts where application_id = a.id and cancelled_on is null and closed_on is null) then
    perform app.fail('The loan account still has an amount outstanding.'); end if;
  perform app.loan_advance(p_id, p_to);
end $$;

create function public.disbursement_prepare(p_application uuid, p_paid_on date, p_mode text, p_reference text, p_key text) returns uuid language plpgsql security definer set search_path = public as $$
declare a loan_applications; h loan_application_history; v vouchers; ref text := btrim(coalesce(p_reference,''));
begin
  perform app.need('finance.prepare');
  select * into v from vouchers where idempotency_key = p_key;
  if found then return v.id; end if;
  select * into a from loan_applications where id = p_application for update;
  if not found then perform app.fail('Application not found.'); end if;
  if a.stage <> 'Approved' then perform app.fail('Only a sanctioned (Approved) application can be disbursed.'); end if;
  select * into h from loan_application_history where application_id = a.id and stage = 'Approved' order by id limit 1;
  if h.id is null then perform app.fail('No sanction is recorded for this application.'); end if;
  if h.actor = auth.uid() then perform app.fail('Maker-checker: the officer who sanctioned the loan cannot disburse it.'); end if;
  if p_paid_on is null or p_paid_on > app.today_ist() then perform app.fail('Enter the date the payment was made. It cannot be in the future.'); end if;
  if p_paid_on < (h.at at time zone 'Asia/Kolkata')::date then perform app.fail('The payment date is before the sanction date.'); end if;
  if exists (select 1 from accounting_periods where month = date_trunc('month', p_paid_on)::date and locked) then perform app.fail('The accounting period of the payment date is locked.'); end if;
  if p_mode is null or p_mode not in ('Bank transfer','Cheque','Cash') then perform app.fail('Choose how the payment was made.'); end if;
  if length(ref) not between 2 and 60 then perform app.fail('Enter the bank, cheque or cash voucher reference of the payment.'); end if;
  if exists (select 1 from loan_accounts where application_id = a.id and cancelled_on is null)
     or exists (select 1 from vouchers where application_id = a.id and status in ('Pending approval','Posted')) then
    perform app.fail('A disbursement is already recorded for this application.'); end if;
  if exists (select 1 from vouchers where kind = 'loan_disbursement' and upper(btrim(source_ref)) = upper(ref) and status <> 'Rejected') then
    perform app.fail('That payment reference has already been used.'); end if;
  insert into vouchers(kind, effective_date, narration, source_ref, idempotency_key, application_id, payment_mode, prepared_by)
    values ('loan_disbursement', p_paid_on, 'Disbursement of loan ' || a.reference || ' by ' || lower(p_mode), ref, p_key, a.id, p_mode, auth.uid()) returning * into v;
  insert into voucher_lines(voucher_id, line, member_id, component, amount_paise) values (v.id, 1, a.member_id, 'loan_principal', a.amount_paise);
  perform app.log('Disbursement prepared', v.reference, jsonb_build_object('application', a.reference, 'amount', a.amount_paise));
  return v.id;
end $$;

-- Only one transaction may be reversed as a loan disbursement: one with no repayment against it.
alter function public.voucher_reverse(uuid, text, text) set schema app;
revoke execute on function app.voucher_reverse(uuid, text, text) from public, anon, authenticated;
create function app.loan_untouched(p_voucher uuid) returns void language plpgsql security definer set search_path = public as $$
declare lid uuid := (select loan_id from voucher_lines where voucher_id = p_voucher and line = 1);
begin
  perform 1 from loan_accounts where id = lid for update;
  if exists (select 1 from loan_transactions where loan_id = lid group by loan_id having sum(principal_paise) <> 0 or sum(interest_paise) <> 0)
     or exists (select 1 from voucher_lines l join vouchers v on v.id = l.voucher_id where l.loan_id = lid and v.status = 'Pending approval' and v.kind <> 'reversal') then
    perform app.fail('Repayments are recorded against this loan. Reverse or reject them first.'); end if;
end $$;
revoke execute on function app.loan_untouched(uuid) from public, anon, authenticated;
create function public.voucher_reverse(p_id uuid, p_reason text, p_key text) returns text language plpgsql security definer set search_path = public as $$
begin
  perform app.need('finance.prepare');
  if exists (select 1 from vouchers where id = p_id and kind = 'loan_disbursement' and status = 'Posted') then perform app.loan_untouched(p_id); end if;
  return app.voucher_reverse(p_id, p_reason, p_key);
end $$;

alter function public.voucher_decide(uuid, boolean, text) set schema app;
revoke execute on function app.voucher_decide(uuid, boolean, text) from public, anon, authenticated;
create function public.voucher_decide(p_id uuid, p_approve boolean, p_reason text default null) returns text language plpgsql security definer set search_path = public as $$
declare v vouchers; o vouchers; a loan_applications; l voucher_lines; loan uuid; ref text; sch loan_schemes;
begin
  perform app.need('finance.approve');
  select * into v from vouchers where id = p_id for update;
  if v.kind = 'reversal' then select * into o from vouchers where id = v.reverses_id for update; end if;
  if not p_approve or v.status is distinct from 'Pending approval' or not (v.kind = 'loan_disbursement' or o.kind is not distinct from 'loan_disbursement') then
    return app.voucher_decide(p_id, p_approve, p_reason);
  end if;
  if v.prepared_by = auth.uid() then perform app.fail('Maker-checker: the preparer cannot approve this transaction.'); end if;
  if exists (select 1 from accounting_periods where month = date_trunc('month', v.effective_date)::date and locked) then perform app.fail('The accounting period is locked.'); end if;

  if v.kind = 'loan_disbursement' then
    select * into a from loan_applications where id = v.application_id for update;
    if a.stage <> 'Approved' then perform app.fail('The application is no longer awaiting disbursement.'); end if;
    select * into l from voucher_lines where voucher_id = v.id and line = 1;
    select * into sch from loan_schemes where id = a.scheme_id;
    ref := 'LN-D' || lpad(nextval('public.loan_numbers')::text, 6, '0');
    insert into loan_accounts(reference, member_id, scheme_id, application_id, sanctioned_on, disbursed_on, sanctioned_paise, rate_bps, months, outstanding_principal_paise)
      select ref, a.member_id, a.scheme_id, a.id, (h.at at time zone 'Asia/Kolkata')::date, v.effective_date, l.amount_paise, sch.annual_rate_bps, a.months, l.amount_paise
      from loan_application_history h where h.application_id = a.id and h.stage = 'Approved' order by h.id limit 1 returning id into loan;
    insert into sureties(loan_id, guarantor_member_id, start_date) select loan, m.id, v.effective_date from members m where m.society_no = any(a.sureties) and m.id <> a.member_id;
    update voucher_lines set loan_id = loan where id = l.id;
    update loan_applications set stage = 'Disbursed' where id = a.id;
    insert into loan_application_history(application_id, member_id, stage, actor, actor_name) values (a.id, a.member_id, 'Disbursed', auth.uid(), app.uname());
    perform app.notify(a.member_id, 'Your loan ' || ref || ' has been disbursed', '/member/loans');
    perform app.log('Loan disbursed', v.reference, jsonb_build_object('loan', ref, 'application', a.reference, 'prepared_by', v.prepared_by));
  else
    if o.status <> 'Posted' then perform app.fail('The original transaction is no longer posted.'); end if;
    perform app.loan_untouched(o.id);
    select * into a from loan_applications where id = o.application_id for update;
    select loan_id into loan from voucher_lines where voucher_id = o.id and line = 1;
    -- The account is kept and marked cancelled; without a disbursement date it leaves statements and totals.
    update loan_accounts set outstanding_principal_paise = 0, interest_due_paise = 0, closed_on = app.today_ist(), cancelled_on = app.today_ist(), disbursed_on = null where id = loan;
    update sureties set released_on = app.today_ist() where loan_id = loan and released_on is null;
    update loan_applications set stage = 'Approved' where id = a.id;
    insert into loan_application_history(application_id, member_id, stage, actor, actor_name) values (a.id, a.member_id, 'Approved', auth.uid(), 'Disbursement reversed');
    update vouchers set status = 'Reversed' where id = o.id;
    perform app.notify(a.member_id, 'The disbursement on your application ' || a.reference || ' was reversed', '/member/loans/applications/' || a.reference);
    perform app.log('Disbursement reversed', v.reference, jsonb_build_object('original', o.reference));
  end if;
  update vouchers set status = 'Posted', decided_by = auth.uid(), decided_at = now(), decision_reason = nullif(btrim(coalesce(p_reason,'')),'') where id = v.id;
  return 'Posted';
end $$;

-- Disbursements recorded so far, for the loan screen.
create function public.disbursement_list() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not (app.has_perm('loans.process') or app.has_perm('loans.approve')) then perform app.need('loans.process'); end if;
  return coalesce((select jsonb_agg(jsonb_build_object('applicationId', v.application_id, 'id', v.id, 'reference', v.reference, 'status', v.status) order by v.prepared_at)
    from vouchers v where v.kind = 'loan_disbursement' and v.status in ('Pending approval','Posted')), '[]');
end $$;

-- Recoveries are posted only through the voucher engine. Earlier receipt records stay as they are.
alter function public.import_decide(uuid, boolean, date) set schema app;
revoke execute on function app.import_decide(uuid, boolean, date) from public, anon, authenticated;
create function public.import_decide(p_batch uuid, p_accept boolean, p_as_of date default current_date) returns int language plpgsql security definer set search_path = public as $$
begin
  if p_accept and exists (select 1 from import_batches where id = p_batch and kind = 'recoveries') then
    perform app.need('imports.approve');
    perform app.fail('Recoveries are no longer posted by import. Use Posting and approvals, so balances and receipts change together.');
  end if;
  return app.import_decide(p_batch, p_accept, p_as_of);
end $$;

revoke execute on function public.loan_advance(uuid, text), public.disbursement_prepare(uuid, date, text, text, text), public.voucher_reverse(uuid, text, text),
  public.voucher_decide(uuid, boolean, text), public.disbursement_list(), public.import_decide(uuid, boolean, date) from public, anon;
grant execute on function public.loan_advance(uuid, text), public.disbursement_prepare(uuid, date, text, text, text), public.voucher_reverse(uuid, text, text),
  public.voucher_decide(uuid, boolean, text), public.disbursement_list(), public.import_decide(uuid, boolean, date) to authenticated;
