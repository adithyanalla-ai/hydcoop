-- Website content, Board, settings, users and Smart CBS file imports.
create function app.set_public(p_file uuid, p_on boolean) returns void language sql security definer set search_path = public as
$$ update files set is_public = p_on where id = p_file and bucket = 'public-content' $$;
create function app.next_ok(f content_state, t content_state) returns boolean language sql immutable as
$$ select (f,t) in (('Draft','Under review'),('Draft','Archived'),('Under review','Approved'),('Under review','Draft'),('Approved','Published'),('Approved','Draft'),('Published','Archived'),('Archived','Draft')) $$;

create function public.content_save(p jsonb) returns uuid language plpgsql security definer set search_path = public as $$
declare v uuid := nullif(p->>'id','')::uuid; old content_items;
begin
  perform app.need('content.edit');
  if length(trim(coalesce(p->>'title',''))) < 2 then perform app.fail('Enter a title.'); end if;
  if v is null then
    insert into content_items(type, title, author) values (p->>'type', p->>'title', auth.uid()) returning id into v;
  else
    select * into old from content_items where id = v for update;
    if not found then perform app.fail('Content not found.'); end if;
    perform app.set_public(old.attachment_file, false); perform app.set_public(old.image_file, false);
  end if;
  update content_items set type = p->>'type', title = trim(p->>'title'), body = coalesce(p->>'body',''), category = coalesce(nullif(p->>'category',''),'General'),
    publish_date = coalesce(nullif(p->>'date','')::date, current_date), expires_on = nullif(p->>'expires','')::date, audience = case when p->>'audience' = 'members' then 'members' else 'public' end,
    pinned = coalesce((p->>'pinned')::boolean, false), priority = coalesce((p->>'priority')::boolean, false), sort_order = coalesce(nullif(p->>'order','')::int, 0), meta = coalesce(p->'meta','{}'),
    attachment_file = coalesce(nullif(p->>'attachmentId','')::uuid, attachment_file), image_file = coalesce(nullif(p->>'imageId','')::uuid, image_file), state = 'Draft', author = auth.uid(), approved_by = null
    where id = v;
  if coalesce(p->>'titleTe','') <> '' then
    insert into content_translations(content_id, language, title, body, approved) values (v, 'te', p->>'titleTe', coalesce(p->>'bodyTe',''), true) on conflict (content_id, language) do update set title = excluded.title, body = excluded.body;
  else delete from content_translations where content_id = v and language = 'te'; end if;
  perform app.log('Content saved as draft', p->>'title');
  return v;
end $$;
create function public.content_move(p_id uuid, p_to text) returns void language plpgsql security definer set search_path = public as $$
declare c content_items; t content_state := p_to::content_state;
begin
  perform app.need(case when t in ('Approved','Published','Archived') then 'content.publish' else 'content.edit' end);
  select * into c from content_items where id = p_id for update;
  if not found or not app.next_ok(c.state, t) then perform app.fail('That step is not allowed.'); end if;
  if t = 'Approved' and c.author = auth.uid() then perform app.fail('Maker-checker: the author cannot approve their own content.'); end if;
  update content_items set state = t, approved_by = case when t = 'Approved' then auth.uid() when t = 'Draft' then null else approved_by end where id = p_id;
  perform app.set_public(c.attachment_file, t = 'Published' and c.audience = 'public'); perform app.set_public(c.image_file, t = 'Published' and c.audience = 'public');
  perform app.log('Content ' || p_to, c.title);
