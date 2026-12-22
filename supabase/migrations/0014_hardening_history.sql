-- Security Advisor: fix the search path of the helper functions that lacked one.
alter function app.check_loan_stage() set search_path = public, pg_temp;
alter function app.check_nomination_total() set search_path = public, pg_temp;
alter function app.fail(text) set search_path = public, pg_temp;
alter function app.forbid_change() set search_path = public, pg_temp;
alter function app.lock_active_nominees() set search_path = public, pg_temp;
alter function app.next_ok(content_state, content_state) set search_path = public, pg_temp;

-- A database marked as holding fictional data must never also hold real members.
create function app.fictional() returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select value = 'true'::jsonb from app_settings where key = 'fictional_data'), false) $$;
create function app.guard_fictional_member() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if app.fictional() and new.society_no not like 'DEMO-%' then perform app.fail('This is a demonstration database: society numbers must start with DEMO-. Do not enter real members.'); end if;
  return new;
end $$;
create trigger fictional_only before insert or update of society_no on members for each row execute function app.guard_fictional_member();
create function app.guard_fictional_flag() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.key = 'fictional_data' and new.value = 'true'::jsonb and exists (select 1 from members where society_no not like 'DEMO-%') then
    perform app.fail('Real members exist. This database cannot be marked as demonstration data.'); end if;
  return new;
end $$;
create trigger fictional_flag before insert or update on app_settings for each row execute function app.guard_fictional_flag();
revoke execute on function app.fictional(), app.guard_fictional_member(), app.guard_fictional_flag() from public, anon, authenticated;

-- The public site shows a demonstration notice when the database says its records are fictional.
create or replace function public.public_extras() returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('applicationsOpen', coalesce((select value = 'true'::jsonb from app_settings where key = 'online_applications'), false),
    'fictional', app.fictional(),
    'committees', app.committees(false),
    'photos', coalesce((select jsonb_agg(jsonb_build_object('contentId', g.content_id, 'fileId', g.file_id, 'alt', g.alt_text) order by c.publish_date desc, g.sort_order)
      from event_gallery_images g join content_items c on c.id = g.content_id
      where c.state = 'Published' and g.file_id is not null and (c.expires_on is null or c.expires_on >= current_date) and (c.audience = 'public' or app.member_id() is not null)), '[]')) $$;

-- Transaction history with a reference, credit or debit, running balances and status. Same access rule as before.
create or replace function public.member_history(p_member uuid default null, p_from date default null, p_to date default null) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare who uuid := app.member_id();
begin
  if not (who is not null and not app.is_admin()) then perform app.need('financial.read'); who := p_member; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('date', t.d, 'source', t.source, 'account', t.account, 'detail', t.detail, 'amount', t.amount, 'ref', t.ref,
      'id', t.uid, 'type', t.type, 'opening', t.opening, 'closing', t.closing, 'status', t.status) order by t.d desc, t.source, t.n desc) from (
    select e.entry_date d, 'Savings' source, ty.name account, e.narration || ' (' || e.kind || ')' detail, e.amount_paise amount, e.source_ref ref, e.id n,
      'SAV-' || lpad(e.id::text, 6, '0') uid, case when e.amount_paise < 0 then 'Debit' else 'Credit' end type,
      fa.opening_paise + sum(e.amount_paise) over w - e.amount_paise opening, fa.opening_paise + sum(e.amount_paise) over w closing,
      case when exists (select 1 from ledger_entries r where r.reverses_id = e.id) then 'Reversed' else 'Posted' end status
      from ledger_entries e join financial_accounts fa on fa.id = e.account_id join account_types ty on ty.code = fa.account_type where e.member_id = who
      window w as (partition by e.account_id order by e.entry_date, e.id)
    union all
    select x.txn_date, 'Loan repayment', l.reference, 'Principal ' || to_char(x.principal_paise / 100.0, 'FM99999999990.00') || ', interest ' || to_char(x.interest_paise / 100.0, 'FM99999999990.00'),
      x.principal_paise + x.interest_paise, x.source_ref, x.id, 'LRP-' || lpad(x.id::text, 6, '0'), 'Credit',
      l.sanctioned_paise - sum(x.principal_paise) over w + x.principal_paise, l.sanctioned_paise - sum(x.principal_paise) over w,
      case when exists (select 1 from loan_transactions r where r.reverses_id = x.id) then 'Reversed' else 'Posted' end
      from loan_transactions x join loan_accounts l on l.id = x.loan_id where x.member_id = who
      window w as (partition by x.loan_id order by x.txn_date, x.id)
    union all
    select l.disbursed_on, 'Loan disbursement', l.reference, 'Loan amount disbursed', l.sanctioned_paise, l.reference, 0, l.reference || '/D', 'Debit', 0, l.sanctioned_paise, 'Posted'
      from loan_accounts l where l.member_id = who and l.disbursed_on is not null
    union all
    select r.recovered_on, 'Salary recovery', to_char(md.demand_month, 'Mon YYYY'), 'Recovered against monthly demand', r.amount_paise, r.source_ref, r.id,
      'RCV-' || lpad(r.id::text, 6, '0'), 'Debit', null, null, 'Posted'
      from recovery_transactions r join monthly_demands md on md.id = r.demand_id where r.member_id = who
  ) t where (p_from is null or t.d >= p_from) and (p_to is null or t.d <= p_to)), '[]');
end $$;
