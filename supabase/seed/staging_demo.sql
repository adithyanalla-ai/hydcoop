-- ENTIRELY FICTIONAL demonstration data for a STAGING project. No real person, member, official or society record.
-- Safe to run again: ids are derived from keys and every insert skips what already exists. Nothing is deleted.
-- Amounts are paise. Reporting date 30 November 2026. Creates no passwords: see scripts/seed-staging-accounts.mjs.
do $$ begin
  if exists (select 1 from members where society_no not like 'DEMO-%') then raise exception 'This database holds non-demonstration members. Not seeding.'; end if;
end $$;

insert into app_settings(key, value) values ('fictional_data','true'), ('online_applications','true') on conflict (key) do update set value = excluded.value;

-- Actors for maker-checker history. They have no password and no role, so nobody can sign in as them.
insert into auth.users(id, email) select md5('officer:'||r)::uuid, r||'.fixture@demo.invalid' from unnest(array['staff','accounts','manager','content']) r on conflict (id) do nothing;
do $$ begin
  if exists (select 1 from information_schema.columns where table_schema='auth' and table_name='users' and column_name='confirmation_token') then
    update auth.users set instance_id='00000000-0000-0000-0000-000000000000', aud='authenticated', role='authenticated', confirmation_token='', recovery_token='', email_change='', email_change_token_new='', created_at=now(), updated_at=now()
      where email like '%.fixture@demo.invalid' and confirmation_token is null;
  end if;
end $$;
insert into user_profiles(id, display_name) select md5('officer:'||r)::uuid, initcap(r)||' fixture (demo, no sign-in)' from unnest(array['staff','accounts','manager','content']) r on conflict (id) do nothing;

create temp table s on commit drop as
select i, md5('member:'||i)::uuid id, 'DEMO-'||lpad(i::text,4,'0') society_no,
  case when i = 5 then '004512' else 'EMP-D'||(5199+i) end employee_id,
  case i when 1 then 'Ravi Teja Demo' when 2 then 'Lakshmi Devi Demo' when 3 then 'Mohammed Irfan Demo' when 4 then 'Venkateswara Rao Demo' when 5 then 'Anitha Kumari Demo' when 6 then 'Joseph Anand Demo'
    else (array['Kiran','Suresh','Padma','Naveen','Farida','Ramesh','Swathi','Prasad','Meena','Arjun','Sunil'])[1+i%11]||' '||(array['Alpha','Bhaskar','Chandra','Deva','Eswar','Gopal','Hari'])[1+i%7]||' Demo' end full_name,
  i in (4,6,19,29,39) retired,
  (i in (2,5) or (i > 6 and (i%11) in (2,4,8))) female
from generate_series(1,50) i;
alter table s add column dob date, add column joined date, add column rank text, add column unit text;
update s set dob = case when retired then date '1961-03-15' + (i*29) else date '1970-02-10' + (i*173) end;
update s set dob = date '1984-06-14' where i = 1;
update s set joined = case when i = 1 then date '2006-02-01' else (dob + interval '22 years')::date end,
  rank = case when i = 1 then 'Head Constable' else (array['Police Constable','Head Constable','Assistant Sub-Inspector','Sub-Inspector','Inspector','Constable Driver'])[1+i%6] end,
  unit = case when retired then 'Retired' when i = 1 then 'Central Zone (Demo)' else (array['North Zone (Demo)','South Zone (Demo)','Traffic (Demo)','City Armed Reserve (Demo)','Central Zone (Demo)'])[1+i%5] end;

insert into members(id, gl_id, society_no, full_name, relative_name, gender, date_of_birth, mobile, email, address, admission_date, status, demand_stopped, mbf_due_paise)
select id, 'DEMO-GL-'||(999+i), society_no, full_name, split_part(full_name,' ',1)||' Senior Demo', case when female then 'Female' else 'Male' end, dob, '90000'||lpad(i::text,5,'0'), 'member'||i||'@example.test',
  'H.No. 0-0-'||i||', Demo Colony, Hyderabad (fictional)', joined + 200, case when i in (39,48) then 'Inactive' else 'Active' end, retired, case when i = 3 then 20000 else 0 end from s on conflict (id) do nothing;