end $$;
create function public.admin_content() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not (app.has_perm('content.edit') or app.has_perm('content.publish')) then perform app.need('content.edit'); end if;
  return jsonb_build_object(
   'content', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'type', c.type, 'title', c.title, 'titleTe', t.title, 'body', c.body, 'bodyTe', t.body, 'category', c.category, 'date', c.publish_date, 'expires', c.expires_on, 'state', c.state, 'audience', c.audience,
      'pinned', c.pinned, 'priority', c.priority, 'attachmentId', c.attachment_file, 'imageId', c.image_file, 'author', c.author, 'order', c.sort_order, 'meta', c.meta) order by c.type, c.publish_date desc, c.title)
      from content_items c left join content_translations t on t.content_id = c.id and t.language = 'te'), '[]'),
   'board', coalesce((select jsonb_agg(jsonb_build_object('id', b.id, 'name', b.full_name, 'nameTe', b.full_name_te, 'designation', b.designation, 'policeDesignation', b.police_designation, 'tenureStart', b.tenure_start, 'tenureEnd', b.tenure_end,
      'biography', b.biography, 'responsibilities', b.responsibilities, 'order', b.sort_order, 'featured', b.featured, 'active', b.active, 'state', b.state, 'photoId', b.photo_file, 'author', b.author) order by b.sort_order, b.designation) from office_bearer_profiles b), '[]'),
   'schemes', coalesce((select jsonb_agg(jsonb_build_object('slug', s.slug, 'name', s.name, 'rateBps', s.annual_rate_bps, 'maxMonths', s.max_months, 'maxAmount', s.max_amount_paise, 'eligibility', s.eligibility, 'documents', s.required_documents, 'suretyCount', s.surety_count, 'active', s.active) order by s.name) from loan_schemes s), '[]'));
end $$;

create function public.board_save(p jsonb) returns uuid language plpgsql security definer set search_path = public as $$
declare v uuid := nullif(p->>'id','')::uuid;
begin
  perform app.need('content.edit');
  if length(trim(coalesce(p->>'name',''))) < 2 or length(trim(coalesce(p->>'designation',''))) < 2 then perform app.fail('Enter the name and Society designation.'); end if;
  if v is null then insert into office_bearer_profiles(full_name, author) values (p->>'name', auth.uid()) returning id into v;
  else
    perform app.set_public(photo_file, false) from office_bearer_profiles where id = v;
    if not exists (select 1 from office_bearer_profiles where id = v) then perform app.fail('Profile not found.'); end if;
  end if;
  update office_bearer_profiles set full_name = trim(p->>'name'), full_name_te = nullif(p->>'nameTe',''), designation = trim(p->>'designation'), police_designation = nullif(p->>'policeDesignation',''),
    tenure_start = nullif(p->>'tenureStart','')::date, tenure_end = nullif(p->>'tenureEnd','')::date, biography = nullif(p->>'biography',''), responsibilities = nullif(p->>'responsibilities',''),
    sort_order = coalesce(nullif(p->>'order','')::int, 100), featured = coalesce((p->>'featured')::boolean,false), active = coalesce((p->>'active')::boolean,true),
    photo_file = coalesce(nullif(p->>'photoId','')::uuid, photo_file), state = 'Draft', author = auth.uid(), approved_by = null where id = v;
  perform app.log('Board profile saved as draft', p->>'designation');
  return v;
end $$;
create function public.board_move(p_id uuid, p_to text) returns void language plpgsql security definer set search_path = public as $$
declare b office_bearer_profiles; t content_state := p_to::content_state;
begin
  perform app.need(case when t in ('Approved','Published','Archived') then 'content.publish' else 'content.edit' end);
  select * into b from office_bearer_profiles where id = p_id for update;
  if not found or not app.next_ok(b.state, t) then perform app.fail('That step is not allowed.'); end if;
  if t = 'Approved' and b.author = auth.uid() then perform app.fail('Maker-checker: the author cannot approve their own content.'); end if;
  update office_bearer_profiles set state = t, approved_by = case when t = 'Approved' then auth.uid() when t = 'Draft' then null else approved_by end where id = p_id;
  perform app.set_public(b.photo_file, t = 'Published' and b.active);
  perform app.log('Board profile ' || p_to, b.designation);
end $$;
create function public.scheme_save(p jsonb) returns void language plpgsql security definer set search_path = public as $$
begin
  perform app.need('content.publish');
  if coalesce(p->>'slug','') !~ '^[a-z0-9-]{3,60}$' or length(coalesce(p->>'name','')) < 3 then perform app.fail('Enter a scheme name and short code.'); end if;
  insert into loan_schemes(slug, name, annual_rate_bps, max_months, max_amount_paise, eligibility, required_documents, surety_count, active, approved_by)
  values (p->>'slug', p->>'name', (p->>'rateBps')::int, (p->>'maxMonths')::int, (p->>'maxAmount')::bigint, p->>'eligibility', array(select jsonb_array_elements_text(coalesce(p->'documents','[]'))), (p->>'suretyCount')::int, coalesce((p->>'active')::boolean,false), auth.uid())
  on conflict (slug) do update set name = excluded.name, annual_rate_bps = excluded.annual_rate_bps, max_months = excluded.max_months, max_amount_paise = excluded.max_amount_paise, eligibility = excluded.eligibility,
    required_documents = excluded.required_documents, surety_count = excluded.surety_count, active = excluded.active, approved_by = excluded.approved_by;
  perform app.log('Loan scheme saved', p->>'name');
