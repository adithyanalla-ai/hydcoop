-- Operations: administrator MFA, more import categories, reconciliation, analytics, reports, assignment, notifications.
-- Additive only: no table or column is dropped and no existing row is rewritten.

-- Sequences are used only inside definer functions.
revoke all on all sequences in schema public from anon, authenticated;

-- ---------- Administrator multi-factor sign-in ----------
-- Off until a system administrator turns it on. When on, a session that has not passed a second factor
-- (Supabase assurance level aal2) holds no administrative permission at all, whatever the application does.
insert into app_settings values ('require_admin_mfa', 'false');
create function app.mfa_ok() returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select value = 'false'::jsonb from app_settings where key = 'require_admin_mfa'), true)
      or coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'aal', '') = 'aal2' $$;
create or replace function app.has_perm(p text) returns boolean language sql stable security definer set search_path = public as
$$ select app.mfa_ok() and exists (select 1 from user_roles u join role_permissions r on r.role = u.role where u.user_id = auth.uid() and r.permission = p) $$;
create or replace function app.is_admin() returns boolean language sql stable security definer set search_path = public as
$$ select app.mfa_ok() and exists (select 1 from user_roles where user_id = auth.uid() and role <> 'member') $$;
create or replace function app.has_role(variadic r public.app_role[]) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.user_roles where user_id = auth.uid() and role = any(r)) and (app.mfa_ok() or 'member' = any(r)) $$;
revoke execute on function app.mfa_ok() from public, anon, authenticated;

create or replace function public.whoami() returns jsonb language sql stable security definer set search_path = public as
$$ select jsonb_build_object('uid', auth.uid(), 'name', app.uname(), 'memberId', app.member_id(),
  'account', (select jsonb_build_object('suspended', status = 'suspended', 'mustChange', must_change, 'epoch', session_epoch) from member_logins where user_id = auth.uid()),
  'roles', coalesce((select jsonb_agg(role) from user_roles where user_id = auth.uid() and role <> 'member'), '[]'),
  'mfaPending', not app.mfa_ok() and exists (select 1 from user_roles where user_id = auth.uid() and role <> 'member'),
  'perms', coalesce((select jsonb_agg(distinct r.permission) from user_roles u join role_permissions r on r.role = u.role where u.user_id = auth.uid() and app.mfa_ok()), '[]')) $$;

create function public.security_settings() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform app.need('settings.manage');
  return jsonb_build_object('requireAdminMfa', (select value from app_settings where key = 'require_admin_mfa'));
end $$;
create function public.security_save(p_require_mfa boolean) returns void language plpgsql security definer set search_path = public as $$
begin
  perform app.need('settings.manage');
  -- Only someone already signed in with a second factor may switch it on, so it cannot lock everyone out.
  if p_require_mfa and coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'aal', '') <> 'aal2' then
    perform app.fail('Sign in with your second factor before requiring it for everyone.'); end if;
  update app_settings set value = to_jsonb(p_require_mfa) where key = 'require_admin_mfa';
  perform app.log('Administrator MFA requirement changed', p_require_mfa::text);
end $$;

-- ---------- Imports ----------
create or replace function public.import_create(p_kind text, p_file text, p_headers jsonb, p_rows jsonb) returns uuid language plpgsql security definer set search_path = public as $$
declare v uuid;
begin
  perform app.need('imports.stage');
  if p_kind not in ('members','service','nominees','share','thrift','voluntary','mbf','loans','repayments','demands','recoveries','sureties') then perform app.fail('Unknown import type.'); end if;
  if jsonb_array_length(p_rows) not between 1 and 5000 then perform app.fail('The file needs 1 to 5,000 data rows.'); end if;
  insert into import_batches(kind, file_name, headers, raw, uploaded_by, status) values (p_kind, p_file, p_headers, p_rows, auth.uid(), 'Mapping') returning id into v;
  perform app.log('Import uploaded', p_file);
  return v;