insert into member_service_details(member_id, employee_id, general_no, rank, unit, posting, joined_service, retirement_date, service_status)
select id, employee_id, 'GN-D'||(699+i), rank, unit, case when retired then '—' else unit end, joined, (date_trunc('month', dob + interval '61 years') + interval '1 month - 1 day')::date, case when retired then 'Retired' else 'Serving' end from s on conflict (member_id) do nothing;
insert into member_bank_accounts(id, member_id, bank_name, account_last4, ifsc, verified) select md5('bank:'||i)::uuid, id, 'Demo Bank', (4100+i)::text, 'DEMO0000001', i%9 <> 0 from s on conflict do nothing;

-- Nominations: one active version each. Members 1 to 25 have two nominees (60/40).
insert into nomination_versions(id, member_id, version, effective_from, requested_by) select md5('nomv:'||i)::uuid, id, 1, joined + 210, md5('officer:staff')::uuid from s on conflict do nothing;
insert into nominees(id, version_id, member_id, full_name, relationship, date_of_birth, phone, address, share_percent, guardian_name)
select md5('nom:'||s.i||':'||k)::uuid, md5('nomv:'||s.i)::uuid, s.id,
  case when s.i = 1 then (array['Sunitha Demo','Aarav Demo'])[k] else (array['Spouse of ','Child of '])[k]||s.full_name end,
  (array['Spouse','Son'])[k], case when k = 1 then s.dob + 900 else date '2013-04-05' + s.i*20 end, '90000 00000', 'Demo address, Hyderabad (fictional)',
  case when s.i <= 25 then (array[60,40])[k] else 100 end,
  case when k = 2 then case when s.i = 1 then 'Sunitha Demo' else 'Guardian (Demo)' end end
from s cross join generate_series(1,2) k where (k = 1 or s.i <= 25) and not exists (select 1 from nominees n where n.id = md5('nom:'||s.i||':'||k)::uuid);
update nomination_versions v set approved_by = md5('officer:manager')::uuid, active = true from s where v.id = md5('nomv:'||s.i)::uuid and not v.active;

insert into loan_schemes(id, slug, name, annual_rate_bps, max_months, max_amount_paise, eligibility, required_documents, surety_count, active) values
 (md5('scheme:regular')::uuid,'sample-regular','Regular Society Loan (sample)',900,60,50000000,'Illustrative demonstration rule. Not Society lending policy.','{Latest salary slip,Surety consent}',1,true),
 (md5('scheme:emergency')::uuid,'sample-emergency','Emergency Loan (sample)',900,24,15000000,'Illustrative demonstration rule. Not Society lending policy.','{Latest salary slip}',1,true)
on conflict do nothing;

-- Loans: equal principal each month with interest on the declining balance.
create temp table l (ref text, i int, kind text, amount bigint, months int, first_month date, paid int) on commit drop;
insert into l values ('LN-DEMO-001',1,'regular',36000000,36,'2025-12-01',12), ('LN-DEMO-002',1,'emergency',12000000,24,'2026-06-01',6), ('LN-DEMO-003',1,'regular',6000000,12,'2022-12-01',12);
insert into l select 'LN-DEMO-C'||lpad(i::text,3,'0'), i, 'regular', 6000000, 12, (date '2022-01-01' + make_interval(months => i%20))::date, 12 from s where i > 1 and i%2 = 0;
insert into l select 'LN-DEMO-A'||lpad(i::text,3,'0'), i, case when i%5 = 0 then 'emergency' else 'regular' end, case when i%5 = 0 then 4800000 else 14400000 + (i%4)*3600000 end, case when i%5 = 0 then 24 else 36 end,
  (date '2025-01-01' + make_interval(months => i%18))::date, 0 from s where i > 1 and i%7 <> 0 and not retired;