end $$;

create function public.category_save(p_name text, p_active boolean, p_sla int, p_order int) returns void language plpgsql security definer set search_path = public as $$
begin
  perform app.need('settings.manage');
  if length(trim(p_name)) < 3 then perform app.fail('Enter a category name.'); end if;
  insert into grievance_categories(name, active, sla_days, sort_order) values (trim(p_name), p_active, p_sla, p_order)
    on conflict (name) do update set active = excluded.active, sla_days = excluded.sla_days, sort_order = excluded.sort_order;
  perform app.log('Grievance category saved', p_name);
end $$;
create function public.status_save(p_code text, p_label text) returns void language plpgsql security definer set search_path = public as $$
begin
  perform app.need('settings.manage');
  if length(trim(p_label)) < 3 then perform app.fail('Enter a label.'); end if;
  update grievance_statuses set label = trim(p_label) where code = p_code;
  perform app.log('Status label changed', p_code);
end $$;
create function public.settings_save(p_max_nominees int) returns void language plpgsql security definer set search_path = public as $$
begin
  perform app.need('settings.manage');
  if p_max_nominees not between 1 and 10 then perform app.fail('Choose 1 to 10 nominees.'); end if;
  update app_settings set value = to_jsonb(p_max_nominees) where key = 'max_nominees';
  perform app.log('Settings changed', 'max_nominees ' || p_max_nominees);
end $$;
create function public.admin_users() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform app.need('users.manage');
  return coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.display_name, 'login', p.login, 'self', p.id = auth.uid(), 'roles', (select jsonb_agg(role order by role) from user_roles r where r.user_id = p.id and role <> 'member')) order by p.display_name)
    from user_profiles p where exists (select 1 from user_roles r where r.user_id = p.id and role <> 'member')), '[]');
end $$;
create function public.set_user_roles(p_user uuid, p_roles jsonb) returns void language plpgsql security definer set search_path = public as $$
begin
  perform app.need('users.manage');
  if p_user = auth.uid() then perform app.fail('You cannot change your own roles.'); end if;
  if not exists (select 1 from user_roles where user_id = p_user and role <> 'member') then perform app.fail('Administrator not found.'); end if;
  if jsonb_array_length(p_roles) = 0 then perform app.fail('Select at least one role.'); end if;
  delete from user_roles where user_id = p_user and role <> 'member';
  insert into user_roles(user_id, role, granted_by) select p_user, value::app_role, auth.uid() from jsonb_array_elements_text(p_roles) where value <> 'member';
  perform app.log('Administrator roles changed', p_user::text, p_roles);
end $$;
create function public.admin_audit(p_q text default '', p_page int default 1) returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform app.need('audit.read');
  return (with y as (select a.id, a.at, a.action, a.target, coalesce(p.display_name,'System') actor from audit_logs a left join user_profiles p on p.id = a.actor where p_q = '' or concat_ws(' ', a.action, a.target, p.display_name) ilike '%' || p_q || '%')
    select jsonb_build_object('total', (select count(*) from y), 'rows', coalesce((select jsonb_agg(z) from (select * from y order by id desc limit 30 offset (greatest(p_page,1)-1)*30) z), '[]')));
end $$;

-- ===== Smart CBS file imports: upload -> map -> validate -> preview -> second officer executes =====
create function public.import_create(p_kind text, p_file text, p_headers jsonb, p_rows jsonb) returns uuid language plpgsql security definer set search_path = public as $$
declare v uuid;
begin
  perform app.need('imports.stage');
  if p_kind not in ('members','nominees','share','thrift','mbf','loans','demands','recoveries','sureties') then perform app.fail('Unknown import type.'); end if;
  if jsonb_array_length(p_rows) not between 1 and 5000 then perform app.fail('The file needs 1 to 5,000 data rows.'); end if;
  insert into import_batches(kind, file_name, headers, raw, uploaded_by, status) values (p_kind, p_file, p_headers, p_rows, auth.uid(), 'Mapping') returning id into v;
  perform app.log('Import uploaded', p_file);
  return v;
