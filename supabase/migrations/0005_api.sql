-- Every application read and write. Reads are SECURITY INVOKER (row level security applies).
-- Writes are SECURITY DEFINER, check the caller first, and append to the audit log.
create function app.has_perm(p text) returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from user_roles u join role_permissions r on r.role = u.role where u.user_id = auth.uid() and r.permission = p) $$;
create function app.is_admin() returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from user_roles where user_id = auth.uid() and role <> 'member') $$;
create function app.need(p text) returns void language plpgsql security definer set search_path = public as
$$ begin if not app.has_perm(p) then raise exception 'You do not have permission for this action.' using errcode = '42501'; end if; end $$;
create function app.me() returns uuid language plpgsql stable security definer set search_path = public as
$$ declare m uuid := app.member_id(); begin if m is null then raise exception 'Member sign-in required.' using errcode = '42501'; end if; return m; end $$;
create function app.uname() returns text language sql stable security definer set search_path = public as
$$ select coalesce((select display_name from user_profiles where id = auth.uid()), 'System') $$;
create function app.fail(msg text) returns void language plpgsql as $$ begin raise exception '%', msg using errcode = 'P0001'; end $$;
create function app.log(p_action text, p_target text, p_detail jsonb default null) returns void language sql security definer set search_path = public as
$$ insert into audit_logs(actor, action, target, detail) values (auth.uid(), p_action, p_target, p_detail) $$;
create function app.notify(p_member uuid, p_title text, p_href text) returns void language sql security definer set search_path = public as
$$ insert into notifications(member_id, title, href) values (p_member, p_title, p_href) $$;