end $$;
create or replace function public.import_stage(p_batch uuid, p_mapping jsonb, p_records jsonb) returns void language plpgsql security definer set search_path = public as $$
declare b import_batches; r jsonb; d jsonb; errs text[]; m members; key text; seen text[] := '{}';
begin
  perform app.need('imports.stage');
  select * into b from import_batches where id = p_batch and status in ('Mapping','Staged') for update;
  if not found or b.uploaded_by <> auth.uid() then perform app.fail('This batch cannot be mapped.'); end if;
  delete from import_records where batch_id = b.id; delete from import_validation_errors where batch_id = b.id; delete from reconciliation_records where batch_id = b.id;
  for r in select * from jsonb_array_elements(p_records) loop
    d := r->'data'; errs := array(select jsonb_array_elements_text(r->'errors'));
    select * into m from members where society_no = d->>'societyNo';
    if b.kind = 'members' then
      if m.id is not null and m.full_name <> d->>'name' then insert into reconciliation_records(batch_id, member_id, field, resolution) values (b.id, m.id, 'name', 'Differs from source: ' || (d->>'name')); end if;
      if m.id is not null then errs := errs || 'Member already exists (not overwritten)'::text; end if;
      if m.id is null and exists (select 1 from members where mobile = d->>'mobile') then errs := errs || 'Mobile number already belongs to another member'::text; end if;
    elsif m.id is null then errs := errs || 'No matching member'::text;
    end if;
    key := case b.kind when 'loans' then d->>'loanRef' when 'sureties' then (d->>'loanRef') || '|' || (d->>'societyNo') when 'demands' then (d->>'societyNo') || '|' || (d->>'month')
      when 'recoveries' then d->>'reference' when 'repayments' then d->>'reference' when 'nominees' then (d->>'societyNo') || '|' || (d->>'name') else d->>'societyNo' end;
    if key = any(seen) then errs := errs || 'Duplicate row in this file'::text; end if; seen := seen || coalesce(key,'');
    if b.kind = 'demands' and m.id is not null and coalesce(d->>'month','') ~ '^\d{4}-\d{2}$' and exists (select 1 from monthly_demands where member_id = m.id and demand_month = ((d->>'month') || '-01')::date) then errs := errs || 'Demand for this month already exists'::text; end if;
    if b.kind = 'recoveries' and m.id is not null and coalesce(d->>'month','') ~ '^\d{4}-\d{2}$' and not exists (select 1 from monthly_demands where member_id = m.id and demand_month = ((d->>'month') || '-01')::date) then errs := errs || 'No demand exists for this month'::text; end if;
    if b.kind = 'recoveries' and exists (select 1 from recovery_transactions where source_ref = d->>'reference') then errs := errs || 'This recovery reference was already imported'::text; end if;
    if b.kind = 'sureties' and not exists (select 1 from loan_accounts where reference = d->>'loanRef' and member_id <> m.id) then errs := errs || 'Loan not found, or the surety is the borrower'::text; end if;
    if b.kind = 'loans' and m.id is not null and exists (select 1 from loan_accounts where reference = d->>'loanRef' and member_id <> m.id) then errs := errs || 'Loan reference belongs to another member'::text; end if;
    if b.kind = 'loans' and not exists (select 1 from loan_schemes where name = d->>'scheme') then errs := errs || 'Unknown loan scheme'::text; end if;
    if b.kind = 'nominees' and m.id is not null and exists (select 1 from nomination_versions where member_id = m.id) then errs := errs || 'Member already has a nomination (change it through nominee management)'::text; end if;
    if b.kind = 'repayments' and m.id is not null and not exists (select 1 from loan_accounts where reference = d->>'loanRef' and member_id = m.id) then errs := errs || 'Loan not found for this member'::text; end if;
    if b.kind = 'repayments' and exists (select 1 from loan_transactions where source_ref = d->>'reference') then errs := errs || 'This repayment reference was already imported'::text; end if;
    if b.kind = 'service' and m.id is not null and coalesce(d->>'employeeId','') <> '' then
      if upper(btrim(d->>'employeeId')) !~ '^[A-Z0-9][A-Z0-9/-]{1,19}$' then errs := errs || 'Employee Code is not valid'::text;
      elsif exists (select 1 from member_service_details where employee_id = upper(btrim(d->>'employeeId')) and member_id <> m.id) then errs := errs || 'Employee Code belongs to another member'::text; end if;
    end if;
    if b.kind = 'service' and coalesce(d->>'serviceStatus','') not in ('','Serving','Retired') then errs := errs || 'Service status must be Serving or Retired'::text; end if;
    if b.kind = 'members' and m.id is null and coalesce(d->>'employeeId','') <> '' and exists (select 1 from member_service_details where employee_id = upper(btrim(d->>'employeeId'))) then errs := errs || 'Employee Code belongs to another member'::text; end if;
    insert into import_records(batch_id, line, raw, errors) values (b.id, (r->>'line')::int, d, errs);
    insert into import_validation_errors(batch_id, line, message) select b.id, (r->>'line')::int, unnest(errs);
  end loop;
  if b.kind = 'nominees' then
    for key in select raw->>'societyNo' from import_records where batch_id = b.id group by 1 having bool_or(cardinality(errors) > 0) or sum(case when raw->>'share' ~ '^\d+$' then (raw->>'share')::int else 0 end) <> 100 loop
      update import_records set errors = errors || 'Nominee rows for this member must all be valid and total 100%'::text where batch_id = b.id and raw->>'societyNo' = key;
      insert into import_validation_errors(batch_id, line, message) select b.id, line, 'Nominee rows for this member must all be valid and total 100%' from import_records where batch_id = b.id and raw->>'societyNo' = key;
    end loop;
  end if;
  update import_batches set mapping = p_mapping, status = 'Staged' where id = b.id;
  perform app.log('Import validated', b.file_name);
