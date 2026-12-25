-- Management dashboard. Every card and its drill-down list come from the same rows (app.metric_rows), so they agree by construction.
-- Additive: indexes and functions only. No row is changed or deleted.

create index if not exists ledger_entries_date on ledger_entries (entry_date);
create index if not exists ledger_entries_account on ledger_entries (account_id, entry_date);
create index if not exists loan_transactions_date on loan_transactions (txn_date);
create index if not exists recovery_transactions_date on recovery_transactions (recovered_on);
create index if not exists recovery_transactions_demand on recovery_transactions (demand_id);
create index if not exists monthly_demands_month on monthly_demands (demand_month);

create function app.today_ist() returns date language sql stable set search_path = public as $$ select (now() at time zone 'Asia/Kolkata')::date $$;

-- Which permissions open a list. Totals alone are also visible with "reports".
create function app.metric_perms(p text) returns text[] language sql immutable set search_path = public as $$
  select case
    when p like 'members%' or p like 'photo%' or p like 'nominee\_w%' or p like 'acct%' or p like 'app\_%' then array['members.read']
    when p in ('loans_all','loans_active','loans_closed','loans_closed_period','loan_outstanding','loan_interest_due','loans_sanctioned','loans_disbursed','loan_apps_pending','loan_apps_approve','loan_apps_approved','loans_to_disburse')
      then array['loans.process','loans.approve','financial.read']
    when p like 'bal%' or p like 'demand%' or p in ('principal_recovered','interest_recovered','recovery','settlements','transactions') then array['financial.read']
    when p like 'grv%' or p = 'corrections' then array['grievances.manage']
    when p like 'docs%' then array['documents.read']
    when p = 'nomination_pending' then array['nominees.write','nominees.approve']
    when p = 'content_pending' then array['content.edit','content.publish']
    when p in ('import_failed','unreconciled') then array['imports.stage','imports.approve']
    else array['nobody'] end $$;

-- Why a figure cannot be given, or null. A missing record is never reported as zero.
create function app.metric_unavailable(p text, hi date) returns text language plpgsql stable security definer set search_path = public as $$
begin
  if p in ('loans_overdue') then return 'No repayment schedule is recorded.'; end if;
  if p = 'welfare_paid' then return 'Welfare payment amounts are not recorded.'; end if;
  if p in ('cash_bank','income_expenditure') then return 'No verified accounting ledger is held in this system.'; end if;
  if p = 'settlements' and not exists (select 1 from settlement_requests where settled_paise is not null) then return 'No settlement amount has been recorded.'; end if;
  if p like 'bal%' and hi < (select min(entry_date) from ledger_entries) then return 'No ledger records exist for that date.'; end if;
  if p = 'loan_interest_due' and hi < app.today_ist() then return 'Only today''s interest due is recorded, not past values.'; end if;
  if p = 'loan_outstanding' and hi < app.today_ist() and exists (select 1 from loan_accounts l where l.sanctioned_paise - coalesce((select sum(principal_paise) from loan_transactions t where t.loan_id = l.id), 0) <> l.outstanding_principal_paise)
    then return 'Loan history does not reconcile with current balances, so a past figure cannot be derived.'; end if;
  return null;
end $$;

create type app.metric_row as (id text, name text, society_no text, employee_code text, ref text, category text, account text, direction text, status text, detail text, on_date date, amount bigint, link text);