-- row level security for the new tables
do $$ declare t text; begin
  foreach t in array array['grievance_statuses','grievance_messages','files','loan_application_history','record_corrections','import_validation_errors','app_settings'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;
create policy read_ref on grievance_statuses for select to authenticated using (true);
create policy read_ref on app_settings for select to authenticated using (true);
create policy own_read on grievance_messages for select to authenticated using (member_id = app.member_id() and not internal);
create policy admin_read on grievance_messages for select to authenticated using (app.has_perm('grievances.manage'));
create policy own_read on loan_application_history for select to authenticated using (member_id = app.member_id());
create policy admin_read on loan_application_history for select to authenticated using (app.has_perm('members.read'));
create policy own_read on record_corrections for select to authenticated using (member_id = app.member_id());
create policy admin_read on record_corrections for select to authenticated using (app.has_perm('members.read'));
create policy admin_read on import_validation_errors for select to authenticated using (app.has_perm('imports.stage') or app.has_perm('imports.approve'));
grant select on files to anon;
create policy public_read on files for select to anon, authenticated using (is_public);
create policy own_read on files for select to authenticated using (owner_member = app.member_id());
create policy admin_member_read on files for select to authenticated using (owner_member is not null and app.has_perm('members.read'));
create policy admin_content_read on files for select to authenticated using (owner_member is null and (app.has_perm('content.edit') or app.has_perm('content.publish') or uploaded_by = auth.uid()));
drop policy editor_read on content_items;
create policy editor_read on content_items for select to authenticated using (app.has_perm('content.edit') or app.has_perm('content.publish'));
drop policy public_read on office_bearer_profiles;
create policy public_read on office_bearer_profiles for select to anon, authenticated using (state = 'Published' and active);
create policy editor_read on office_bearer_profiles for select to authenticated using (app.has_perm('content.edit') or app.has_perm('content.publish'));
grant select (full_name_te, designation, police_designation, tenure_start, tenure_end, featured, active, photo_file) on office_bearer_profiles to anon;
grant select on loan_schemes to anon;
create policy public_read on loan_schemes for select to anon using (active);
create policy read_admin on user_profiles for select to authenticated using (app.has_perm('users.manage') or app.has_perm('audit.read'));
create policy read_admin on user_roles for select to authenticated using (app.has_perm('users.manage'));

do $$ declare t text; begin
  foreach t in array array['grievance_messages','grievance_attachments','record_corrections','loan_application_history'] loop
    execute format('create trigger append_only before update or delete on public.%I for each row execute function app.forbid_change()', t);
  end loop;
end $$;

-- ===== reads =====
create function public.whoami() returns jsonb language sql stable security definer set search_path = public as
$$ select jsonb_build_object('uid', auth.uid(), 'name', app.uname(), 'memberId', app.member_id(),
  'roles', coalesce((select jsonb_agg(role) from user_roles where user_id = auth.uid() and role <> 'member'), '[]'),
  'perms', coalesce((select jsonb_agg(distinct r.permission) from user_roles u join role_permissions r on r.role = u.role where u.user_id = auth.uid()), '[]')) $$;

-- A borrower may see who stands surety for their own loan (name and society number only).
create function app.loan_sureties(p_loan uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(m.full_name || ' · ' || m.society_no order by m.society_no), '[]')
  from sureties g join members m on m.id = g.guarantor_member_id join loan_accounts l on l.id = g.loan_id
  where l.id = p_loan and g.released_on is null and (l.member_id = app.member_id() or app.has_perm('members.read'))
$$;

create function public.member_bundle(p_member uuid default null) returns jsonb language sql stable security invoker set search_path = public as $$
with m as (select * from members where id = coalesce(p_member, app.member_id()))
select jsonb_build_object(
 'member', (select jsonb_build_object('id', m.id, 'glId', coalesce(m.gl_id,''), 'societyNo', m.society_no, 'name', m.full_name, 'relativeName', coalesce(m.relative_name,''), 'gender', coalesce(m.gender,''),
    'dob', m.date_of_birth, 'mobile', m.mobile, 'email', coalesce(m.email,''), 'address', coalesce(m.address,''), 'joinedSociety', m.admission_date, 'status', m.status,
    'employeeId', coalesce(s.employee_id,''), 'generalNo', coalesce(s.general_no,''), 'rank', coalesce(s.rank,''), 'unit', coalesce(s.unit,''), 'posting', coalesce(s.posting,''),
    'joinedService', s.joined_service, 'retirement', s.retirement_date, 'service', coalesce(s.service_status,'Serving'), 'mbfDue', m.mbf_due_paise, 'demandStopped', m.demand_stopped,
    'bank', (select jsonb_build_object('name', bank_name, 'last4', account_last4, 'ifsc', ifsc, 'verified', verified) from member_bank_accounts b where b.member_id = m.id and b.active),
    'photoId', (select file_id from member_photographs p where p.member_id = m.id and p.approved and p.replaced_at is null),
    'photoHistory', coalesce((select jsonb_agg(jsonb_build_object('id', file_id, 'at', replaced_at::date) order by replaced_at desc) from member_photographs p where p.member_id = m.id and p.replaced_at is not null), '[]'),
    'accounts', coalesce((select jsonb_agg(jsonb_build_object('key', a.account_type, 'opening', a.opening_paise,
        'txns', coalesce((select jsonb_agg(jsonb_build_object('id', e.id::text, 'date', e.entry_date, 'label', e.narration, 'kind', e.kind, 'amount', e.amount_paise) order by e.entry_date, e.id) from ledger_entries e where e.account_id = a.id), '[]'),
        'updated', (select max(entry_date) from ledger_entries e where e.account_id = a.id))) from financial_accounts a where a.member_id = m.id), '[]'),
    'nominees', coalesce((select jsonb_agg(jsonb_build_object('id', n.id, 'name', n.full_name, 'relation', n.relationship, 'dob', n.date_of_birth, 'phone', coalesce(n.phone,''), 'address', coalesce(n.address,''), 'share', n.share_percent,
        'guardian', n.guardian_name, 'nominatedOn', v.effective_from, 'version', v.version, 'versionId', v.id, 'verified', v.approved_by is not null, 'active', v.active,
        'pending', v.approved_by is null, 'photoId', n.photo_file, 'documentId', n.document_file) order by v.version desc, n.share_percent desc) from nominees n join nomination_versions v on v.id = n.version_id where n.member_id = m.id), '[]'),
    'documents', coalesce((select jsonb_agg(jsonb_build_object('name', title, 'category', category, 'verified', verified_by is not null, 'fileId', file_id)) from member_documents d where d.member_id = m.id), '[]'),
    'history', coalesce((select jsonb_agg(jsonb_build_object('date', at::date, 'field', field, 'old', old_value, 'new', new_value, 'reason', reason, 'by', made_by_name, 'approver', approved_by_name,
        'text', field || ' changed' ) order by at desc) from record_corrections c where c.member_id = m.id), '[]')
  ) from m left join member_service_details s on s.member_id = m.id),
 'loans', coalesce((select jsonb_agg(jsonb_build_object('id', l.id, 'ref', l.reference, 'memberId', l.member_id, 'scheme', sc.name, 'applied', coalesce((select created_at::date from loan_applications a where a.id = l.application_id), l.sanctioned_on),
    'sanctioned', l.sanctioned_on, 'disbursed', coalesce(l.disbursed_on, l.sanctioned_on), 'amount', l.sanctioned_paise, 'rateBps', l.rate_bps, 'months', l.months, 'paid', l.paid_instalments, 'outstanding', l.outstanding_principal_paise,
    'emi', l.emi_paise, 'interestDue', l.interest_due_paise, 'closed', l.closed_on is not null,
    'repayments', coalesce((select jsonb_agg(jsonb_build_object('month', to_char(t.txn_date,'YYYY-MM'), 'principal', t.principal_paise, 'interest', t.interest_paise) order by t.txn_date, t.id) from loan_transactions t where t.loan_id = l.id), '[]'),
    'sureties', app.loan_sureties(l.id)) order by l.sanctioned_on desc)
   from loan_accounts l join loan_schemes sc on sc.id = l.scheme_id join m on m.id = l.member_id), '[]'),
 'demands', coalesce((select jsonb_agg(jsonb_build_object('memberId', d.member_id, 'month', to_char(d.demand_month,'YYYY-MM'), 'generated', d.generated_on,
    'lines', jsonb_build_object('share', d.share_paise, 'entrance', d.entrance_paise, 'thrift', d.thrift_paise, 'voluntary', d.voluntary_paise, 'mbf', d.mbf_paise, 'principal', d.loan_principal_paise, 'interest', d.loan_interest_paise, 'surety', d.surety_recovery_paise, 'other', d.other_paise),
    'instalmentNo', coalesce(d.instalment_no,0), 'suretyInward', d.surety_inward_paise,
    'recovered', coalesce((select sum(amount_paise) from recovery_transactions r where r.demand_id = d.id),0),
    'adjustments', coalesce((select sum(amount_paise) from financial_adjustments f where f.demand_id = d.id and f.approved_by is not null),0)) order by d.demand_month desc)
   from monthly_demands d join m on m.id = d.member_id), '[]'),
 'applications', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'ref', a.reference, 'memberId', a.member_id, 'scheme', sc.name, 'amount', a.amount_paise, 'months', a.months, 'purpose', a.purpose, 'sureties', a.sureties, 'files', a.files, 'stage', a.stage,
    'history', coalesce((select jsonb_agg(jsonb_build_object('stage', h.stage, 'at', h.at::date, 'by', h.actor_name) order by h.id) from loan_application_history h where h.application_id = a.id), '[]')) order by a.created_at desc)
   from loan_applications a join loan_schemes sc on sc.id = a.scheme_id join m on m.id = a.member_id), '[]'),
 'grievances', coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'ref', g.reference, 'category', g.category, 'subject', g.subject, 'status', g.status, 'submitted', g.created_at::date, 'updated', g.updated_at::date, 'resolved', g.resolved_at::date, 'remark', g.resolution) order by g.created_at desc, g.reference desc)
   from grievances g join m on m.id = g.member_id), '[]'),
 'notifications', coalesce((select jsonb_agg(jsonb_build_object('id', n.id::text, 'at', n.created_at::date, 'title', n.title, 'href', n.href, 'read', n.read_at is not null) order by n.id desc) from notifications n join m on m.id = n.member_id), '[]'),
 'asOf', (select max(data_as_of) from integration_status)
) $$;