-- Instalments recorded up to November 2026. Members 14 and 15 have November outstanding; 11 to 13 paid savings only.
update l set paid = least(months, 1 + (extract(year from age(date '2026-11-01', first_month))*12 + extract(month from age(date '2026-11-01', first_month)))::int) where paid = 0;
create temp table sch on commit drop as
select ref, i, n, (first_month + make_interval(months => n-1))::date m, amount/months principal, round((amount - (n-1)*(amount/months)) * 900 / 120000.0)::bigint interest
from l, generate_series(1, paid) n
where not (i between 11 and 15 and (first_month + make_interval(months => n-1))::date = date '2026-11-01');

insert into loan_accounts(id, reference, member_id, scheme_id, sanctioned_on, disbursed_on, sanctioned_paise, rate_bps, months, outstanding_principal_paise, paid_instalments, closed_on, emi_paise)
select md5('loan:'||l.ref)::uuid, l.ref, s.id, md5('scheme:'||l.kind)::uuid, l.first_month - 25, l.first_month - 21, l.amount, 900, l.months,
  l.amount - coalesce(x.p,0), coalesce(x.n,0), case when coalesce(x.n,0) = l.months then x.last end, null
from l join s using (i) left join (select ref, sum(principal) p, count(*) n, max(m)+27 last from sch group by ref) x using (ref) on conflict do nothing;
insert into loan_transactions(loan_id, member_id, txn_date, principal_paise, interest_paise, source_ref)
select md5('loan:'||sch.ref)::uuid, s.id, sch.m + 27, sch.principal, sch.interest, sch.ref||'/'||lpad(sch.n::text,2,'0') from sch join s using (i)
where not exists (select 1 from loan_transactions t where t.source_ref = sch.ref||'/'||lpad(sch.n::text,2,'0'));
insert into sureties(id, loan_id, guarantor_member_id, start_date, released_on)
select md5('surety:'||l.ref)::uuid, md5('loan:'||l.ref)::uuid, md5('member:'||case l.ref when 'LN-DEMO-001' then 2 when 'LN-DEMO-002' then 3 when 'LN-DEMO-003' then 8 else 1 + (l.i % 50) end)::uuid,
  l.first_month - 21, case when coalesce(x.n,0) = l.months then x.last end
from l left join (select ref, count(*) n, max(m)+27 last from sch group by ref) x using (ref) on conflict do nothing;

-- Savings: 24 monthly contributions, December 2024 to November 2026. Closing balance = opening + entries.
create temp table c on commit drop as
select s.i, s.id, a.code, a.paise, case when s.retired then a.retired_open when s.i = 1 then a.demo_open else a.base * (1 + s.i%6) end opening
from s cross join lateral (values
  ('share', case when s.i = 1 then 100000 else 50000 + (s.i%2)*50000 end, 5100000, 4000000, 900000),
  ('thrift', case when s.i = 1 then 300000 else 150000 + (s.i%4)*50000 end, 31300000, 9000000, 2500000),
  ('voluntary', case when s.i = 1 then 50000 when s.i%3 = 0 then 100000 else 0 end, 5300000, 2000000, 600000),
  ('mbf', case when s.i = 1 then 50000 else 10000 end, 3000000, 1500000, 300000)) a(code, paise, demo_open, retired_open, base);
insert into financial_accounts(id, member_id, account_type, opening_paise) select md5('acct:'||i||':'||code)::uuid, id, code, opening from c on conflict do nothing;
create temp table mon on commit drop as select (date '2024-12-01' + make_interval(months => k))::date m from generate_series(0,23) k;
insert into ledger_entries(account_id, member_id, entry_date, kind, amount_paise, narration, source_ref)
select md5('acct:'||c.i||':'||c.code)::uuid, c.id, mon.m + 27, 'contribution', c.paise, 'Monthly contribution, salary recovery (fictional)', 'DEMO/'||to_char(mon.m,'YYYYMM')||'/'||lpad(c.i::text,3,'0')||'/'||c.code
from c join s using (i) cross join mon
where c.paise > 0 and not s.retired and s.i not in (39,48) and not (mon.m = '2026-11-01' and c.i in (14,15))
  and not exists (select 1 from ledger_entries e where e.source_ref = 'DEMO/'||to_char(mon.m,'YYYYMM')||'/'||lpad(c.i::text,3,'0')||'/'||c.code);