create function app.metric_rows(p text, lo date, hi date) returns setof app.metric_row language plpgsql stable security definer set search_path = public as $$
declare past boolean := hi < app.today_ist(); mlo date := date_trunc('month', lo)::date;
begin
  if app.metric_unavailable(p, hi) is not null then return; end if;

  if p like 'members%' or p like 'photo%' or p like 'nominee\_w%' or p like 'acct%' then
    return query
    select m.id::text, m.full_name, m.society_no, s.employee_id, m.society_no, s.service_status, null::text, null::text, m.status, s.unit, m.admission_date, null::bigint, '/admin/members/' || m.id
    from members m left join member_service_details s on s.member_id = m.id left join member_logins l on l.member_id = m.id
    where case p
      when 'members' then true
      when 'members_active' then m.status = 'Active'
      when 'members_inactive' then m.status = 'Inactive'
      when 'members_closed' then m.status = 'Closed'
      when 'members_serving' then s.service_status = 'Serving'
      when 'members_retired' then s.service_status = 'Retired'
      when 'members_new' then m.admission_date between lo and hi
      when 'photo_with' then exists (select 1 from member_photographs f where f.member_id = m.id and f.approved and f.replaced_at is null)
      when 'photo_without' then not exists (select 1 from member_photographs f where f.member_id = m.id and f.approved and f.replaced_at is null)
      when 'nominee_with' then exists (select 1 from nomination_versions v join nominees n on n.version_id = v.id where v.member_id = m.id and v.active)
      when 'nominee_without' then not exists (select 1 from nomination_versions v join nominees n on n.version_id = v.id where v.member_id = m.id and v.active)
      when 'acct_provisioned' then l.member_id is not null
      when 'acct_activated' then l.status = 'active' and not l.must_change
      when 'acct_pending' then l.status = 'active' and l.must_change
      when 'acct_none' then l.member_id is null
      else false end;

  elsif p like 'bal%' then
    return query
    select a.id::text, m.full_name, m.society_no, s.employee_id, m.society_no, null::text, a.account_type, null::text, m.status, t.name, hi,
      (a.opening_paise + coalesce((select sum(case when e.kind = 'withdrawal' then -e.amount_paise else e.amount_paise end) from ledger_entries e where e.account_id = a.id and e.entry_date <= hi), 0))::bigint,
      '/admin/members/' || m.id
    from financial_accounts a join members m on m.id = a.member_id join account_types t on t.code = a.account_type left join member_service_details s on s.member_id = m.id
    where case p when 'bal_savings' then a.account_type in ('share','thrift','voluntary') else a.account_type = substr(p, 5) end;

  elsif p in ('loans_all','loans_active','loans_closed','loans_closed_period','loan_outstanding','loan_interest_due','loans_sanctioned','loans_disbursed') then
    return query
    select l.id::text, m.full_name, m.society_no, s.employee_id, l.reference, c.name, null::text, null::text, case when l.closed_on is null then 'Active' else 'Closed' end, c.name,
      case p when 'loans_disbursed' then l.disbursed_on when 'loans_closed_period' then l.closed_on else l.sanctioned_on end,
      case p
        when 'loan_outstanding' then case when past then l.sanctioned_paise - coalesce((select sum(t.principal_paise) from loan_transactions t where t.loan_id = l.id and t.txn_date <= hi), 0) else l.outstanding_principal_paise end
        when 'loan_interest_due' then l.interest_due_paise
        else l.sanctioned_paise end::bigint,
      '/admin/members/' || m.id
    from loan_accounts l join members m on m.id = l.member_id join loan_schemes c on c.id = l.scheme_id left join member_service_details s on s.member_id = m.id
    where case p
      when 'loans_all' then true
      when 'loans_active' then l.closed_on is null
      when 'loans_closed' then l.closed_on is not null
      when 'loans_closed_period' then l.closed_on between lo and hi
      when 'loan_outstanding' then case when past then l.disbursed_on <= hi and (l.closed_on is null or l.closed_on > hi) else l.closed_on is null end
      when 'loan_interest_due' then l.closed_on is null and l.interest_due_paise <> 0
      when 'loans_sanctioned' then l.sanctioned_on between lo and hi
      when 'loans_disbursed' then l.disbursed_on between lo and hi end;

  elsif p in ('principal_recovered','interest_recovered') then
    return query
    select t.id::text, m.full_name, m.society_no, s.employee_id, l.reference, c.name, null::text, 'Money in', 'Posted', t.source_ref, t.txn_date,
      case p when 'principal_recovered' then t.principal_paise else t.interest_paise end, '/admin/members/' || m.id
    from loan_transactions t join loan_accounts l on l.id = t.loan_id join loan_schemes c on c.id = l.scheme_id join members m on m.id = t.member_id left join member_service_details s on s.member_id = m.id
    where t.txn_date between lo and hi and case p when 'principal_recovered' then t.principal_paise <> 0 else t.interest_paise <> 0 end;

  elsif p = 'recovery' then
    return query
    select r.id::text, m.full_name, m.society_no, s.employee_id, coalesce(r.source_ref, 'REC-' || r.id), case when r.exceptional then 'Exceptional' else 'Monthly' end, null::text, 'Money in', 'Posted',
      'Against ' || to_char(d.demand_month, 'Mon YYYY'), r.recovered_on, r.amount_paise, '/admin/members/' || m.id
    from recovery_transactions r join monthly_demands d on d.id = r.demand_id join members m on m.id = r.member_id left join member_service_details s on s.member_id = m.id
    where r.recovered_on between lo and hi;

  elsif p like 'demand%' then
    -- Demand for months in the period, with what has been recovered against each demand by the end date.
    return query
    select d.id::text, m.full_name, m.society_no, s.employee_id, m.society_no, s.unit, null::text, null::text,
      case when x.got >= d.total_paise then 'Recovered' when x.got > 0 then 'Part recovered' else 'Pending' end, to_char(d.demand_month, 'Mon YYYY'), d.demand_month,
      case p when 'demand' then d.total_paise when 'demand_recovered' then x.got else greatest(d.total_paise - x.got, 0) end::bigint, '/admin/members/' || m.id
    from monthly_demands d join members m on m.id = d.member_id left join member_service_details s on s.member_id = m.id
      cross join lateral (select coalesce(sum(amount_paise), 0)::bigint got from recovery_transactions r where r.demand_id = d.id and r.recovered_on <= hi) x
    where not d.stopped and d.demand_month between mlo and hi and case p when 'demand_pending' then d.total_paise > x.got when 'demand_recovered' then x.got <> 0 else true end;

  elsif p = 'settlements' then
    return query
    select q.request_id::text, m.full_name, m.society_no, s.employee_id, r.reference, r.category, null::text, 'Money out', r.status::text, null::text, q.settled_on, q.settled_paise, '/admin/members/' || m.id
    from settlement_requests q join service_requests r on r.id = q.request_id join members m on m.id = q.member_id left join member_service_details s on s.member_id = m.id
    where q.settled_on between lo and hi;

  elsif p = 'transactions' then
    -- A register of posted entries. Columns of different kinds are not added together.
    return query
    select 'L' || e.id, m.full_name, m.society_no, s.employee_id, coalesce(e.source_ref, 'LE-' || e.id), initcap(e.kind), a.account_type,
      case when e.kind = 'withdrawal' or e.amount_paise < 0 then 'Money out' else 'Money in' end,
      case when e.kind = 'reversal' then 'Reversal' when exists (select 1 from ledger_entries v where v.reverses_id = e.id) then 'Reversed' else 'Posted' end,
      e.narration, e.entry_date, abs(e.amount_paise), '/admin/members/' || m.id
    from ledger_entries e join financial_accounts a on a.id = e.account_id join members m on m.id = e.member_id left join member_service_details s on s.member_id = m.id where e.entry_date between lo and hi
    union all
    select 'P' || t.id, m.full_name, m.society_no, s.employee_id, l.reference, case when t.reverses_id is null then 'Loan repayment' else 'Reversal' end, 'loan', 'Money in',
      case when t.reverses_id is not null then 'Reversal' when exists (select 1 from loan_transactions v where v.reverses_id = t.id) then 'Reversed' else 'Posted' end,
      'Principal ' || to_char(t.principal_paise / 100.0, 'FM999999990.00') || ', interest ' || to_char(t.interest_paise / 100.0, 'FM999999990.00'), t.txn_date, abs(t.principal_paise + t.interest_paise), '/admin/members/' || m.id
    from loan_transactions t join loan_accounts l on l.id = t.loan_id join members m on m.id = t.member_id left join member_service_details s on s.member_id = m.id where t.txn_date between lo and hi
    union all
    select 'D' || l.id, m.full_name, m.society_no, s.employee_id, l.reference, 'Loan disbursement', 'loan', 'Money out', 'Posted', c.name, l.disbursed_on, l.sanctioned_paise, '/admin/members/' || m.id
    from loan_accounts l join loan_schemes c on c.id = l.scheme_id join members m on m.id = l.member_id left join member_service_details s on s.member_id = m.id where l.disbursed_on between lo and hi;

  elsif p like 'app\_%' then
    return query
    select a.id::text, a.full_name, null::text, a.employee_id, a.reference, a.channel, null::text, null::text, a.status,
      (select display_name from user_profiles where id = a.assigned_to), a.submitted_at::date, null::bigint, '/admin/applications/' || a.reference
    from membership_applications a
    where case p when 'app_new' then a.status = 'Submitted' when 'app_verified' then a.status = 'Verified' when 'app_open' then a.status in ('Submitted','Verified')
      when 'app_period' then (a.submitted_at at time zone 'Asia/Kolkata')::date between lo and hi else false end;

  elsif p like 'loan_apps%' or p = 'loans_to_disburse' then
    return query
    select a.id::text, m.full_name, m.society_no, s.employee_id, a.reference, c.name, null::text, null::text, a.stage::text, a.purpose, a.created_at::date, a.amount_paise, '/admin/loans'
    from loan_applications a join members m on m.id = a.member_id join loan_schemes c on c.id = a.scheme_id left join member_service_details s on s.member_id = m.id
    where case p when 'loan_apps_pending' then a.stage::text in ('Submitted','Under document verification','Under eligibility verification','Surety verification','Pending approval')
      when 'loan_apps_approve' then a.stage::text = 'Pending approval' when 'loan_apps_approved' then a.stage::text in ('Approved','Disbursed') when 'loans_to_disburse' then a.stage::text = 'Approved' else false end;

  elsif p like 'grv%' or p = 'corrections' then
    return query
    select g.id::text, m.full_name, m.society_no, s.employee_id, g.reference, g.category, null::text, null::text, g.status::text, g.subject, g.created_at::date, null::bigint, '/admin/grievances/' || g.reference
    from grievances g join members m on m.id = g.member_id left join member_service_details s on s.member_id = m.id join grievance_categories c on c.name = g.category
    where case p when 'grv_pending' then g.status::text in ('Submitted','Under Review','Additional Information Required')
      when 'grv_unassigned' then g.assigned_to is null and g.status::text in ('Submitted','Under Review','Additional Information Required')
      when 'grv_review' then g.status::text = 'Under Review'
      when 'corrections' then c.kind = 'correction' and g.status::text in ('Submitted','Under Review','Additional Information Required')
      when 'grv_period' then (g.created_at at time zone 'Asia/Kolkata')::date between lo and hi else false end;

  elsif p like 'docs%' then
    return query
    select d.id::text, coalesce(d.fields->>'name', t.title), mm.society_no, d.fields->>'employeeId', d.reference, t.title, null::text, null::text, d.status,
      'Reading: ' || d.ocr_status, d.uploaded_at::date, null::bigint, '/admin/documents/' || d.reference
    from digi_documents d join document_templates t using (category) left join members mm on mm.id = d.member_id left join membership_applications ap on ap.id = d.application_id
    where case p when 'docs_uploaded' then (d.uploaded_at at time zone 'Asia/Kolkata')::date between lo and hi
      when 'docs_ocr_pending' then d.ocr_status = 'Not run' and d.status = 'Uploaded'
      when 'docs_extracted' then d.ocr_status = 'Done'
      when 'docs_review' then d.status in ('Uploaded','Review')
      when 'docs_verification' then ap.status = 'Submitted'
      when 'docs_approved' then d.status = 'Approved' or ap.status = 'Approved'
      when 'docs_failed' then d.ocr_status = 'Failed' else false end;

  elsif p = 'nomination_pending' then
    return query
    select v.id::text, m.full_name, m.society_no, s.employee_id, m.society_no, 'Nomination', null::text, null::text, 'Awaiting approval', 'Version ' || v.version, v.effective_from, null::bigint, '/admin/nominees'
    from nomination_versions v join members m on m.id = v.member_id left join member_service_details s on s.member_id = m.id where v.approved_by is null and not v.active;

  elsif p = 'content_pending' then
    return query
    select c.id::text, c.title, null::text, null::text, c.type, c.category, null::text, null::text, c.state::text, null::text, c.publish_date, null::bigint, '/admin/content/' || c.id
    from content_items c where c.state in ('Under review','Approved');

  elsif p = 'import_failed' then
    return query
    select e.id::text, b.file_name, null::text, null::text, 'Line ' || e.line, b.kind, null::text, null::text, b.status, e.message, b.created_at::date, null::bigint, '/admin/imports'
    from import_validation_errors e join import_batches b on b.id = e.batch_id where b.status <> 'Discarded';

  elsif p = 'unreconciled' then
    return query
    select r.id::text, m.full_name, m.society_no, null::text, b.file_name, r.field, null::text, null::text, 'Unresolved', 'Ledger and file differ', b.created_at::date,
      (coalesce(r.source_paise, 0) - coalesce(r.ledger_paise, 0))::bigint, '/admin/imports'
    from reconciliation_records r join import_batches b on b.id = r.batch_id left join members m on m.id = r.member_id where r.resolved_by is null;
  end if;