create function public.public_bundle() returns jsonb language sql stable security invoker set search_path = public as $$
select jsonb_build_object(
 'content', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'type', case when c.type = 'circular' then 'notice' else c.type end, 'title', c.title, 'titleTe', coalesce(t.title,''), 'body', c.body, 'bodyTe', coalesce(t.body,''),
    'category', c.category, 'date', coalesce(c.publish_date, current_date), 'expires', c.expires_on, 'state', c.state, 'audience', c.audience, 'pinned', c.pinned, 'priority', c.priority, 'attachmentId', c.attachment_file, 'imageId', c.image_file,
    'author', coalesce(c.author::text,''), 'order', c.sort_order, 'meta', c.meta))
   from content_items c left join content_translations t on t.content_id = c.id and t.language = 'te' where c.state = 'Published'), '[]'),
 'board', coalesce((select jsonb_agg(jsonb_build_object('id', b.id, 'name', b.full_name, 'nameTe', b.full_name_te, 'designation', b.designation, 'policeDesignation', b.police_designation, 'tenureStart', b.tenure_start, 'tenureEnd', b.tenure_end,
    'biography', b.biography, 'responsibilities', b.responsibilities, 'order', b.sort_order, 'featured', b.featured, 'photoId', b.photo_file) order by b.sort_order, b.designation)
   from office_bearer_profiles b where b.state = 'Published' and b.active), '[]'),
 'schemes', coalesce((select jsonb_agg(jsonb_build_object('slug', s.slug, 'name', s.name, 'rateBps', s.annual_rate_bps, 'maxMonths', s.max_months, 'maxAmount', s.max_amount_paise, 'eligibility', coalesce(s.eligibility,''), 'documents', s.required_documents, 'suretyCount', s.surety_count) order by s.name) from loan_schemes s where s.active), '[]')
) $$;

