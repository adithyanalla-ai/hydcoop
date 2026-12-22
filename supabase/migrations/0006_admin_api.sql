-- Administrator functions. Each begins with a permission check.
create function app.bank_text(p_member uuid) returns text language sql stable security definer set search_path = public as
$$ select bank_name || ' ····' || account_last4 || ' ' || ifsc from member_bank_accounts where member_id = p_member and active $$;

-- Applies one whitelisted field and records previous value, new value, reason, maker and approver.
create function app.apply_field(p_member uuid, p_field text, p_value jsonb, p_reason text, p_grievance uuid, p_maker uuid, p_approver uuid) returns void language plpgsql security definer set search_path = public as $$
declare v text := p_value #>> '{}'; old text; f files; n uuid; newv text;
begin
  newv := v;
  if p_field in ('name','relative_name','gender','mobile','email','address','status','dob','admission_date') then
    execute format('select %I::text from members where id = $1', case p_field when 'name' then 'full_name' when 'dob' then 'date_of_birth' else p_field end) into old using p_member;
    if p_field = 'mobile' and v !~ '^\d{10}$' then perform app.fail('Enter a 10 digit mobile number.'); end if;
    if p_field in ('name','mobile','dob') and coalesce(trim(v),'') = '' then perform app.fail('This field cannot be empty.'); end if;
    execute format('update members set %I = $1::%s where id = $2', case p_field when 'name' then 'full_name' when 'dob' then 'date_of_birth' else p_field end, case when p_field in ('dob','admission_date') then 'date' else 'text' end) using nullif(v,''), p_member;
  elsif p_field in ('rank','unit','posting','employee_id','general_no','joined_service','retirement_date','service_status') then
    insert into member_service_details(member_id) values (p_member) on conflict do nothing;
    execute format('select %I::text from member_service_details where member_id = $1', p_field) into old using p_member;
    execute format('update member_service_details set %I = $1::%s where member_id = $2', p_field, case when p_field in ('joined_service','retirement_date') then 'date' else 'text' end) using nullif(v,''), p_member;
  elsif p_field = 'bank' then
    if coalesce(p_value->>'name','') = '' or coalesce(p_value->>'last4','') !~ '^\d{4}$' or coalesce(p_value->>'ifsc','') !~ '^[A-Z]{4}0[A-Z0-9]{6}$' then perform app.fail('Enter bank name, last four digits and a valid IFSC.'); end if;
    old := app.bank_text(p_member);
    update member_bank_accounts set active = false where member_id = p_member and active;
    insert into member_bank_accounts(member_id, bank_name, account_last4, ifsc, verified) values (p_member, p_value->>'name', p_value->>'last4', p_value->>'ifsc', true);
    newv := app.bank_text(p_member);
  elsif p_field = 'photo' then
    select * into f from files where id = v::uuid and owner_member = p_member and mime like 'image/%';
    if not found then perform app.fail('The photograph could not be found.'); end if;
    select file_id::text into old from member_photographs where member_id = p_member and approved and replaced_at is null;
    update member_photographs set replaced_at = now() where member_id = p_member and approved and replaced_at is null;
    insert into member_photographs(member_id, storage_path, approved, file_id) values (p_member, f.path || '#' || gen_random_uuid(), true, f.id);
  elsif p_field = 'nominee_photo' then
    select * into f from files where id = (p_value->>'fileId')::uuid and owner_member = p_member and mime like 'image/%';
    if not found then perform app.fail('The photograph could not be found.'); end if;
    perform app.fail_if_no_nominee(p_member, (p_value->>'nomineeId')::uuid);
    perform app.set_nominee_photo((p_value->>'nomineeId')::uuid, f.id);
    old := p_value->>'nomineeId'; newv := f.id::text;
  else
    perform app.fail('This field cannot be corrected here.');
  end if;
  insert into record_corrections(member_id, grievance_id, field, old_value, new_value, reason, made_by, made_by_name, approved_by, approved_by_name)
    values (p_member, p_grievance, p_field, old, newv, p_reason, p_maker, (select display_name from user_profiles where id = p_maker), p_approver, (select display_name from user_profiles where id = p_approver));