end $$;
revoke execute on function app.metric_rows(text, date, date), app.metric_unavailable(text, date), app.metric_perms(text), app.today_ist() from public, anon, authenticated;

create function app.may(p_perms text[]) returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from unnest(p_perms) x where app.has_perm(x)) $$;
revoke execute on function app.may(text[]) from public, anon, authenticated;

create function public.admin_dashboard(p_from date, p_to date) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare hi date := least(coalesce(p_to, app.today_ist()), app.today_ist()); lo date := coalesce(p_from, date '2000-01-01');
  k text; n bigint; total bigint; why text; cards jsonb := '{}'; charts jsonb := '{}'; money boolean; mstart date;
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
    select count(*), sum(amount) into n, total from app.metric_rows(k, lo, hi);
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
    'recent', case when app.has_perm('financial.read') then coalesce((select jsonb_agg(to_jsonb(z)) from (select * from app.metric_rows('transactions', lo, hi) order by on_date desc, id desc limit 8) z), '[]') end,
    'activity', case when app.has_perm('audit.read') then coalesce((select jsonb_agg(z) from (select at, action, target, coalesce((select display_name from user_profiles u where u.id = a.actor),'System') actor from audit_logs a order by id desc limit 8) z), '[]') end);
end $$;

-- One page of the rows behind a card. p_all returns them for export, which needs no extra right but is written to the audit log.
create function public.admin_drill(p_metric text, p_from date, p_to date, p_q text default '', p_category text default '', p_account text default '', p_status text default '',
  p_sort text default 'date', p_dir text default 'desc', p_page int default 1, p_all boolean default false) returns jsonb language plpgsql security definer set search_path = public as $$