create function public.my_sureties() returns jsonb language sql stable security definer set search_path = public as
$$ select coalesce(jsonb_agg(jsonb_build_object('ref', l.reference, 'borrower', m.full_name, 'borrowerNo', m.society_no, 'scheme', sc.name, 'start', g.start_date, 'status', case when l.closed_on is null and g.released_on is null then 'Active' else 'Released' end)), '[]')
 from sureties g join loan_accounts l on l.id = g.loan_id join members m on m.id = l.member_id join loan_schemes sc on sc.id = l.scheme_id where g.guarantor_member_id = app.member_id() $$;

create function public.grievance_detail(p_ref text) returns jsonb language sql stable security invoker set search_path = public as $$
select jsonb_build_object('id', g.id, 'ref', g.reference, 'memberId', g.member_id, 'category', g.category, 'kind', c.kind, 'subject', g.subject, 'details', g.details, 'related', g.related, 'remarks', g.remarks, 'change', g.proposed_change,
  'status', g.status, 'submitted', g.created_at::date, 'due', g.due_on, 'resolved', g.resolved_at::date, 'resolution', g.resolution, 'cbsReference', g.cbs_reference,
  'assignee', (select display_name from user_profiles u where u.id = g.assigned_to), 'reviewedBy', g.reviewed_by,
  'history', coalesce((select jsonb_agg(jsonb_build_object('status', h.status, 'at', h.at, 'remark', h.member_remark) order by h.id) from grievance_status_history h where h.request_id = g.id), '[]'),
  'messages', coalesce((select jsonb_agg(jsonb_build_object('author', x.author_name, 'internal', x.internal, 'body', x.body, 'at', x.at) order by x.id) from grievance_messages x where x.grievance_id = g.id), '[]'),
  'files', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'name', f.name, 'mime', f.mime, 'at', f.created_at) order by f.created_at) from grievance_attachments a join files f on f.id = a.file_id where a.request_id = g.id), '[]'))