end $$;
create function app.fail_if_no_nominee(p_member uuid, p_nominee uuid) returns void language plpgsql security definer set search_path = public as
$$ begin if not exists (select 1 from nominees where id = p_nominee and member_id = p_member) then perform app.fail('Nominee not found.'); end if; end $$;
-- A photograph is evidence attached to a nominee, not a change to the approved nomination itself.
create or replace function app.lock_active_nominees() returns trigger language plpgsql as $$
begin
  if tg_op = 'UPDATE' and (to_jsonb(new) - 'photo_file') = (to_jsonb(old) - 'photo_file') then return new; end if;
  if exists (select 1 from public.nomination_versions v where v.id = coalesce(new.version_id, old.version_id) and v.active) then raise exception 'approved nominations are immutable; create a new version'; end if;
  return coalesce(new, old);
end $$;
create function app.set_nominee_photo(p_nominee uuid, p_file uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  update nominees set photo_file = p_file where id = p_nominee;
  insert into nominee_photographs(nominee_id, member_id, storage_path) select p_nominee, owner_member, path || '#' || gen_random_uuid() from files where id = p_file;
end $$;

create function public.grievance_act(p_ref text, p_action text, p_remark text default '', p_internal text default '', p_cbs text default '') returns void language plpgsql security definer set search_path = public as $$
declare g grievances; c grievance_categories; next text; rem text := nullif(trim(coalesce(p_remark,'')),'');
begin
  perform app.need(case when p_action = 'approve' then 'grievances.approve' else 'grievances.manage' end);
  select * into g from grievances where reference = p_ref for update;
  if not found then perform app.fail('Request not found.'); end if;
  select * into c from grievance_categories where name = g.category;
  if nullif(trim(coalesce(p_internal,'')),'') is not null then
    insert into grievance_messages(grievance_id, member_id, author, author_name, internal, body) values (g.id, g.member_id, auth.uid(), app.uname(), true, trim(p_internal));
  end if;
  if p_action = 'note' then
    if rem is not null then insert into grievance_messages(grievance_id, member_id, author, author_name, body) values (g.id, g.member_id, auth.uid(), app.uname(), rem); end if;
    update grievances set updated_at = now() where id = g.id;
    perform app.log('Grievance remark added', p_ref); return;
  end if;
  next := case
    when p_action = 'review' and g.status in ('Submitted','Additional Information Required') then 'Under Review'
    when p_action = 'info' and g.status = 'Under Review' then 'Additional Information Required'
    when p_action = 'approve' and g.status = 'Under Review' then 'Approved'
    when p_action = 'resolve' and g.status in ('Under Review','Approved') then 'Resolved'
    when p_action = 'reject' and g.status in ('Submitted','Under Review','Additional Information Required') then 'Rejected'
    when p_action = 'close' and g.status in ('Resolved','Rejected','Approved') then 'Closed' end;
  if next is null then perform app.fail('That action is not available at this stage.'); end if;
  if p_action in ('info','reject','resolve') and rem is null then perform app.fail('Enter the remark the member will see.'); end if;
  if c.kind = 'financial' and p_action in ('approve','resolve') and nullif(trim(coalesce(p_cbs,'')),'') is null then
    perform app.fail('Enter the Smart CBS reconciliation reference. Financial records are corrected there first.'); end if;
  if p_action = 'approve' then
    if g.reviewed_by is null or g.reviewed_by = auth.uid() then perform app.fail('Maker-checker: a different officer from the reviewer must approve.'); end if;
    if g.proposed_change is not null then
      perform app.apply_field(g.member_id, g.proposed_change->>'field', g.proposed_change->'value', coalesce(rem, g.subject), g.id, g.reviewed_by, auth.uid());
    end if;
  end if;
  if p_action = 'resolve' and g.status = 'Under Review' and g.proposed_change is not null then perform app.fail('A proposed correction must be approved or rejected.'); end if;
  update grievances set status = next, updated_at = now(), cbs_reference = coalesce(nullif(trim(coalesce(p_cbs,'')),''), cbs_reference),
    assigned_to = case when p_action = 'review' then auth.uid() else assigned_to end,
    reviewed_by = case when p_action = 'review' then auth.uid() else reviewed_by end,
    approved_by = case when p_action = 'approve' then auth.uid() else approved_by end,
    resolved_at = case when next in ('Resolved','Rejected','Approved') then now() else resolved_at end,
    resolution = coalesce(rem, resolution) where id = g.id;
  insert into grievance_status_history(request_id, member_id, status, actor, member_remark) values (g.id, g.member_id, next, auth.uid(), rem);
  perform app.notify(g.member_id, 'Update on request ' || p_ref, '/member/grievances/' || p_ref);
  perform app.log('Grievance ' || lower(next), p_ref);
end $$;

create function public.admin_grievances(p_view text default 'all', p_q text default '', p_category text default '', p_sort text default 'newest', p_page int default 1) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare r jsonb;
begin
  perform app.need('grievances.manage');
  with x as (
    select g.reference ref, g.subject, g.category, g.status, m.full_name member, m.society_no "societyNo", g.created_at::date submitted, g.due_on due, g.updated_at, g.created_at,
      (not s.closed and g.status <> 'Approved' and g.due_on < current_date) overdue, (select display_name from user_profiles u where u.id = g.assigned_to) assignee
    from grievances g join members m on m.id = g.member_id join grievance_statuses s on s.code = g.status
    where (p_category = '' or g.category = p_category) and (p_q = '' or concat_ws(' ', g.reference, g.subject, m.full_name, m.society_no) ilike '%' || p_q || '%')),
  y as (select * from x where case p_view when 'all' then true when 'new' then status = 'Submitted' when 'pending' then status in ('Submitted','Under Review','Additional Information Required') when 'review' then status = 'Under Review'
      when 'info' then status = 'Additional Information Required' when 'approved' then status = 'Approved' when 'resolved' then status in ('Resolved','Closed') when 'rejected' then status = 'Rejected' when 'overdue' then overdue else true end)
  select jsonb_build_object('total', (select count(*) from y), 'rows', coalesce((select jsonb_agg(to_jsonb(z) - 'updated_at' - 'created_at') from (
    select * from y order by case when p_sort = 'oldest' then created_at end asc, case when p_sort = 'due' then due end asc, case when p_sort = 'updated' then updated_at end desc, created_at desc, ref desc
    limit 20 offset (greatest(p_page,1) - 1) * 20) z), '[]')) into r;
  return r;
end $$;

create function public.admin_members(p_q text default '', p_rank text default '', p_unit text default '', p_status text default '', p_service text default '', p_page int default 1) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare r jsonb;
begin
  perform app.need('members.read');
  with y as (select m.id, m.full_name name, m.society_no "societyNo", coalesce(s.employee_id,'') "employeeId", coalesce(s.general_no,'') "generalNo", coalesce(s.rank,'') rank, coalesce(s.unit,'') unit, m.status, coalesce(s.service_status,'Serving') service,
      (select file_id from member_photographs p where p.member_id = m.id and p.approved and p.replaced_at is null) "photoId",
      (select count(*) from nominees n join nomination_versions v on v.id = n.version_id and v.active where n.member_id = m.id) nominees
    from members m left join member_service_details s on s.member_id = m.id
    where (p_q = '' or concat_ws(' ', m.full_name, m.society_no, s.employee_id, s.general_no) ilike '%' || p_q || '%')
      and (p_rank = '' or s.rank = p_rank) and (p_unit = '' or s.unit = p_unit) and (p_status = '' or m.status = p_status) and (p_service = '' or s.service_status = p_service))
  select jsonb_build_object('total', (select count(*) from y), 'rows', coalesce((select jsonb_agg(z) from (select * from y order by "societyNo" limit 20 offset (greatest(p_page,1)-1)*20) z), '[]'),
    'ranks', coalesce((select jsonb_agg(distinct rank) from member_service_details where rank is not null), '[]'),
    'units', coalesce((select jsonb_agg(distinct unit) from member_service_details where unit is not null), '[]')) into r;
  return r;
end $$;

create function public.admin_overview() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare r jsonb; money jsonb := null;
begin
  if not app.is_admin() then raise exception 'Administrator sign-in required.' using errcode = '42501'; end if;
  if (app.has_perm('financial.read') or app.has_perm('reports')) and exists (select 1 from integration_status where data_as_of is not null) then
    money := jsonb_build_object(
      'share', (select sum(a.opening_paise + coalesce(e.s,0)) from financial_accounts a left join (select account_id, sum(case when kind = 'withdrawal' then -amount_paise else amount_paise end) s from ledger_entries group by 1) e on e.account_id = a.id where a.account_type = 'share'),
      'thrift', (select sum(a.opening_paise + coalesce(e.s,0)) from financial_accounts a left join (select account_id, sum(case when kind = 'withdrawal' then -amount_paise else amount_paise end) s from ledger_entries group by 1) e on e.account_id = a.id where a.account_type = 'thrift'),
      'loans', (select sum(outstanding_principal_paise) from loan_accounts where closed_on is null),
      'asOf', (select max(data_as_of) from integration_status));
  end if;
  select jsonb_build_object(
    'members', (select count(*) from members), 'active', (select count(*) from members where status = 'Active'), 'retired', (select count(*) from member_service_details where service_status = 'Retired'),
    'withPhoto', (select count(*) from member_photographs where approved and replaced_at is null), 'withNominees', (select count(*) from nomination_versions where active),
    'pendingGrievances', (select count(*) from grievances where status in ('Submitted','Under Review','Additional Information Required')), 'newRequests', (select count(*) from grievances where status = 'Submitted'),
    'underReview', (select count(*) from grievances where status = 'Under Review'), 'resolved', (select count(*) from grievances where status in ('Resolved','Closed')),
    'activeLoans', (select count(*) from loan_accounts where closed_on is null), 'pendingContent', (select count(*) from content_items where state in ('Under review','Approved')) + (select count(*) from office_bearer_profiles where state in ('Under review','Approved')),
    'pendingNominations', (select count(*) from nomination_versions where approved_by is null and not active),
    'lastImport', (select jsonb_build_object('file', file_name, 'status', status, 'at', created_at::date, 'kind', kind) from import_batches order by created_at desc limit 1),
    'money', money,
    'recent', case when app.has_perm('audit.read') then coalesce((select jsonb_agg(z) from (select at, action, target, coalesce((select display_name from user_profiles u where u.id = a.actor),'System') actor from audit_logs a order by id desc limit 8) z), '[]') end,
    'tasks', case when app.has_perm('tasks') then coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'title', t.title, 'due', t.due_on, 'done', t.done, 'assignee', (select display_name from user_profiles u where u.id = t.assignee)) order by t.done, t.due_on) from tasks t), '[]') end
  ) into r;
  return r;