end $$;

-- p_records: [{line, data:{...}, errors:[...]}] with formats already checked by the application.
create function public.import_stage(p_batch uuid, p_mapping jsonb, p_records jsonb) returns void language plpgsql security definer set search_path = public as $$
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
      when 'recoveries' then d->>'reference' when 'nominees' then (d->>'societyNo') || '|' || (d->>'name') else d->>'societyNo' end;
    if key = any(seen) then errs := errs || 'Duplicate row in this file'::text; end if; seen := seen || coalesce(key,'');
    if b.kind = 'demands' and m.id is not null and coalesce(d->>'month','') ~ '^\d{4}-\d{2}$' and exists (select 1 from monthly_demands where member_id = m.id and demand_month = ((d->>'month') || '-01')::date) then errs := errs || 'Demand for this month already exists'::text; end if;
    if b.kind = 'recoveries' and m.id is not null and coalesce(d->>'month','') ~ '^\d{4}-\d{2}$' and not exists (select 1 from monthly_demands where member_id = m.id and demand_month = ((d->>'month') || '-01')::date) then errs := errs || 'No demand exists for this month'::text; end if;
    if b.kind = 'recoveries' and exists (select 1 from recovery_transactions where source_ref = d->>'reference') then errs := errs || 'This recovery reference was already imported'::text; end if;
    if b.kind = 'sureties' and not exists (select 1 from loan_accounts where reference = d->>'loanRef' and member_id <> m.id) then errs := errs || 'Loan not found, or the surety is the borrower'::text; end if;
    if b.kind = 'loans' and m.id is not null and exists (select 1 from loan_accounts where reference = d->>'loanRef' and member_id <> m.id) then errs := errs || 'Loan reference belongs to another member'::text; end if;
    if b.kind = 'loans' and not exists (select 1 from loan_schemes where name = d->>'scheme') then errs := errs || 'Unknown loan scheme'::text; end if;
    if b.kind = 'nominees' and m.id is not null and exists (select 1 from nomination_versions where member_id = m.id) then errs := errs || 'Member already has a nomination (change it through nominee management)'::text; end if;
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

-- Executes valid rows only. Balances are never overwritten: differences are posted as traceable adjustment entries.
create function public.import_decide(p_batch uuid, p_accept boolean, p_as_of date default current_date) returns int language plpgsql security definer set search_path = public as $$
declare b import_batches; r record; d jsonb; m uuid; acc uuid; cur bigint; diff bigint; n int := 0; src text; loan loan_accounts; dem uuid; ver uuid; lg text;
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
    elsif b.kind in ('share','thrift','mbf') then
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
  update import_batches set status = 'Accepted', approved_by = auth.uid() where id = b.id;
  insert into integration_status(system, mode, last_success, data_as_of) values ('Smart CBS: ' || b.kind, 'file import', now(), p_as_of)
    on conflict (system) do update set last_success = now(), data_as_of = excluded.data_as_of;
  perform app.log('Import executed', b.file_name, jsonb_build_object('rows', n));
  return n;
end $$;
create function public.admin_imports() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not (app.has_perm('imports.stage') or app.has_perm('imports.approve')) then perform app.need('imports.stage'); end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', b.id, 'kind', b.kind, 'file', b.file_name, 'status', b.status, 'at', b.created_at::date, 'mine', b.uploaded_by = auth.uid(), 'headers', b.headers, 'mapping', b.mapping,
    'total', jsonb_array_length(b.raw), 'valid', (select count(*) from import_records r where r.batch_id = b.id and cardinality(errors) = 0), 'failed', (select count(*) from import_records r where r.batch_id = b.id and cardinality(errors) > 0),
    'preview', coalesce((select jsonb_agg(z) from (select line, raw, errors from import_records r where r.batch_id = b.id order by cardinality(errors) desc, line limit 25) z), '[]'),
    'differences', (select count(*) from reconciliation_records x where x.batch_id = b.id)) order by b.created_at desc) from import_batches b), '[]');
end $$;
create function public.import_failures(p_batch uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not (app.has_perm('imports.stage') or app.has_perm('imports.approve')) then perform app.need('imports.stage'); end if;
  return coalesce((select jsonb_agg(jsonb_build_array(line, message) order by line) from import_validation_errors where batch_id = p_batch), '[]');
end $$;