from grievances g join grievance_categories c on c.name = g.category where g.reference = p_ref $$;

create function public.grievance_setup() returns jsonb language sql stable security invoker set search_path = public as $$
select jsonb_build_object(
 'categories', (select jsonb_agg(jsonb_build_object('name', name, 'kind', kind, 'field', field, 'slaDays', sla_days, 'active', active, 'order', sort_order) order by sort_order, name) from grievance_categories),
 'statuses', (select jsonb_agg(jsonb_build_object('code', code, 'label', label, 'closed', closed) order by sort_order) from grievance_statuses),
 'maxNominees', (select value from app_settings where key = 'max_nominees')) $$;

-- ===== member writes =====
create function public.register_file(p_bucket text, p_path text, p_name text, p_mime text, p_size int, p_owner uuid default null) returns uuid language plpgsql security definer set search_path = public as $$
declare v uuid; mine uuid := app.member_id();
begin
  if auth.uid() is null then perform app.fail('Sign in required.'); end if;
  if mine is not null and not app.is_admin() then
    if p_bucket not in ('grievance-attachments','member-documents') or p_path not like mine::text || '/%' then raise exception 'Upload not allowed.' using errcode = '42501'; end if;
    p_owner := mine;
  elsif not (app.has_perm('members.write') or app.has_perm('nominees.write') or app.has_perm('grievances.manage') or app.has_perm('content.edit')) then
    raise exception 'Upload not allowed.' using errcode = '42501';
  elsif p_owner is null and p_bucket <> 'public-content' then perform app.fail('A member record is required for private files.');
  elsif p_owner is not null and p_path not like p_owner::text || '/%' then perform app.fail('Invalid file path.');
  end if;
  insert into files(bucket, path, name, mime, size, owner_member, uploaded_by) values (p_bucket, p_path, p_name, p_mime, p_size, p_owner, auth.uid()) returning id into v;
  return v;
end $$;

create function app.attach(p_grievance uuid, p_member uuid, p_files jsonb) returns void language plpgsql security definer set search_path = public as $$
declare f files;
begin
  for f in select * from files where id in (select value::uuid from jsonb_array_elements_text(coalesce(p_files,'[]'))) loop
    if f.owner_member is distinct from p_member or f.uploaded_by is distinct from auth.uid() then raise exception 'Attachment not allowed.' using errcode = '42501'; end if;
    insert into grievance_attachments(request_id, member_id, storage_path, file_id) values (p_grievance, p_member, f.path, f.id);
  end loop;
end $$;

create function public.grievance_submit(p_category text, p_subject text, p_details text, p_related text default null, p_change jsonb default null, p_remarks text default null, p_files jsonb default '[]') returns text language plpgsql security definer set search_path = public as $$
declare mine uuid := app.me(); c grievance_categories; g uuid; ref text;
begin
  select * into c from grievance_categories where name = p_category and active;
  if not found then perform app.fail('Choose a valid category.'); end if;
  if length(trim(coalesce(p_subject,''))) < 3 or length(trim(coalesce(p_details,''))) < 10 then perform app.fail('Enter a subject and a description of at least 10 characters.'); end if;
  if p_change is not null and c.kind <> 'correction' then perform app.fail('A proposed correction applies only to correction requests.'); end if;
  ref := 'GR-' || to_char(now(),'YYYY') || '-' || lpad(nextval('grievance_ref_seq')::text, 5, '0');
  insert into grievances(reference, member_id, category, subject, details, related, proposed_change, remarks, due_on)
    values (ref, mine, c.name, trim(p_subject), trim(p_details), nullif(p_related,''), p_change, nullif(p_remarks,''), current_date + c.sla_days) returning id into g;
  insert into grievance_status_history(request_id, member_id, status, actor, member_remark) values (g, mine, 'Submitted', auth.uid(), 'Request received');
  perform app.attach(g, mine, p_files);
  perform app.log('Grievance submitted', ref);
  return ref;