end $$;

create function public.admin_add_member(p jsonb) returns uuid language plpgsql security definer set search_path = public as $$
declare v uuid;
begin
  perform app.need('members.write');
  if coalesce(p->>'societyNo','') !~ '^[A-Z0-9-]{3,20}$' or length(coalesce(p->>'name','')) < 2 or coalesce(p->>'mobile','') !~ '^\d{10}$' or coalesce(p->>'dob','') = '' then perform app.fail('Complete the society number, name, date of birth and 10 digit mobile.'); end if;
  if exists (select 1 from members where society_no = p->>'societyNo' or mobile = p->>'mobile') then perform app.fail('A member with this society number or mobile already exists.'); end if;
  insert into members(society_no, full_name, mobile, date_of_birth, gender, admission_date, status, created_by) values (p->>'societyNo', p->>'name', p->>'mobile', (p->>'dob')::date, p->>'gender', current_date, 'Inactive', auth.uid()) returning id into v;
  insert into member_service_details(member_id, employee_id, general_no, rank, unit, posting, joined_service, service_status)
    values (v, nullif(p->>'employeeId',''), nullif(p->>'generalNo',''), nullif(p->>'rank',''), nullif(p->>'unit',''), nullif(p->>'unit',''), nullif(p->>'joined','')::date, 'Serving');
  perform app.log('Member record created', p->>'societyNo');
  return v;