declare hi date := least(coalesce(p_to, app.today_ist()), app.today_ist()); lo date := coalesce(p_from, date '2000-01-01'); r jsonb;
begin
  if not app.may(app.metric_perms(p_metric)) then raise exception 'You do not have permission for this list.' using errcode = '42501'; end if;
  if lo > hi then lo := hi; end if;
  with base as (select * from app.metric_rows(p_metric, lo, hi)),
  f as (select * from base b where (p_q = '' or strpos(lower(concat_ws(' ', b.name, b.society_no, b.employee_code, b.ref, b.detail)), lower(p_q)) > 0)
      and (p_category = '' or b.category = p_category) and (p_account = '' or b.account = p_account) and (p_status = '' or b.status = p_status)),
  s as (select f.*, row_number() over (order by
      case when p_dir = 'asc' then case p_sort when 'name' then lower(f.name) when 'ref' then f.ref when 'status' then f.status end end asc,
      case when p_dir = 'desc' then case p_sort when 'name' then lower(f.name) when 'ref' then f.ref when 'status' then f.status end end desc,
      case when p_dir = 'asc' then case p_sort when 'amount' then f.amount::numeric when 'date' then (f.on_date - date '2000-01-01')::numeric end end asc,
      case when p_dir = 'desc' then case p_sort when 'amount' then f.amount::numeric when 'date' then (f.on_date - date '2000-01-01')::numeric end end desc nulls last, f.id) rn from f)
  select jsonb_build_object('from', lo, 'to', hi, 'count', (select count(*) from f), 'amount', (select sum(amount) from f), 'unavailable', app.metric_unavailable(p_metric, hi),
    'categories', coalesce((select jsonb_agg(distinct category) from base where category is not null), '[]'),
    'accounts', coalesce((select jsonb_agg(distinct account) from base where account is not null), '[]'),
    'statuses', coalesce((select jsonb_agg(distinct status) from base where status is not null), '[]'),
    'rows', coalesce((select jsonb_agg(to_jsonb(s) - 'rn' || jsonb_build_object('employee_code', case when app.has_perm('members.read') then s.employee_code end) order by rn) from s
      where case when p_all then rn <= 20000 else rn > (greatest(p_page, 1) - 1) * 25 and rn <= greatest(p_page, 1) * 25 end), '[]')) into r;
  if p_all then perform app.log('Dashboard list exported', p_metric, jsonb_build_object('from', lo, 'to', hi, 'rows', r->'count')); end if;
  return r;
end $$;

revoke execute on function public.admin_dashboard(date, date), public.admin_drill(text, date, date, text, text, text, text, text, text, int, boolean) from public, anon;
grant execute on function public.admin_dashboard(date, date), public.admin_drill(text, date, date, text, text, text, text, text, text, int, boolean) to authenticated;