insert into ledger_entries(account_id, member_id, entry_date, kind, amount_paise, narration, source_ref)
select md5('acct:8:voluntary')::uuid, md5('member:8')::uuid, date '2026-08-18', 'adjustment', 25000, 'Verified adjustment (fictional)', 'DEMO/ADJ/0001'
where not exists (select 1 from ledger_entries where source_ref = 'DEMO/ADJ/0001');

-- Demands are what was due; recoveries equal the contributions and instalments actually recorded for the month.
insert into monthly_demands(id, member_id, demand_month, generated_on, share_paise, thrift_paise, voluntary_paise, mbf_paise, loan_principal_paise, loan_interest_paise)
select md5('dem:'||s.i||':'||mon.m)::uuid, s.id, mon.m, mon.m,
  max(c.paise) filter (where c.code='share'), max(c.paise) filter (where c.code='thrift'), max(c.paise) filter (where c.code='voluntary'), max(c.paise) filter (where c.code='mbf'),
  coalesce((select sum(amount/months) from l where l.i = s.i and mon.m >= l.first_month and mon.m < l.first_month + make_interval(months => l.months)),0),
  coalesce((select sum(round((amount - (((extract(year from age(mon.m, first_month))*12 + extract(month from age(mon.m, first_month)))::int))*(amount/months)) * 900 / 120000.0)) from l where l.i = s.i and mon.m >= l.first_month and mon.m < l.first_month + make_interval(months => l.months)),0)
from s join c using (i) cross join mon where not s.retired and s.i not in (39,48) group by s.i, s.id, mon.m on conflict do nothing;
insert into recovery_transactions(demand_id, member_id, recovered_on, amount_paise, source_ref)
select d.id, d.member_id, d.demand_month + 27, x.paise, 'DEMO/REC/'||to_char(d.demand_month,'YYYYMM')||'/'||m.society_no
from monthly_demands d join members m on m.id = d.member_id
cross join lateral (select coalesce((select sum(amount_paise) from ledger_entries e where e.member_id = d.member_id and e.entry_date = d.demand_month + 27 and e.kind = 'contribution'),0)
  + coalesce((select sum(principal_paise + interest_paise) from loan_transactions t where t.member_id = d.member_id and t.txn_date = d.demand_month + 27),0) paise) x
where x.paise > 0 and not exists (select 1 from recovery_transactions r where r.demand_id = d.id);

-- Membership applications: 10 online and 10 received at the office, across every status.
insert into membership_applications(id, reference, channel, status, full_name, date_of_birth, mobile, address, employee_id, rank, unit, submitted_at, recorded_by, verified_by, verified_at, verification, verification_note, decided_by, decided_at, decision_note, member_id)
select md5('app:'||k)::uuid, 'APP-DEMO-'||lpad(k::text,4,'0'), case when k <= 10 then 'online' else 'office' end, st,
  case when st = 'Approved' then m.full_name else 'Applicant '||k||' Demo' end, date '1992-01-01' + k*97, case when st = 'Approved' then m.mobile else '80000'||lpad(k::text,5,'0') end,
  'Demo address '||k||', Hyderabad (fictional)', case when st = 'Approved' then sd.employee_id else 'EMP-A'||lpad(k::text,4,'0') end, 'Police Constable', 'North Zone (Demo)', timestamptz '2026-11-01' + make_interval(days => k),
  case when k > 10 then md5('officer:accounts')::uuid end,
  case when st in ('Verified','Approved') then md5('officer:staff')::uuid end, case when st in ('Verified','Approved') then timestamptz '2026-11-05' + make_interval(days => k) end,
  case when st in ('Verified','Approved') then '{"present":true,"identity":true,"service":true,"signature":true}'::jsonb end, case when st in ('Verified','Approved') then 'Original documents seen at the office (fictional).' end,
  case when st in ('Approved','Rejected') then md5('officer:manager')::uuid end, case when st in ('Approved','Rejected') then timestamptz '2026-11-28' end, case when st = 'Rejected' then 'Incomplete documents (fictional).' end,
  case when st = 'Approved' then m.id end