end $$;
create or replace function public.import_decide(p_batch uuid, p_accept boolean, p_as_of date default current_date) returns int language plpgsql security definer set search_path = public as $$
declare b import_batches; f record; old text; r record; d jsonb; m uuid; acc uuid; cur bigint; diff bigint; n int := 0; src text; loan loan_accounts; dem uuid; ver uuid; lg text;
begin
  perform app.need('imports.approve');
  select * into b from import_batches where id = p_batch and status in ('Staged','Mapping') for update;
  if not found then perform app.fail('This batch is not awaiting a decision.'); end if;
  if not p_accept then update import_batches set status = 'Discarded' where id = b.id; perform app.log('Import discarded', b.file_name); return 0; end if;
  if b.status <> 'Staged' then perform app.fail('Map and validate the file first.'); end if;
  if b.uploaded_by = auth.uid() then perform app.fail('Maker-checker: the uploader cannot authorise this import.'); end if;
  src := 'import:' || b.id;
  for r in select * from import_records where batch_id = b.id and cardinality(errors) = 0 order by line loop
    d := r.raw; select id into m from members where society_no = d->>'societyNo';
    if b.kind = 'members' then
      insert into members(society_no, full_name, mobile, date_of_birth, status, admission_date, created_by) values (d->>'societyNo', d->>'name', d->>'mobile', (d->>'dob')::date, 'Active', nullif(d->>'admissionDate','')::date, b.uploaded_by) returning id into m;
      insert into member_service_details(member_id, employee_id, general_no, rank, unit, posting, service_status) values (m, nullif(d->>'employeeId',''), nullif(d->>'generalNo',''), nullif(d->>'rank',''), nullif(d->>'unit',''), nullif(d->>'unit',''), 'Serving');
    elsif b.kind in ('share','thrift','voluntary','mbf') then
      select id into acc from financial_accounts where member_id = m and account_type = b.kind;
      if acc is null then
        insert into financial_accounts(member_id, account_type, opening_paise) values (m, b.kind, (d->>'balance')::bigint);
      else
        select a.opening_paise + coalesce(sum(case when e.kind = 'withdrawal' then -e.amount_paise else e.amount_paise end),0) into cur from financial_accounts a left join ledger_entries e on e.account_id = a.id where a.id = acc group by a.opening_paise;
        diff := (d->>'balance')::bigint - cur;
        if diff <> 0 then
          insert into ledger_entries(account_id, member_id, entry_date, kind, amount_paise, narration, source_ref) values (acc, m, p_as_of, 'adjustment', diff, 'Reconciliation to Smart CBS balance', src);
          insert into reconciliation_records(batch_id, member_id, field, ledger_paise, source_paise, resolved_by, resolution) values (b.id, m, b.kind, cur, (d->>'balance')::bigint, auth.uid(), 'Adjustment posted');
        end if;
      end if;
    elsif b.kind = 'service' then
      -- Only cells that hold a value change anything; each change is kept with its previous value.
      for f in select * from (values ('employeeId','employee_id'), ('generalNo','general_no'), ('rank','rank'), ('unit','unit'), ('posting','posting'),
          ('joinedService','joined_service'), ('retirementDate','retirement_date'), ('serviceStatus','service_status')) as v(src_key, col) loop
        if coalesce(d->>f.src_key,'') <> '' then
          select coalesce(to_jsonb(x)->>f.col,'') into old from member_service_details x where x.member_id = m;
          if old is distinct from (case when f.col = 'employee_id' then upper(btrim(d->>f.src_key)) else d->>f.src_key end) then
            perform app.apply_field(m, f.col, d->f.src_key, 'Smart CBS import: ' || b.file_name, null, b.uploaded_by, auth.uid());
          end if;
        end if;
      end loop;
    elsif b.kind = 'repayments' then
      -- History only. The outstanding balance stays whatever the loan import last said.
      insert into loan_transactions(loan_id, member_id, txn_date, principal_paise, interest_paise, source_ref)
        select id, m, (d->>'date')::date, coalesce((d->>'principal')::bigint,0), coalesce((d->>'interest')::bigint,0), d->>'reference' from loan_accounts where reference = d->>'loanRef' and member_id = m;
    elsif b.kind = 'loans' then
      select * into loan from loan_accounts where reference = d->>'loanRef';
      if loan.id is null then
        insert into loan_accounts(reference, member_id, scheme_id, sanctioned_on, sanctioned_paise, rate_bps, months, outstanding_principal_paise, paid_instalments, emi_paise)
          values (d->>'loanRef', m, (select id from loan_schemes where name = d->>'scheme'), (d->>'sanctionedOn')::date, (d->>'amount')::bigint, (d->>'rateBps')::int, (d->>'months')::int, (d->>'outstanding')::bigint, (d->>'paid')::int, nullif(d->>'emi','')::bigint);
      else
        insert into reconciliation_records(batch_id, member_id, field, ledger_paise, source_paise, resolved_by, resolution) values (b.id, m, 'loan ' || loan.reference, loan.outstanding_principal_paise, (d->>'outstanding')::bigint, auth.uid(), 'Updated from source');
        update loan_accounts set outstanding_principal_paise = (d->>'outstanding')::bigint, paid_instalments = (d->>'paid')::int,
          closed_on = case when (d->>'outstanding')::bigint = 0 then coalesce(closed_on, p_as_of) else null end where id = loan.id;
      end if;
    elsif b.kind = 'demands' then
      insert into monthly_demands(member_id, demand_month, generated_on, share_paise, thrift_paise, voluntary_paise, mbf_paise, loan_principal_paise, loan_interest_paise, other_paise)
        values (m, ((d->>'month') || '-01')::date, p_as_of, coalesce((d->>'share')::bigint,0), coalesce((d->>'thrift')::bigint,0), coalesce((d->>'voluntary')::bigint,0), coalesce((d->>'mbf')::bigint,0), coalesce((d->>'principal')::bigint,0), coalesce((d->>'interest')::bigint,0), coalesce((d->>'other')::bigint,0));
    elsif b.kind = 'recoveries' then
      select id into dem from monthly_demands where member_id = m and demand_month = ((d->>'month') || '-01')::date;
      insert into recovery_transactions(demand_id, member_id, recovered_on, amount_paise, source_ref) values (dem, m, (d->>'date')::date, (d->>'amount')::bigint, d->>'reference');
    elsif b.kind = 'sureties' then
      insert into sureties(loan_id, guarantor_member_id, start_date) select id, m, (d->>'startDate')::date from loan_accounts where reference = d->>'loanRef' on conflict do nothing;
    elsif b.kind = 'nominees' then
      select id into ver from nomination_versions where member_id = m and requested_by = b.uploaded_by and not active;
      if ver is null then insert into nomination_versions(member_id, version, effective_from, requested_by) values (m, 1, p_as_of, b.uploaded_by) returning id into ver; end if;
      insert into nominees(version_id, member_id, full_name, relationship, date_of_birth, share_percent, guardian_name) values (ver, m, d->>'name', d->>'relation', (d->>'dob')::date, (d->>'share')::int, nullif(d->>'guardian',''));
    end if;
    n := n + 1;
  end loop;
  if b.kind = 'nominees' then
    update nomination_versions set approved_by = auth.uid(), active = true where requested_by = b.uploaded_by and not active and approved_by is null
      and member_id in (select x.id from members x join import_records i on i.raw->>'societyNo' = x.society_no where i.batch_id = b.id and cardinality(i.errors) = 0);
  end if;
  if b.kind in ('share','thrift','voluntary','mbf','loans','repayments','demands','recoveries') then
    insert into notifications(member_id, title, href)
      select distinct x.id, 'Newer financial records are available', '/member/statements'
      from import_records i join members x on x.society_no = i.raw->>'societyNo' join member_account_links k on k.member_id = x.id
      where i.batch_id = b.id and cardinality(i.errors) = 0;
  end if;
  update import_batches set status = 'Accepted', approved_by = auth.uid() where id = b.id;
  insert into integration_status(system, mode, last_success, data_as_of) values ('Smart CBS: ' || b.kind, 'file import', now(), p_as_of)
    on conflict (system) do update set last_success = now(), data_as_of = excluded.data_as_of;
  perform app.log('Import executed', b.file_name, jsonb_build_object('rows', n));
  return n;
