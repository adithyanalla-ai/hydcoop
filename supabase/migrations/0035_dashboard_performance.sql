-- The management dashboard took about 1.8 seconds on 10,000 members and 720,000 ledger entries: each balance card
-- summed the ledger account by account, and the eight recent transactions were found by building the whole register.
-- The figures are unchanged; the drill-down lists still come from app.metric_rows.
create index if not exists ledger_entries_date on ledger_entries (entry_date);

create function app.balance_totals(hi date) returns jsonb language sql stable security definer set search_path = public as $$
  with sums as (select account_id, sum(case when kind = 'withdrawal' then -amount_paise else amount_paise end) s from ledger_entries where entry_date <= hi group by account_id),
  per as (select a.account_type, count(*) n, sum(a.opening_paise + coalesce(x.s, 0))::bigint total
    from financial_accounts a join members m on m.id = a.member_id join account_types t on t.code = a.account_type left join sums x on x.account_id = a.id group by a.account_type),
  cards as (select 'bal_' || account_type k, n, total from per
    union all select 'bal_savings', coalesce(sum(n), 0), sum(total)::bigint from per where account_type in ('share','thrift','voluntary'))
  select coalesce(jsonb_object_agg(k, jsonb_build_array(n, total)), '{}') from cards
$$;

create function app.recent_transactions(lo date, hi date) returns setof app.metric_row language sql stable security definer set search_path = public as $$
  (select 'L' || e.id, m.full_name, m.society_no, s.employee_id, coalesce(e.source_ref, 'LE-' || e.id), initcap(e.kind), a.account_type,
      case when e.kind = 'withdrawal' or e.amount_paise < 0 then 'Money out' else 'Money in' end,
      case when e.kind = 'reversal' then 'Reversal' when exists (select 1 from ledger_entries v where v.reverses_id = e.id) then 'Reversed' else 'Posted' end,
      e.narration, e.entry_date, abs(e.amount_paise), '/admin/members/' || m.id
    from ledger_entries e join financial_accounts a on a.id = e.account_id join members m on m.id = e.member_id left join member_service_details s on s.member_id = m.id where e.entry_date between lo and hi
      and e.entry_date >= coalesce((select x.entry_date from ledger_entries x where x.entry_date between lo and hi order by x.entry_date desc offset 7 limit 1), lo) order by e.entry_date desc, ('L' || e.id) desc limit 8)
  union all
  (select 'P' || t.id, m.full_name, m.society_no, s.employee_id, l.reference, case when t.reverses_id is null then 'Loan repayment' else 'Reversal' end, 'loan', 'Money in',
      case when t.reverses_id is not null then 'Reversal' when exists (select 1 from loan_transactions v where v.reverses_id = t.id) then 'Reversed' else 'Posted' end,
      'Principal ' || to_char(t.principal_paise / 100.0, 'FM999999990.00') || ', interest ' || to_char(t.interest_paise / 100.0, 'FM999999990.00'), t.txn_date, abs(t.principal_paise + t.interest_paise), '/admin/members/' || m.id
    from loan_transactions t join loan_accounts l on l.id = t.loan_id join members m on m.id = t.member_id left join member_service_details s on s.member_id = m.id where t.txn_date between lo and hi order by t.txn_date desc, ('P' || t.id) desc limit 8)
  union all
  (select 'D' || l.id, m.full_name, m.society_no, s.employee_id, l.reference, 'Loan disbursement', 'loan', 'Money out', 'Posted', c.name, l.disbursed_on, l.sanctioned_paise, '/admin/members/' || m.id
    from loan_accounts l join loan_schemes c on c.id = l.scheme_id join members m on m.id = l.member_id left join member_service_details s on s.member_id = m.id where l.disbursed_on between lo and hi order by l.disbursed_on desc, ('D' || l.id) desc limit 8)
$$;
revoke execute on function app.balance_totals(date), app.recent_transactions(date, date) from public, anon, authenticated;

create or replace function public.admin_dashboard(p_from date, p_to date) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare hi date := least(coalesce(p_to, app.today_ist()), app.today_ist()); lo date := coalesce(p_from, date '2000-01-01');
  k text; n bigint; total bigint; why text; bal jsonb; cards jsonb := '{}'; charts jsonb := '{}'; money boolean; mstart date;