from generate_series(1,20) k cross join lateral (select (array['Submitted','Verified','Submitted','Approved','Rejected'])[1 + k%5] st) x
left join members m on m.society_no = 'DEMO-'||lpad((50 - k/5)::text,4,'0') left join member_service_details sd on sd.member_id = m.id
on conflict do nothing;

insert into grievances(id, reference, member_id, category, subject, details, status, created_at, updated_at, reviewed_by, approved_by, resolution, resolved_at)
select md5('gr:'||k)::uuid, 'GR-DEMO-'||lpad(k::text,4,'0'), md5('member:'||case when k <= 6 then 1 else k end)::uuid, c.name, c.name||' (demonstration)', 'Fictional request raised to demonstrate the workflow.', st,
  timestamptz '2026-10-01' + make_interval(days => k*2), timestamptz '2026-10-03' + make_interval(days => k*2),
  case when st <> 'Submitted' then md5('officer:staff')::uuid end, case when st in ('Approved','Resolved','Closed') then md5('officer:manager')::uuid end,
  case when st in ('Resolved','Closed') then 'Record checked and the member informed (fictional).' when st = 'Rejected' then 'Not supported by the records (fictional).' end,
  case when st in ('Resolved','Closed') then timestamptz '2026-10-05' + make_interval(days => k*2) end
from generate_series(1,20) k cross join lateral (select (array['Submitted','Under Review','Additional Information Required','Approved','Resolved','Rejected','Closed'])[1 + (k-1)%7] st) x
join (select name, row_number() over (order by sort_order, name) n from grievance_categories) c on c.n = 1 + (k-1)%18
on conflict do nothing;
insert into grievance_status_history(request_id, member_id, status, actor, member_remark, at)
select g.id, g.member_id, h.status, case when h.status = 'Submitted' then null else md5('officer:staff')::uuid end, h.note, h.at
from grievances g cross join lateral (select 'Submitted' status, 'Request received.' note, g.created_at at union all select g.status, 'Status updated (demonstration).', g.updated_at where g.status <> 'Submitted') h
where g.reference like 'GR-DEMO-%' and not exists (select 1 from grievance_status_history x where x.request_id = g.id);
insert into grievance_messages(grievance_id, member_id, author_name, internal, body, at)
select g.id, g.member_id, v.who, false, v.body, g.updated_at from grievances g cross join (values ('Operations Officer (demo)','Please share the supporting document.'), ('Member','I will submit it at the office (fictional reply).')) v(who, body)
where g.reference like 'GR-DEMO-%' and g.status = 'Additional Information Required' and not exists (select 1 from grievance_messages x where x.grievance_id = g.id);

insert into correspondence(id, direction, reference, party, subject, on_date, mode, handled_by, remarks, created_by)
select md5('reg:'||d||k)::uuid, d, case d when 'Inward' then 'IN' else 'OUT' end||'/2026/'||lpad(k::text,4,'0'), 'Demo Office '||(1+k%6),
  case d when 'Inward' then 'Membership or loan paper received' else 'Reply issued to member' end||' (demonstration)', date '2026-09-01' + k*5, (array['Post','Hand delivery','E-mail'])[1+k%3], 'Operations (demo)', 'Fictional entry', md5('officer:staff')::uuid