end $$;

-- Totals of the valid rows' money columns, for checking against the source report before execution.
create function public.import_totals(p_batch uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not (app.has_perm('imports.stage') or app.has_perm('imports.approve')) then perform app.need('imports.stage'); end if;
  return coalesce((select jsonb_object_agg(key, total) from (
    select e.key, sum(e.value::bigint) total from import_records r, jsonb_each_text(r.raw) e
    where r.batch_id = p_batch and cardinality(r.errors) = 0 and e.key in ('balance','amount','outstanding','emi','share','thrift','voluntary','mbf','principal','interest','other') and e.value ~ '^\d+$'
    group by e.key) t), '{}');
end $$;

create function public.admin_reconciliation() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not (app.has_perm('imports.stage') or app.has_perm('imports.approve')) then perform app.need('imports.approve'); end if;
  return coalesce((select jsonb_agg(z) from (
    select x.id, x.field, x.ledger_paise "ledger", x.source_paise "source", x.resolution, x.resolved_by is not null resolved, m.full_name member, m.society_no "societyNo", b.file_name file, b.created_at::date at
    from reconciliation_records x join import_batches b on b.id = x.batch_id left join members m on m.id = x.member_id
    order by (x.resolved_by is not null), x.id desc limit 200) z), '[]');
end $$;
create function public.reconciliation_resolve(p_id bigint, p_note text) returns void language plpgsql security definer set search_path = public as $$
begin
  perform app.need('imports.approve');
  if length(btrim(coalesce(p_note,''))) < 5 then perform app.fail('Record how the difference was settled.'); end if;
  update reconciliation_records set resolved_by = auth.uid(), resolution = btrim(resolution || ' | ' || btrim(p_note), ' |') where id = p_id and resolved_by is null;
  if not found then perform app.fail('This item is not awaiting reconciliation.'); end if;
  perform app.log('Reconciliation item settled', p_id::text, jsonb_build_object('note', btrim(p_note)));
end $$;

-- ---------- Member search and analytics ----------
-- The counts below and the member list share these filters, so a count and its list always agree.
drop function public.admin_members(text, text, text, text, text, int);
create function public.admin_members(p_q text default '', p_rank text default '', p_unit text default '', p_status text default '', p_service text default '', p_page int default 1,
  p_photo text default '', p_nominee text default '', p_account text default '') returns jsonb language plpgsql stable security definer set search_path = public as $$
declare r jsonb;
begin
  perform app.need('members.read');
  with x as (select m.id, m.full_name name, m.society_no "societyNo", coalesce(s.employee_id,'') "employeeId", coalesce(s.general_no,'') "generalNo", coalesce(s.rank,'') rank, coalesce(s.unit,'') unit, m.status, coalesce(s.service_status,'Serving') service,
      (select file_id from member_photographs p where p.member_id = m.id and p.approved and p.replaced_at is null) "photoId",
      exists (select 1 from member_photographs p where p.member_id = m.id and p.approved and p.replaced_at is null) has_photo,
      (select count(*) from nominees n join nomination_versions v on v.id = n.version_id and v.active where n.member_id = m.id) nominees,
      (select case when a.status = 'suspended' then 'suspended' when a.must_change then 'pending' else 'activated' end from member_logins a where a.member_id = m.id) account
    from members m left join member_service_details s on s.member_id = m.id
    where (p_q = '' or concat_ws(' ', m.full_name, m.society_no, m.gl_id, s.employee_id, s.general_no, s.rank, s.unit) ilike '%' || p_q || '%')
      and (p_rank = '' or s.rank = p_rank) and (p_unit = '' or s.unit = p_unit) and (p_status = '' or m.status = p_status) and (p_service = '' or s.service_status = p_service)),
  y as (select * from x where (p_photo = '' or has_photo = (p_photo = 'with')) and (p_nominee = '' or (nominees > 0) = (p_nominee = 'with'))
    and (p_account = '' or coalesce(account, 'none') = p_account))
  select jsonb_build_object('total', (select count(*) from y), 'rows', coalesce((select jsonb_agg(to_jsonb(z) - 'has_photo') from (select * from y order by "societyNo" limit 20 offset (greatest(p_page,1)-1)*20) z), '[]'),
    'ranks', coalesce((select jsonb_agg(distinct rank) from member_service_details where rank is not null), '[]'),
    'units', coalesce((select jsonb_agg(distinct unit) from member_service_details where unit is not null), '[]')) into r;
  return r;
end $$;

create function public.admin_analytics(p_from date default null, p_to date default null) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare lo date := coalesce(p_from, current_date - 89); hi date := coalesce(p_to, current_date);
begin
  if not app.is_admin() then raise exception 'Administrator sign-in required.' using errcode = '42501'; end if;
  return jsonb_build_object('from', lo, 'to', hi,
    'inactive', (select count(*) from members where status = 'Inactive'),
    'closed', (select count(*) from members where status = 'Closed'),
    'withoutPhoto', (select count(*) from members m where not exists (select 1 from member_photographs p where p.member_id = m.id and p.approved and p.replaced_at is null)),
    'withNominees', (select count(*) from members m where exists (select 1 from nomination_versions v join nominees n on n.version_id = v.id where v.member_id = m.id and v.active)),
    'activated', (select count(*) from member_logins where status = 'active' and not must_change),
    'awaitingFirstSignIn', (select count(*) from member_logins where status = 'active' and must_change),
    'suspended', (select count(*) from member_logins where status = 'suspended'),
    'noAccount', (select count(*) from members m where not exists (select 1 from member_logins a where a.member_id = m.id)),
    'received', (select count(*) from grievances where created_at::date between lo and hi),
    'resolvedInPeriod', (select count(*) from grievances where status in ('Resolved','Closed') and resolved_at::date between lo and hi),
    'failedRows', (select count(distinct (e.batch_id, e.line)) from import_validation_errors e join import_batches b on b.id = e.batch_id where b.status <> 'Discarded' and b.created_at::date between lo and hi),
    'unreconciled', (select count(*) from reconciliation_records where resolved_by is null),
    'imports', coalesce((select jsonb_agg(z) from (select file_name file, kind, status, created_at::date at from import_batches where created_at::date between lo and hi order by created_at desc limit 5) z), '[]'),
    'byStatus', coalesce((select jsonb_agg(jsonb_build_array(status, c) order by status) from (select status, count(*) c from grievances where created_at::date between lo and hi group by status) g), '[]'));
end $$;

-- ---------- Reports ----------
-- Each report needs "reports" plus the permission for the records it discloses, and every export is logged.
-- Exports carry no mobile number, address, date of birth or bank detail.
create or replace function public.admin_export(p_kind text) returns jsonb language plpgsql security definer set search_path = public as $$
declare head jsonb; body jsonb;
begin
  perform app.need('reports');
  -- Counts and reference-only lists need "reports" alone. Record-level lists also need the records' own permission.
  if p_kind in ('members','retirement','nominee-completeness','photo-completeness') then perform app.need('members.read');
  elsif p_kind in ('recovery','loans','savings') then perform app.need('financial.read');
  elsif p_kind = 'activation' then perform app.need('accounts.manage');
  elsif p_kind not in ('unit-rank','requests','grievance-performance','failed-imports','import-history') then perform app.fail('Unknown report.');
  end if;

  if p_kind = 'members' then
    head := '["Society no","Employee Code","Name","Rank","Unit","Membership","Service"]';
    select jsonb_agg(jsonb_build_array(m.society_no, coalesce(s.employee_id,''), m.full_name, coalesce(s.rank,''), coalesce(s.unit,''), m.status, coalesce(s.service_status,'')) order by m.society_no) into body
    from members m left join member_service_details s on s.member_id = m.id;
  elsif p_kind = 'unit-rank' then
    head := '["Unit","Rank","Membership","Members"]';
    select jsonb_agg(jsonb_build_array(u, r, st, c) order by u, r, st) into body from (select coalesce(s.unit,'Not recorded') u, coalesce(s.rank,'Not recorded') r, m.status st, count(*) c
      from members m left join member_service_details s on s.member_id = m.id group by 1,2,3) t;
  elsif p_kind = 'retirement' then
    head := '["Society no","Name","Unit","Retirement date","Service"]';
    select jsonb_agg(jsonb_build_array(m.society_no, m.full_name, coalesce(s.unit,''), coalesce(s.retirement_date::text,'Not recorded'), coalesce(s.service_status,'')) order by s.retirement_date nulls last, m.society_no) into body
    from members m left join member_service_details s on s.member_id = m.id;
  elsif p_kind = 'nominee-completeness' then
    head := '["Society no","Name","Nominees","Share total","Without photograph"]';
    select jsonb_agg(jsonb_build_array(m.society_no, m.full_name, t.n, t.share, t.nophoto) order by t.n, m.society_no) into body from members m cross join lateral (
      select count(n.id) n, coalesce(sum(n.share_percent),0) share, count(n.id) filter (where n.photo_file is null) nophoto
      from nomination_versions v join nominees n on n.version_id = v.id where v.member_id = m.id and v.active) t;
  elsif p_kind = 'photo-completeness' then
    head := '["Society no","Name","Photograph"]';
    select jsonb_agg(jsonb_build_array(m.society_no, m.full_name, case when exists (select 1 from member_photographs p where p.member_id = m.id and p.approved and p.replaced_at is null) then 'Yes' else 'No' end) order by m.society_no) into body from members m;
  elsif p_kind = 'loans' then
    head := '["Loan","Society no","Scheme","Sanctioned (Rs)","Outstanding (Rs)","Interest due (Rs)","Status"]';
    select jsonb_agg(jsonb_build_array(l.reference, m.society_no, s.name, l.sanctioned_paise / 100.0, l.outstanding_principal_paise / 100.0, l.interest_due_paise / 100.0, case when l.closed_on is null then 'Active' else 'Closed' end) order by l.reference) into body
    from loan_accounts l join members m on m.id = l.member_id join loan_schemes s on s.id = l.scheme_id;
  elsif p_kind = 'savings' then
    head := '["Society no","Account","Balance (Rs)","Withdrawable","Last entry"]';
    select jsonb_agg(jsonb_build_array(m.society_no, t.name, (a.opening_paise + coalesce(e.s,0)) / 100.0, case when t.withdrawable then 'Yes' else 'No' end, coalesce(e.last::text,'')) order by m.society_no, t.code) into body
    from financial_accounts a join members m on m.id = a.member_id join account_types t on t.code = a.account_type
    left join (select account_id, sum(case when kind = 'withdrawal' then -amount_paise else amount_paise end) s, max(entry_date) last from ledger_entries group by 1) e on e.account_id = a.id;
  elsif p_kind = 'recovery' then
    head := '["Month","Society no","Demand (Rs)","Recovered (Rs)","Pending (Rs)"]';
    select jsonb_agg(jsonb_build_array(to_char(d.demand_month,'YYYY-MM'), m.society_no, d.total_paise / 100.0, r.paid / 100.0, greatest(d.total_paise - r.paid, 0) / 100.0) order by d.demand_month desc, m.society_no) into body
    from monthly_demands d join members m on m.id = d.member_id cross join lateral (select coalesce(sum(amount_paise),0) paid from recovery_transactions t where t.demand_id = d.id) r;
  elsif p_kind = 'requests' then
    head := '["Reference","Category","Submitted","Status"]';
    select jsonb_agg(jsonb_build_array(reference, category, created_at::date, status) order by created_at desc) into body from grievances;
  elsif p_kind = 'grievance-performance' then
    head := '["Category","Received","Open","Overdue","Resolved","Rejected","Average days to decide"]';
    select jsonb_agg(jsonb_build_array(category, n, open, overdue, resolved, rejected, coalesce(days::text,'')) order by category) into body from (
      select g.category, count(*) n, count(*) filter (where not s.closed and g.status <> 'Approved') open, count(*) filter (where not s.closed and g.status <> 'Approved' and g.due_on < current_date) overdue,
        count(*) filter (where g.status in ('Resolved','Closed')) resolved, count(*) filter (where g.status = 'Rejected') rejected, round(avg(g.resolved_at::date - g.created_at::date), 1) days
      from grievances g join grievance_statuses s on s.code = g.status group by g.category) t;
  elsif p_kind = 'activation' then
    head := '["Society no","Employee Code","Name","Account","Last sign-in"]';
    select jsonb_agg(jsonb_build_array(m.society_no, coalesce(s.employee_id,''), m.full_name,
      case when a.member_id is null then 'No account' when a.status = 'suspended' then 'Suspended' when a.must_change then 'Awaiting first sign-in' else 'Activated' end, coalesce(a.last_login_at::date::text,'')) order by m.society_no) into body
    from members m left join member_service_details s on s.member_id = m.id left join member_logins a on a.member_id = m.id;
  elsif p_kind = 'import-history' then
    head := '["File","Category","Status","Uploaded","Uploaded by","Executed by","Rows","Failed rows"]';
    select jsonb_agg(jsonb_build_array(b.file_name, b.kind, b.status, b.created_at::date, (select display_name from user_profiles where id = b.uploaded_by), coalesce((select display_name from user_profiles where id = b.approved_by),''),
      jsonb_array_length(b.raw), (select count(*) from import_records r where r.batch_id = b.id and cardinality(errors) > 0)) order by b.created_at desc) into body from import_batches b;
  else
    head := '["File","Line","Society no","Problems"]';
    select jsonb_agg(jsonb_build_array(b.file_name, e.line, coalesce(r.raw->>'societyNo',''), e.message) order by b.created_at desc, e.line) into body
    from import_validation_errors e join import_batches b on b.id = e.batch_id left join import_records r on r.batch_id = e.batch_id and r.line = e.line;
  end if;
  perform app.log('Exported report', p_kind, jsonb_build_object('rows', coalesce(jsonb_array_length(body), 0)));
  return jsonb_build_array(head) || coalesce(body, '[]');
end $$;

-- ---------- Grievance assignment ----------
create function public.grievance_assignees() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform app.need('grievances.manage');
  return coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.display_name) order by p.display_name) from user_profiles p
    where exists (select 1 from user_roles u join role_permissions r on r.role = u.role where u.user_id = p.id and r.permission = 'grievances.manage')), '[]');