end $$;
create function public.admin_approve_member(p_member uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  perform app.need('members.approve');
  if exists (select 1 from members where id = p_member and created_by = auth.uid()) then perform app.fail('Maker-checker: the creator cannot approve the record.'); end if;
  update members set status = 'Active' where id = p_member and status = 'Inactive';
  if not found then perform app.fail('This record is not awaiting approval.'); end if;
  insert into record_corrections(member_id, field, old_value, new_value, reason, made_by, made_by_name) values (p_member, 'status', 'Inactive', 'Active', 'Membership record approved', auth.uid(), app.uname());
  perform app.log('Member record approved', p_member::text);
end $$;
create function public.admin_update_member(p_member uuid, p_changes jsonb, p_reason text) returns int language plpgsql security definer set search_path = public as $$
declare k text; v jsonb; n int := 0; cur text;
begin
  perform app.need('members.write');
  if length(trim(coalesce(p_reason,''))) < 5 then perform app.fail('Record the reason for this change.'); end if;
  if not exists (select 1 from members where id = p_member) then perform app.fail('Member not found.'); end if;
  if p_changes ? 'status' and p_changes->>'status' not in ('Active','Inactive','Closed') then perform app.fail('Invalid status.'); end if;
  if p_changes ? 'status' and p_changes->>'status' = 'Active' then perform app.need('members.approve'); end if;
  for k, v in select * from jsonb_each(p_changes) loop
    if k = 'photo' then cur := null;
    elsif k = 'bank' then cur := null;
    else select coalesce(to_jsonb(m)->>case k when 'name' then 'full_name' when 'dob' then 'date_of_birth' else k end, to_jsonb(s)->>k, '') into cur from members m left join member_service_details s on s.member_id = m.id where m.id = p_member;
    end if;
    if cur is distinct from (v #>> '{}') then perform app.apply_field(p_member, k, v, trim(p_reason), null, auth.uid(), null); n := n + 1; end if;
  end loop;
  perform app.log('Member record updated', p_member::text, jsonb_build_object('fields', n, 'reason', p_reason));
  return n;
end $$;

-- Nomination changes are proposed as a new version and take effect only when a second officer approves.
create function public.nomination_propose(p_member uuid, p_nominees jsonb, p_reason text) returns uuid language plpgsql security definer set search_path = public as $$
declare v uuid; n jsonb; total int := 0; maxn int := (select (value #>> '{}')::int from app_settings where key = 'max_nominees'); ver int;
begin
  perform app.need('nominees.write');
  if not exists (select 1 from members where id = p_member) then perform app.fail('Member not found.'); end if;
  if jsonb_array_length(p_nominees) < 1 or jsonb_array_length(p_nominees) > maxn then perform app.fail('Between 1 and ' || maxn || ' nominees are permitted.'); end if;
  if length(trim(coalesce(p_reason,''))) < 5 then perform app.fail('Record the reason for this change.'); end if;
  if exists (select 1 from nomination_versions where member_id = p_member and approved_by is null) then perform app.fail('A nomination is already awaiting approval for this member.'); end if;
  for n in select * from jsonb_array_elements(p_nominees) loop
    if coalesce(n->>'name','') = '' or coalesce(n->>'relation','') = '' or coalesce(n->>'dob','') = '' or coalesce(n->>'share','') !~ '^\d{1,3}$' then perform app.fail('Each nominee needs a name, relationship, date of birth and whole-number share.'); end if;
    total := total + (n->>'share')::int;
    if (n->>'dob')::date > current_date - interval '18 years' and coalesce(n->>'guardian','') = '' then perform app.fail('Record a guardian for the minor nominee ' || (n->>'name') || '.'); end if;
    if exists (select 1 from files f where f.id in (nullif(n->>'photoId','')::uuid, nullif(n->>'documentId','')::uuid) and f.owner_member is distinct from p_member) then perform app.fail('A file belongs to another member.'); end if;
  end loop;
  if total <> 100 then perform app.fail('Nomination shares must total 100%. They currently total ' || total || '%.'); end if;
  select coalesce(max(version),0) + 1 into ver from nomination_versions where member_id = p_member;
  insert into nomination_versions(member_id, version, effective_from, requested_by) values (p_member, ver, current_date, auth.uid()) returning id into v;
  for n in select * from jsonb_array_elements(p_nominees) loop
    insert into nominees(version_id, member_id, full_name, relationship, date_of_birth, phone, address, share_percent, guardian_name, photo_file, document_file)
      values (v, p_member, n->>'name', n->>'relation', (n->>'dob')::date, n->>'phone', n->>'address', (n->>'share')::int, nullif(n->>'guardian',''), nullif(n->>'photoId','')::uuid, nullif(n->>'documentId','')::uuid);
  end loop;
  insert into record_corrections(member_id, field, new_value, reason, made_by, made_by_name) values (p_member, 'nomination proposed', 'version ' || ver, p_reason, auth.uid(), app.uname());
  perform app.log('Nomination proposed', p_member::text);
  return v;
end $$;
create function public.nomination_decide(p_version uuid, p_approve boolean) returns void language plpgsql security definer set search_path = public as $$
declare v nomination_versions;
begin
  perform app.need('nominees.approve');
  select * into v from nomination_versions where id = p_version and approved_by is null and not active for update;
  if not found then perform app.fail('This nomination is not awaiting a decision.'); end if;
  if v.requested_by = auth.uid() then perform app.fail('Maker-checker: the proposer cannot decide this nomination.'); end if;
  if not p_approve then
    delete from nominee_photographs where nominee_id in (select id from nominees where version_id = v.id);
    delete from nominees where version_id = v.id; delete from nomination_versions where id = v.id;
  else
    update nomination_versions set active = false where member_id = v.member_id and active;
    update nomination_versions set approved_by = auth.uid(), active = true, effective_from = current_date where id = v.id;
    perform app.notify(v.member_id, 'Your approved nomination was updated', '/member/nominees');
  end if;
  insert into record_corrections(member_id, field, new_value, reason, made_by, made_by_name, approved_by, approved_by_name)
    values (v.member_id, 'nomination', case when p_approve then 'approved' else 'declined' end || ' version ' || v.version, 'Nomination decision', v.requested_by, (select display_name from user_profiles where id = v.requested_by), auth.uid(), app.uname());
  perform app.log(case when p_approve then 'Nomination approved' else 'Nomination declined' end, v.member_id::text);
end $$;
create function public.admin_nominations() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not (app.has_perm('nominees.write') or app.has_perm('nominees.approve')) then perform app.need('nominees.write'); end if;
  return coalesce((select jsonb_agg(jsonb_build_object('versionId', v.id, 'memberId', m.id, 'member', m.full_name, 'societyNo', m.society_no, 'version', v.version, 'mine', v.requested_by = auth.uid(),
    'nominees', (select jsonb_agg(jsonb_build_object('name', full_name, 'relation', relationship, 'share', share_percent, 'guardian', guardian_name) order by share_percent desc) from nominees where version_id = v.id)) order by v.effective_from)
    from nomination_versions v join members m on m.id = v.member_id where v.approved_by is null and not v.active), '[]');
end $$;

create function public.loan_advance(p_id uuid, p_to text) returns void language plpgsql security definer set search_path = public as $$
declare a loan_applications; target loan_stage := p_to::loan_stage;
begin
  select * into a from loan_applications where id = p_id for update;
  perform app.need(case when a.stage = 'Pending approval' then 'loans.approve' else 'loans.process' end);
  if a.id is null then perform app.fail('Application not found.'); end if;
  if target = 'Approved' and exists (select 1 from loan_application_history where application_id = a.id and actor = auth.uid()) then perform app.fail('Maker-checker: you processed this application, so another officer must approve it.'); end if;
  if target = 'Disbursed' and exists (select 1 from loan_application_history where application_id = a.id and actor = auth.uid() and stage = 'Approved') then perform app.fail('Maker-checker: the approver cannot also disburse.'); end if;
  update loan_applications set stage = target where id = a.id;
  insert into loan_application_history(application_id, member_id, stage, actor, actor_name) values (a.id, a.member_id, target, auth.uid(), app.uname());
  perform app.notify(a.member_id, 'Your loan application ' || a.reference || ' was updated', '/member/loans/applications/' || a.reference);
  perform app.log('Loan application ' || p_to, a.reference);
end $$;
create function public.admin_loans() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not (app.has_perm('loans.process') or app.has_perm('loans.approve')) then perform app.need('loans.process'); end if;
  return jsonb_build_object(
   'applications', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'ref', a.reference, 'member', m.full_name, 'societyNo', m.society_no, 'scheme', s.name, 'amount', a.amount_paise, 'months', a.months, 'sureties', a.sureties, 'files', a.files, 'stage', a.stage) order by a.created_at desc)
      from loan_applications a join members m on m.id = a.member_id join loan_schemes s on s.id = a.scheme_id), '[]'),
   'loans', coalesce((select jsonb_agg(jsonb_build_object('ref', l.reference, 'memberId', m.id, 'member', m.full_name, 'amount', l.sanctioned_paise, 'outstanding', l.outstanding_principal_paise, 'closed', l.closed_on is not null) order by l.reference) from loan_accounts l join members m on m.id = l.member_id), '[]'));