from unnest(array['Inward','Outward']) d, generate_series(1,15) k on conflict do nothing;
insert into register_counters values ('Inward',2026,15), ('Outward',2026,15) on conflict do nothing;

insert into content_items(id, type, title, body, category, publish_date, audience, pinned, priority, venue, author, approved_by, state)
select md5('content:'||v.k)::uuid, v.type, v.title, 'This is a fictional item used to demonstrate the website. It is not a Society announcement or a past activity.', v.cat, v.d::date, 'public', false, v.pri, v.venue, md5('officer:content')::uuid, md5('officer:manager')::uuid, 'Published'
from (values
 (1,'notice','Demonstration: November 2026 recovery statements are available','Accounts','2026-11-29',true,null),
 (2,'notice','Demonstration: membership applications need office verification','Membership','2026-11-20',true,null),
 (3,'notice','Demonstration: welfare scholarship enquiries open','Welfare','2026-11-10',true,null),
 (4,'notice','Demonstration: update your nominee details','Membership','2026-10-28',false,null),
 (5,'circular','Demonstration circular: statement download procedure','Accounts','2026-10-15',false,null),
 (6,'activity','Demonstration event: member awareness session','Event','2026-12-05',false,'Demo Hall, Hyderabad'),
 (7,'activity','Demonstration event: annual general meeting rehearsal','Event','2026-11-15',false,'Demo Hall, Hyderabad')) v(k,type,title,cat,d,pri,venue)
on conflict do nothing;
insert into content_translations(content_id, language, title, body, approved)
select md5('content:'||v.k)::uuid, 'te', v.t, '', true from (values (1,'ప్రదర్శన: నవంబర్ 2026 రికవరీ స్టేట్‌మెంట్లు అందుబాటులో ఉన్నాయి'), (2,'ప్రదర్శన: సభ్యత్వ దరఖాస్తులకు కార్యాలయ ధృవీకరణ అవసరం'), (3,'ప్రదర్శన: సంక్షేమ స్కాలర్‌షిప్ విచారణలు ప్రారంభం')) v(k,t) on conflict do nothing;

insert into office_bearer_profiles(id, full_name, full_name_te, designation, featured, sort_order, author, approved_by, state)
select md5('board:'||d)::uuid, 'Name to be supplied', 'పేరు అందవలసి ఉంది', d, true, n, md5('officer:content')::uuid, md5('officer:manager')::uuid, 'Published' from (values ('Director',1),('Secretary',2)) v(d,n)
where not exists (select 1 from office_bearer_profiles o where o.designation = d);
insert into management_committees(id, name, starts_on, ends_on, is_current, state, author, approved_by)
values (md5('committee:1')::uuid, 'Demonstration committee (placeholder tenure)', '2019-04-01', '2022-03-31', false, 'Published', md5('officer:content')::uuid, md5('officer:manager')::uuid) on conflict do nothing;
insert into committee_memberships(id, committee_id, member_name, designation, sort_order)
select md5('cm:'||n)::uuid, md5('committee:1')::uuid, 'Name to be supplied', d, n from (values ('Director',1),('Secretary',2)) v(d,n) on conflict do nothing;

insert into notifications(member_id, title, href)
select md5('member:'||v.i)::uuid, v.title, v.href from (values
 (1,'Your November 2026 recovery statement is available (demonstration)','/member/statements'), (1,'Your request GR-DEMO-0001 was received (demonstration)','/member/grievances/GR-DEMO-0001'),
 (1,'Monthly deductions updated (demonstration)','/member/deductions'), (2,'Your latest statement is available (demonstration)','/member/statements'), (4,'Retirement information is available (demonstration)','/member/retirement')) v(i,title,href)
where not exists (select 1 from notifications n where n.member_id = md5('member:'||v.i)::uuid and n.title = v.title);

insert into integration_status(system, mode, last_success, data_as_of) values ('Smart CBS: demonstration seed','seed', now(), '2026-11-30') on conflict do nothing;