end $$;
create function public.grievance_assign(p_ref text, p_user uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  perform app.need('grievances.manage');
  if not exists (select 1 from user_roles u join role_permissions r on r.role = u.role where u.user_id = p_user and r.permission = 'grievances.manage') then
    perform app.fail('That officer cannot handle requests.'); end if;
  update grievances set assigned_to = p_user, updated_at = now() where reference = p_ref and status not in ('Resolved','Rejected','Closed');
  if not found then perform app.fail('This request cannot be assigned.'); end if;
  perform app.log('Grievance assigned', p_ref, jsonb_build_object('to', p_user));
end $$;

-- ---------- Notifications ----------
create function public.mark_notification_read(p_id bigint) returns void language sql security definer set search_path = public as
$$ update notifications set read_at = now() where id = p_id and member_id = app.me() and read_at is null $$;

-- Publishing a notice or circular tells every member who has an account, once per item.
create function app.announce() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.state = 'Published' and old.state is distinct from 'Published' and new.type in ('notice','circular') then
    insert into notifications(member_id, title, href) select a.member_id, left('Notice: ' || new.title, 160), '/notices/' || new.id from member_logins a
      where a.status = 'active' and not exists (select 1 from notifications n where n.member_id = a.member_id and n.href = '/notices/' || new.id);
  end if;
  return new;
end $$;
create trigger announce after update of state on content_items for each row execute function app.announce();

-- ---------- Indexes ----------
create index on members (status);
create index on member_service_details (unit, rank);
create index on loan_transactions (source_ref) where source_ref is not null;
create index on recovery_transactions (demand_id);
create index on reconciliation_records (batch_id) where resolved_by is null;

-- ---------- Grants: closed, then opened to signed-in users (each function checks permission itself) ----------
do $$ declare f text; begin
  foreach f in array array['security_settings()','security_save(boolean)','import_totals(uuid)','admin_reconciliation()','reconciliation_resolve(bigint,text)',
    'admin_members(text,text,text,text,text,int,text,text,text)','admin_analytics(date,date)','grievance_assignees()','grievance_assign(text,uuid)','mark_notification_read(bigint)'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
revoke execute on function app.announce() from public, anon, authenticated;

-- ---------- Sign-in limit per address ----------
-- login_begin counts every attempt against the address. A right password gives its own attempt back, so an office
-- behind one address is not locked out by ordinary sign-ins; wrong attempts still count.
create function public.login_release(p_source text) returns void language sql security definer set search_path = public as $$
  update auth_throttle set attempts = greatest(attempts - 1, 0) where key = 'source:' || p_source;
$$;
revoke execute on function public.login_release(text) from public, anon, authenticated;
grant execute on function public.login_release(text) to service_role;
