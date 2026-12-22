-- Read-only counts and reconciliation for the demonstration dataset.
select jsonb_build_object(
 'members',(select count(*) from members),'nominees',(select count(*) from nominees),'loans',(select count(*) from loan_accounts),'loans_closed',(select count(*) from loan_accounts where closed_on is not null),
 'ledger',(select count(*) from ledger_entries),'loan_txns',(select count(*) from loan_transactions),'demands',(select count(*) from monthly_demands),'recoveries',(select count(*) from recovery_transactions),
 'sureties_active',(select count(*) from sureties where released_on is null),'sureties_released',(select count(*) from sureties where released_on is not null),
 'grievances',(select count(*) from grievances),'applications',(select jsonb_object_agg(k,n) from (select channel||'/'||status k, count(*) n from membership_applications group by 1) a),
 'register',(select count(*) from correspondence),'notifications',(select count(*) from notifications),'content',(select count(*) from content_items),
 'loan_mismatch',(select count(*) from loan_accounts l where outstanding_principal_paise <> sanctioned_paise - coalesce((select sum(principal_paise) from loan_transactions t where t.loan_id=l.id),0)),
 'recovery_mismatch',(select count(*) from recovery_transactions r join monthly_demands d on d.id=r.demand_id where r.amount_paise <> coalesce((select sum(amount_paise) from ledger_entries e where e.member_id=d.member_id and e.entry_date=d.demand_month+27 and e.kind='contribution'),0)+coalesce((select sum(principal_paise+interest_paise) from loan_transactions t where t.member_id=d.member_id and t.txn_date=d.demand_month+27),0)),
 'over_recovered',(select count(*) from monthly_demands d join recovery_transactions r on r.demand_id=d.id where r.amount_paise > d.total_paise),
 'fully',(select count(*) from monthly_demands d join recovery_transactions r on r.demand_id=d.id where d.demand_month='2026-11-01' and r.amount_paise=d.total_paise),
 'partial_nov',(select count(*) from monthly_demands d join recovery_transactions r on r.demand_id=d.id where d.demand_month='2026-11-01' and r.amount_paise<d.total_paise),
 'pending_nov',(select count(*) from monthly_demands d where d.demand_month='2026-11-01' and not exists(select 1 from recovery_transactions r where r.demand_id=d.id)),
 'demo1',(select jsonb_build_object('balances',(select jsonb_object_agg(fa.account_type,(fa.opening_paise+coalesce((select sum(amount_paise) from ledger_entries e where e.account_id=fa.id),0))/100.0) from financial_accounts fa where fa.member_id=m.id),
   'loans',(select jsonb_object_agg(reference, outstanding_principal_paise/100.0) from loan_accounts where member_id=m.id),
   'nov_demand',(select total_paise/100.0 from monthly_demands where member_id=m.id and demand_month='2026-11-01'),
   'nov_recovered',(select amount_paise/100.0 from recovery_transactions where member_id=m.id and recovered_on='2026-11-28'),
   'transactions',(select count(*) from ledger_entries where member_id=m.id)+(select count(*) from loan_transactions where member_id=m.id)+(select count(*) from recovery_transactions where member_id=m.id))
  from members m where society_no='DEMO-0001')) as dataset;
-- Fingerprint of the generated rows, to compare one database with another.
select md5(concat(
 (select string_agg(concat_ws('|',society_no,full_name,date_of_birth,mobile,status),';' order by society_no) from members),
 (select string_agg(concat_ws('|',source_ref,amount_paise,entry_date),';' order by source_ref) from ledger_entries),
 (select string_agg(concat_ws('|',source_ref,principal_paise,interest_paise,txn_date),';' order by source_ref) from loan_transactions),
 (select string_agg(concat_ws('|',reference,sanctioned_paise,outstanding_principal_paise,closed_on),';' order by reference) from loan_accounts),
 (select string_agg(concat_ws('|',source_ref,amount_paise),';' order by source_ref) from recovery_transactions),
 (select string_agg(concat_ws('|',reference,status,subject),';' order by reference) from grievances),
 (select string_agg(concat_ws('|',reference,status,full_name,employee_id),';' order by reference) from membership_applications),
 (select string_agg(concat_ws('|',title,body),';' order by title) from content_items),
 (select string_agg(title,';' order by title) from content_translations))) as fingerprint;