end $$;
create function public.admin_recoveries(p_month text default '') returns jsonb language plpgsql stable security definer set search_path = public as $$
declare mo date;
begin
  perform app.need('financial.read');
  mo := coalesce(case when p_month ~ '^\d{4}-\d{2}$' then (p_month || '-01')::date end, (select max(demand_month) from monthly_demands));
  return jsonb_build_object('month', to_char(mo,'YYYY-MM'), 'months', coalesce((select jsonb_agg(distinct to_char(demand_month,'YYYY-MM')) from monthly_demands), '[]'),
    'rows', coalesce((select jsonb_agg(jsonb_build_object('memberId', m.id, 'member', m.full_name, 'societyNo', m.society_no, 'demand', d.total_paise,
      'recovered', coalesce((select sum(amount_paise) from recovery_transactions r where r.demand_id = d.id),0),
      'adjustments', coalesce((select sum(amount_paise) from financial_adjustments f where f.demand_id = d.id and f.approved_by is not null),0)) order by m.society_no)
      from monthly_demands d join members m on m.id = d.member_id where d.demand_month = mo), '[]'));
end $$;
create function public.admin_balances(p_q text default '', p_page int default 1) returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform app.need('financial.read');
  return (with b as (select a.member_id, a.account_type, a.opening_paise + coalesce(sum(case when e.kind = 'withdrawal' then -e.amount_paise else e.amount_paise end),0) bal from financial_accounts a left join ledger_entries e on e.account_id = a.id group by a.id),
    y as (select m.id, m.society_no "societyNo", m.full_name name, (select bal from b where b.member_id = m.id and account_type = 'share') share, (select bal from b where b.member_id = m.id and account_type = 'thrift') thrift,
      (select bal from b where b.member_id = m.id and account_type = 'voluntary') voluntary, (select bal from b where b.member_id = m.id and account_type = 'mbf') mbf from members m where p_q = '' or concat_ws(' ', m.full_name, m.society_no) ilike '%' || p_q || '%')
    select jsonb_build_object('total', (select count(*) from y), 'rows', coalesce((select jsonb_agg(z) from (select * from y order by "societyNo" limit 20 offset (greatest(p_page,1)-1)*20) z), '[]'),
      'sync', coalesce((select jsonb_agg(jsonb_build_object('system', system, 'asOf', data_as_of, 'last', last_success)) from integration_status), '[]')));