end $$;

create function public.grievance_reply(p_ref text, p_body text, p_files jsonb default '[]') returns void language plpgsql security definer set search_path = public as $$
declare mine uuid := app.me(); g grievances;
begin
  select * into g from grievances where reference = p_ref and member_id = mine for update;
  if not found then raise exception 'Request not found.' using errcode = '42501'; end if;
  if g.status <> 'Additional Information Required' then perform app.fail('Additional information can be added only when the office asks for it.'); end if;
  insert into grievance_messages(grievance_id, member_id, author, author_name, body) values (g.id, mine, auth.uid(), 'You (member)', trim(p_body));
  perform app.attach(g.id, mine, p_files);
  update grievances set status = 'Under Review', updated_at = now() where id = g.id;
  insert into grievance_status_history(request_id, member_id, status, actor, member_remark) values (g.id, mine, 'Under Review', auth.uid(), 'Additional information received');
  perform app.log('Grievance information added', p_ref);
end $$;

create function public.mark_notifications_read() returns void language sql security definer set search_path = public as
$$ update notifications set read_at = now() where member_id = app.me() and read_at is null $$;
create function public.set_language(p_lang text) returns void language sql security definer set search_path = public as
$$ update user_profiles set preferred_language = case when p_lang = 'te' then 'te' else 'en' end where id = auth.uid() $$;

create function public.loan_apply(p_scheme text, p_amount bigint, p_months int, p_purpose text, p_sureties jsonb, p_files jsonb default '[]') returns text language plpgsql security definer set search_path = public as $$
declare mine uuid := app.me(); s loan_schemes; ref text; a uuid; g text[] := array(select upper(trim(value)) from jsonb_array_elements_text(coalesce(p_sureties,'[]')) where trim(value) <> '');
begin
  select * into s from loan_schemes where slug = p_scheme and active;
  if not found then perform app.fail('Choose a loan scheme.'); end if;
  if p_amount < 100000 or p_amount > s.max_amount_paise or p_months < 1 or p_months > s.max_months then perform app.fail('Amount or tenure is outside the scheme limits.'); end if;
  if length(trim(p_purpose)) < 3 then perform app.fail('Enter the purpose of the loan.'); end if;
  if cardinality(g) <> s.surety_count or (select count(distinct x) from unnest(g) x) <> s.surety_count
     or (select count(*) from members where society_no = any(g) and status = 'Active' and id <> mine) <> s.surety_count then perform app.fail('The surety society numbers could not be verified.'); end if;
  if exists (select 1 from files where id in (select value::uuid from jsonb_array_elements_text(p_files)) and owner_member is distinct from mine) then raise exception 'Attachment not allowed.' using errcode = '42501'; end if;
  ref := 'LA-' || to_char(now(),'YYYY') || '-' || lpad(nextval('grievance_ref_seq')::text, 5, '0');
  insert into loan_applications(reference, member_id, scheme_id, amount_paise, months, purpose, stage, sureties, files)
    values (ref, mine, s.id, p_amount, p_months, trim(p_purpose), 'Submitted', g, array(select value::uuid from jsonb_array_elements_text(p_files))) returning id into a;
  insert into loan_application_history(application_id, member_id, stage, actor, actor_name) values (a, mine, 'Submitted', auth.uid(), 'Member');
  perform app.log('Loan application submitted', ref);
  return ref;
end $$;