begin
  if not app.is_admin() then raise exception 'Administrator sign-in required.' using errcode = '42501'; end if;
  if lo > hi then lo := hi; end if;
  foreach k in array array['members','members_active','members_inactive','members_serving','members_retired','members_new','members_closed','photo_with','photo_without','nominee_with','nominee_without','acct_provisioned','acct_activated','acct_pending','acct_none',
    'bal_share','bal_thrift','bal_voluntary','bal_mbf','bal_savings','loan_outstanding','loan_interest_due','loans_sanctioned','loans_disbursed','principal_recovered','interest_recovered','demand','demand_recovered','demand_pending','recovery',
    'loans_overdue','loans_closed_period','welfare_paid','settlements','cash_bank','income_expenditure','loans_all','loans_active','loans_closed','loan_apps_pending','loan_apps_approve','loan_apps_approved','loans_to_disburse',
    'app_new','app_verified','app_open','app_period','nomination_pending','corrections','grv_pending','grv_unassigned','grv_review','grv_period','content_pending','import_failed','unreconciled',
    'docs_uploaded','docs_ocr_pending','docs_extracted','docs_review','docs_verification','docs_approved','docs_failed'] loop
    why := app.metric_unavailable(k, hi);
    if k in ('loans_overdue','welfare_paid','cash_bank','income_expenditure') then
      if app.may(array['financial.read','reports']) then cards := cards || jsonb_build_object(k, jsonb_build_object('unavailable', why, 'open', false)); end if;
      continue;
    end if;
    if not (app.may(app.metric_perms(k)) or app.has_perm('reports')) then continue; end if;
    if k like 'bal%' and why is null then
      -- One pass over the ledger serves all five balance cards.
      if bal is null then bal := app.balance_totals(hi); end if;
      n := coalesce((bal->k->>0)::bigint, 0); total := (bal->k->>1)::bigint;
    else
      select count(*), sum(amount) into n, total from app.metric_rows(k, lo, hi);
    end if;
    cards := cards || jsonb_build_object(k, jsonb_build_object('count', n, 'amount', case when why is null and (k like 'bal%' or k like 'demand%' or k in ('loan_outstanding','loan_interest_due','loans_sanctioned','loans_disbursed','principal_recovered','interest_recovered','recovery','settlements')) then coalesce(total, 0) end,
      'unavailable', why, 'open', app.may(app.metric_perms(k))));
  end loop;

  money := app.may(array['financial.read','reports']);
  mstart := (date_trunc('month', hi) - interval '11 months')::date;
  if money then
    charts := jsonb_build_object(
      'monthly', (select jsonb_agg(jsonb_build_object('month', to_char(g, 'YYYY-MM'),
          'disbursed', coalesce((select sum(sanctioned_paise) from loan_accounts where date_trunc('month', disbursed_on) = g and disbursed_on <= hi), 0),
          'principal', coalesce((select sum(principal_paise) from loan_transactions where date_trunc('month', txn_date) = g and txn_date <= hi), 0),
          'interest', coalesce((select sum(interest_paise) from loan_transactions where date_trunc('month', txn_date) = g and txn_date <= hi), 0),
          'demand', coalesce((select sum(total_paise) from monthly_demands where demand_month = g::date and not stopped), 0),
          'recovered', coalesce((select sum(r.amount_paise) from recovery_transactions r join monthly_demands d on d.id = r.demand_id where d.demand_month = g::date and not d.stopped and r.recovered_on <= hi), 0)) order by g)
        from generate_series(mstart, date_trunc('month', hi), interval '1 month') g),
      'components', (select jsonb_build_object('Share', coalesce(sum(share_paise),0), 'Thrift', coalesce(sum(thrift_paise),0), 'Voluntary thrift', coalesce(sum(voluntary_paise),0), 'MBF', coalesce(sum(mbf_paise),0),
          'Loan principal', coalesce(sum(loan_principal_paise),0), 'Loan interest', coalesce(sum(loan_interest_paise),0), 'Entrance', coalesce(sum(entrance_paise),0), 'Surety', coalesce(sum(surety_recovery_paise),0), 'Other', coalesce(sum(other_paise),0))
        from monthly_demands where not stopped and demand_month between date_trunc('month', lo)::date and hi),
      'units', coalesce((select jsonb_agg(z order by z.demand desc) from (select coalesce(s.unit, 'Unit not recorded') unit, sum(d.total_paise) demand, sum(x.got) recovered
          from monthly_demands d left join member_service_details s on s.member_id = d.member_id cross join lateral (select coalesce(sum(amount_paise),0) got from recovery_transactions r where r.demand_id = d.id and r.recovered_on <= hi) x
          where not d.stopped and d.demand_month between date_trunc('month', lo)::date and hi group by 1) z), '[]'),
      'schemes', coalesce((select jsonb_agg(z order by z.outstanding desc) from (select c.name, count(*) loans, sum(l.outstanding_principal_paise) outstanding from loan_accounts l join loan_schemes c on c.id = l.scheme_id where l.closed_on is null group by 1) z), '[]'));
  end if;
  if app.may(array['members.read','reports']) then
    charts := charts || jsonb_build_object(
      'joins', coalesce((select jsonb_agg(jsonb_build_array(y, c) order by y) from (select extract(year from admission_date)::int y, count(*) c from members where admission_date is not null and admission_date <= hi group by 1) z), '[]'),
      'byUnit', coalesce((select jsonb_agg(jsonb_build_array(u, c) order by c desc) from (select coalesce(s.unit, 'Unit not recorded') u, count(*) c from members m left join member_service_details s on s.member_id = m.id group by 1) z), '[]'));
  end if;

  return jsonb_build_object('from', lo, 'to', hi, 'today', app.today_ist(), 'generatedAt', now(), 'cards', cards, 'charts', charts,
    'importedAsOf', (select max(data_as_of) from integration_status),
    'recent', case when app.has_perm('financial.read') then coalesce((select jsonb_agg(to_jsonb(z)) from (select * from app.recent_transactions(lo, hi) order by on_date desc, id desc limit 8) z), '[]') end,
    'activity', case when app.has_perm('audit.read') then coalesce((select jsonb_agg(z) from (select at, action, target, coalesce((select display_name from user_profiles u where u.id = a.actor),'System') actor from audit_logs a order by id desc limit 8) z), '[]') end);
end $$;