end $$;
create function public.admin_reports() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform app.need('reports');
  return jsonb_build_object(
   'members', (select coalesce(jsonb_agg(jsonb_build_array(coalesce(s.unit,'Not recorded'), c)), '[]') from (select unit, count(*) c from member_service_details group by unit order by unit) s),
   'grievances', (select coalesce(jsonb_agg(jsonb_build_array(status, c)), '[]') from (select status, count(*) c from grievances group by status order by status) g),
   'demand', (select coalesce(jsonb_agg(jsonb_build_object('month', mo, 'demand', d, 'recovered', r) order by mo), '[]') from (
      select to_char(demand_month,'YYYY-MM') mo, sum(total_paise) d, coalesce(sum((select sum(amount_paise) from recovery_transactions t where t.demand_id = m.id)),0) r from monthly_demands m group by 1 order by 1 desc limit 6) q));
end $$;

create function public.add_task(p_title text, p_due date) returns void language plpgsql security definer set search_path = public as
$$ begin perform app.need('tasks'); if length(trim(p_title)) < 3 then perform app.fail('Enter a task title.'); end if; insert into tasks(title, due_on, assignee) values (trim(p_title), p_due, auth.uid()); perform app.log('Task created', p_title); end $$;
create function public.toggle_task(p_id uuid) returns void language plpgsql security definer set search_path = public as
$$ begin perform app.need('tasks'); update tasks set done = not done where id = p_id; end $$;
create function public.add_correspondence(p_direction text, p_party text, p_subject text) returns text language plpgsql security definer set search_path = public as $$
declare ref text;
begin
  perform app.need('correspondence');
  if length(trim(p_party)) < 2 or length(trim(p_subject)) < 2 then perform app.fail('Enter the party and subject.'); end if;
  ref := case when p_direction = 'Outward' then 'OUT-' else 'IN-' end || lpad(nextval('grievance_ref_seq')::text, 5, '0');
  insert into correspondence(direction, reference, party, subject) values (case when p_direction = 'Outward' then 'Outward' else 'Inward' end, ref, trim(p_party), trim(p_subject));
  perform app.log('Correspondence registered', ref); return ref;
end $$;
create policy admin_read on correspondence for select to authenticated using (app.has_perm('correspondence'));
