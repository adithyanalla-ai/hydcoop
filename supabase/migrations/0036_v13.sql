-- V1.3. Additive: no table is dropped, no member or financial row is changed.

-- 1. Private files could not be opened on Supabase. In the rule below, the bare `name` resolved to files.name, not to
--    the object's name, so it compared a file's path with its file name. The intended rule is unchanged: a stored
--    object may be read only by someone who may read its row in public.files.
drop policy read_registered on storage.objects;
create policy read_registered on storage.objects for select to anon, authenticated
  using (exists (select 1 from public.files f where f.bucket = objects.bucket_id and f.path = objects.name));

-- 2. A borrower may see the current photograph of a person standing surety for their own open loan, and nothing else.
create function app.is_my_surety_photo(p_file uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from member_photographs p join sureties g on g.guarantor_member_id = p.member_id join loan_accounts l on l.id = g.loan_id
    where p.file_id = p_file and p.approved and p.replaced_at is null and l.member_id = app.member_id() and l.closed_on is null and g.released_on is null) $$;
revoke execute on function app.is_my_surety_photo(uuid) from public, anon;
grant execute on function app.is_my_surety_photo(uuid) to authenticated;
create policy surety_photo_read on files for select to authenticated using (bucket = 'member-photos' and app.is_my_surety_photo(id));

create function public.member_loan_sureties(p_loan uuid default null) returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('loanId', l.id, 'loanRef', l.reference, 'scheme', sc.name, 'name', m.full_name, 'societyNo', m.society_no, 'rank', d.rank,
      'start', g.start_date, 'status', case when l.closed_on is null and g.released_on is null then 'Active' else 'Released' end,
      'photoId', case when l.closed_on is null and g.released_on is null then
        (select p.file_id from member_photographs p where p.member_id = m.id and p.approved and p.replaced_at is null) end) order by l.reference, m.full_name), '[]')
  from sureties g join loan_accounts l on l.id = g.loan_id join members m on m.id = g.guarantor_member_id join loan_schemes sc on sc.id = l.scheme_id
  left join member_service_details d on d.member_id = m.id
  where l.member_id = app.member_id() and (p_loan is null or l.id = p_loan) $$;

create function public.surety_photos() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not (app.has_perm('loans.process') or app.has_perm('loans.approve')) then perform app.need('loans.process'); end if;
  return coalesce((select jsonb_object_agg(g.id, jsonb_build_object('societyNo', m.society_no, 'rank', d.rank,
      'photoId', case when app.has_perm('members.private') then (select p.file_id from member_photographs p where p.member_id = m.id and p.approved and p.replaced_at is null) end))
    from sureties g join members m on m.id = g.guarantor_member_id left join member_service_details d on d.member_id = m.id), '{}');
end $$;

-- 3. Board directory: hierarchy tier, unit, and current or former committee.
alter table office_bearer_profiles add column tier smallint not null default 3 check (tier between 1 and 5),
  add column unit text, add column former boolean not null default false;
update office_bearer_profiles set tier = 1 where featured;

create or replace function public.board_save(p jsonb) returns uuid language plpgsql security definer set search_path = public as $$
declare v uuid := nullif(p->>'id','')::uuid; t smallint := coalesce(nullif(p->>'tier','')::smallint, case when (p->>'featured')::boolean then 1 else 3 end);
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
    sort_order = coalesce(nullif(p->>'order','')::int, 100), tier = t, featured = (t = 1), unit = nullif(p->>'unit',''), former = coalesce((p->>'former')::boolean,false),
    active = coalesce((p->>'active')::boolean,true), photo_file = coalesce(nullif(p->>'photoId','')::uuid, photo_file), state = 'Draft', author = auth.uid(), approved_by = null where id = v;
  perform app.log('Board profile saved as draft', p->>'designation');
  return v;
end $$;

-- Hierarchy details for the published directory (anonymous) and for editors (every state).
create function public.board_details() returns jsonb language sql stable security invoker set search_path = public as $$
  select coalesce(jsonb_object_agg(b.id, jsonb_build_object('tier', b.tier, 'unit', b.unit, 'former', b.former)), '{}') from office_bearer_profiles b $$;
-- anonymous visitors read named columns only; row level security still limits them to published, active profiles
grant select (tier, unit, former) on office_bearer_profiles to anon;
grant execute on function public.board_details() to anon, authenticated;

-- 4. Event album captions and order. Any change returns the event to Draft, like adding a photograph does.
create function public.event_photo_update(p_content uuid, p_file uuid, p_alt text, p_move int default 0) returns void language plpgsql security definer set search_path = public as $$
declare ids uuid[]; i int; j int; other uuid;
begin
  perform app.need('content.edit');
  if length(btrim(coalesce(p_alt,''))) < 3 then perform app.fail('Describe the photograph.'); end if;
  perform 1 from content_items where id = p_content and type = 'activity' for update;
  if not found then perform app.fail('Event not found.'); end if;
  select array_agg(file_id order by sort_order, id) into ids from event_gallery_images where content_id = p_content and file_id is not null;
  i := array_position(ids, p_file);
  if i is null then perform app.fail('Photograph not found.'); end if;
  update event_gallery_images set alt_text = btrim(p_alt) where content_id = p_content and file_id = p_file;
  j := i + sign(p_move)::int;
  if p_move <> 0 and j between 1 and array_length(ids, 1) then other := ids[j]; ids[j] := p_file; ids[i] := other; end if;
  update event_gallery_images set sort_order = array_position(ids, file_id) where content_id = p_content and file_id is not null;
  update content_items set state = 'Draft', approved_by = null, author = auth.uid() where id = p_content;
  perform app.log('Event photograph updated', p_content::text);
end $$;

-- Switching an announcement off takes effect at once; it needs no new approval because nothing new is shown.
create function public.announcement_toggle(p_id uuid, p_on boolean) returns void language plpgsql security definer set search_path = public as $$
begin
  perform app.need('content.publish');
  update content_items set meta = case when p_on then meta - 'disabled' else meta || '{"disabled":"true"}' end where id = p_id and type = 'notice' and priority;
  if not found then perform app.fail('Announcement not found.'); end if;
  perform app.log(case when p_on then 'Announcement switched on' else 'Announcement switched off' end, p_id::text);
end $$;

-- 5. One correction request with several fields, decided field by field.
create sequence correction_ref_seq;
create table correction_requests (
  id uuid primary key default gen_random_uuid(), reference text not null unique, member_id uuid not null references members,
  reason text not null check (length(reason) between 5 and 1000), submitted_at timestamptz not null default now(),
  verified_by uuid references user_profiles, verified_at timestamptz, officer_remark text, updated_at timestamptz not null default now());
create table correction_items (
  id uuid primary key default gen_random_uuid(), request_id uuid not null references correction_requests, member_id uuid not null references members,
  field text not null check (field in ('name','relative_name','gender','dob','mobile','email','address','admission_date','rank','unit','posting','general_no','joined_service','retirement_date','photo')),
  old_value text, new_value text not null, status text not null default 'Pending' check (status in ('Pending','Information Required','Approved','Rejected')),
  remark text, decided_by uuid references user_profiles, decided_at timestamptz, unique (request_id, field));
-- Two open requests can never propose the same field.
create unique index one_open_correction on correction_items (member_id, field) where status in ('Pending','Information Required');
create table correction_files (request_id uuid not null references correction_requests, file_id uuid not null references files, added_at timestamptz not null default now(), primary key (request_id, file_id));
alter table correction_requests enable row level security;
alter table correction_items enable row level security;
alter table correction_files enable row level security;
revoke all on correction_requests, correction_items, correction_files from public, anon, authenticated;
create trigger no_delete before delete on correction_requests for each row execute function app.forbid_change();
create trigger no_delete before delete on correction_items for each row execute function app.forbid_change();

create function app.correction_current(p_member uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('name', m.full_name, 'relative_name', m.relative_name, 'gender', m.gender, 'dob', m.date_of_birth, 'mobile', m.mobile, 'email', m.email, 'address', m.address,
    'admission_date', m.admission_date, 'rank', d.rank, 'unit', d.unit, 'posting', d.posting, 'general_no', d.general_no, 'joined_service', d.joined_service, 'retirement_date', d.retirement_date,
    'photo', (select p.file_id from member_photographs p where p.member_id = m.id and p.approved and p.replaced_at is null))
  from members m left join member_service_details d on d.member_id = m.id where m.id = p_member $$;
revoke execute on function app.correction_current(uuid) from public, anon, authenticated;

create function app.correction_add_files(p_request uuid, p_member uuid, p_files jsonb) returns void language plpgsql security definer set search_path = public as $$
declare f files;
begin
  for f in select * from files where id in (select value::uuid from jsonb_array_elements_text(coalesce(p_files,'[]'))) loop
    if f.owner_member is distinct from p_member or f.uploaded_by is distinct from auth.uid() then raise exception 'Attachment not allowed.' using errcode = '42501'; end if;
    insert into correction_files(request_id, file_id) values (p_request, f.id) on conflict do nothing;
  end loop;
end $$;
revoke execute on function app.correction_add_files(uuid, uuid, jsonb) from public, anon, authenticated;

create function public.correction_submit(p_reason text, p_items jsonb, p_files jsonb default '[]') returns text language plpgsql security definer set search_path = public as $$
declare mine uuid := app.me(); cur jsonb; x jsonb; k text; v text; r uuid; ref text; n int := 0;
begin
  if length(btrim(coalesce(p_reason,''))) < 5 then perform app.fail('Say why these details need to change.'); end if;
  perform 1 from members where id = mine for update;
  cur := app.correction_current(mine);
  ref := 'CR-' || to_char(now(),'YYYY') || '-' || lpad(nextval('correction_ref_seq')::text, 5, '0');
  insert into correction_requests(reference, member_id, reason) values (ref, mine, btrim(p_reason)) returning id into r;
  for x in select * from jsonb_array_elements(coalesce(p_items,'[]')) loop
    k := x->>'field'; v := btrim(coalesce(x->>'value',''));
    if v = '' or v is not distinct from cur->>k then continue; end if;
    if length(v) > 300 then perform app.fail('A proposed value is too long.'); end if;
    if k = 'mobile' and v !~ '^[6-9][0-9]{9}$' then perform app.fail('Enter a 10 digit mobile number.'); end if;
    if k = 'email' and v !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then perform app.fail('Enter a valid e-mail address.'); end if;
    if k in ('dob','admission_date','joined_service','retirement_date') and v !~ '^\d{4}-\d{2}-\d{2}$' then perform app.fail('Enter a valid date.'); end if;
    if k in ('dob','admission_date','joined_service','retirement_date') then perform v::date; end if;
    if k = 'photo' and not exists (select 1 from files where id = v::uuid and owner_member = mine and uploaded_by = auth.uid() and mime like 'image/%') then perform app.fail('Choose a photograph.'); end if;
    if exists (select 1 from correction_items where member_id = mine and field = k and status in ('Pending','Information Required')) then
      perform app.fail('A request for this detail is already waiting: ' || k); end if;
    insert into correction_items(request_id, member_id, field, old_value, new_value) values (r, mine, k, cur->>k, v);
    n := n + 1;
  end loop;
  if n = 0 then perform app.fail('Change at least one detail.'); end if;
  perform app.correction_add_files(r, mine, p_files);
  perform app.log('Correction request submitted', ref);
  return ref;
end $$;

create function app.correction_json(r correction_requests) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('ref', r.reference, 'submitted', r.submitted_at, 'updated', r.updated_at, 'reason', r.reason, 'verified', r.verified_at, 'remark', r.officer_remark,
    'status', case when exists (select 1 from correction_items where request_id = r.id and status = 'Information Required') then 'Additional Information Required'
      when not exists (select 1 from correction_items where request_id = r.id and status = 'Pending') then 'Decided'
      when r.verified_at is not null then 'Under Review' else 'Submitted' end,
    'items', (select jsonb_agg(jsonb_build_object('id', i.id, 'field', i.field, 'old', i.old_value, 'new', i.new_value, 'status', i.status, 'remark', i.remark, 'decided', i.decided_at) order by i.field)
      from correction_items i where i.request_id = r.id),
    'files', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'name', f.name) order by cf.added_at) from correction_files cf join files f on f.id = cf.file_id where cf.request_id = r.id), '[]')) $$;
revoke execute on function app.correction_json(correction_requests) from public, anon, authenticated;

create function public.my_corrections() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare mine uuid := app.me();
begin
  return coalesce((select jsonb_agg(app.correction_json(r) order by r.submitted_at desc) from correction_requests r where r.member_id = mine), '[]');
end $$;

create function public.correction_reply(p_ref text, p_remark text, p_files jsonb default '[]') returns void language plpgsql security definer set search_path = public as $$
declare mine uuid := app.me(); r correction_requests;
begin
  select * into r from correction_requests where reference = p_ref and member_id = mine for update;
  if not found or not exists (select 1 from correction_items where request_id = r.id and status = 'Information Required') then perform app.fail('No information is waiting to be sent.'); end if;
  if length(btrim(coalesce(p_remark,''))) < 5 then perform app.fail('Enter your answer.'); end if;
  perform app.correction_add_files(r.id, mine, p_files);
  update correction_items set status = 'Pending' where request_id = r.id and status = 'Information Required';
  update correction_requests set reason = left(reason || E'\n' || btrim(p_remark), 1000), verified_by = null, verified_at = null, updated_at = now() where id = r.id;
  perform app.log('Correction information sent', p_ref);
end $$;

create function public.admin_corrections(p_ref text default '') returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not (app.has_perm('grievances.manage') or app.has_perm('grievances.approve')) then perform app.need('grievances.manage'); end if;
  perform app.need('members.private');
  return coalesce((select jsonb_agg(app.correction_json(r) || jsonb_build_object('member', jsonb_build_object('id', m.id, 'name', m.full_name, 'societyNo', m.society_no, 'rank', d.rank,
        'photoId', (select p.file_id from member_photographs p where p.member_id = m.id and p.approved and p.replaced_at is null)),
        'current', app.correction_current(m.id), 'verifiedByMe', r.verified_by is not distinct from auth.uid()) order by m.society_no, r.submitted_at)
    from correction_requests r join members m on m.id = r.member_id left join member_service_details d on d.member_id = m.id
    where case when p_ref = '' then true else r.reference = p_ref end), '[]');
end $$;

create function public.correction_verify(p_ref text, p_remark text default '') returns void language plpgsql security definer set search_path = public as $$
declare r correction_requests;
begin
  perform app.need('grievances.manage'); perform app.need('members.private');
  select * into r from correction_requests where reference = p_ref for update;
  if not found or not exists (select 1 from correction_items where request_id = r.id and status = 'Pending') then perform app.fail('Nothing is waiting for verification.'); end if;
  update correction_requests set verified_by = auth.uid(), verified_at = now(), officer_remark = nullif(btrim(coalesce(p_remark,'')),''), updated_at = now() where id = r.id;
  perform app.log('Correction request verified', p_ref);
end $$;

create function public.correction_decide(p_item uuid, p_decision text, p_remark text default '') returns void language plpgsql security definer set search_path = public as $$
declare i correction_items; r correction_requests; rem text := nullif(btrim(coalesce(p_remark,'')),'');
begin
  if p_decision = 'approve' then perform app.need('grievances.approve');
  elsif not (app.has_perm('grievances.manage') or app.has_perm('grievances.approve')) then perform app.need('grievances.manage'); end if;
  perform app.need('members.private');
  select * into i from correction_items where id = p_item;
  if not found then perform app.fail('Request not found.'); end if;
  select * into r from correction_requests where id = i.request_id for update;
  select * into i from correction_items where id = p_item for update;
  if i.status not in ('Pending','Information Required') then perform app.fail('This detail has already been decided.'); end if;
  if p_decision = 'approve' then
    if i.status <> 'Pending' then perform app.fail('The member has not yet sent the information asked for.'); end if;
    if r.verified_by is null or r.verified_by = auth.uid() then perform app.fail('Maker-checker: a different officer from the verifier must approve.'); end if;
    perform 1 from members where id = i.member_id for update;
    if (app.correction_current(i.member_id)->>i.field) is distinct from i.old_value then perform app.fail('The record has changed since this was requested. Reject it and ask the member to request again.'); end if;
    perform app.apply_field(i.member_id, i.field, to_jsonb(i.new_value), r.reason, null, r.verified_by, auth.uid());
    update correction_items set status = 'Approved', remark = rem, decided_by = auth.uid(), decided_at = now() where id = i.id;
  elsif p_decision in ('reject','info') then
    if length(coalesce(rem,'')) < 5 then perform app.fail('Enter the remark the member will see.'); end if;
    update correction_items set status = case p_decision when 'reject' then 'Rejected' else 'Information Required' end, remark = rem,
      decided_by = case when p_decision = 'reject' then auth.uid() end, decided_at = case when p_decision = 'reject' then now() end where id = i.id;
  else perform app.fail('Unknown decision.'); end if;
  update correction_requests set updated_at = now() where id = r.id;
  perform app.notify(i.member_id, 'Update on request ' || r.reference, '/member/profile/corrections');
  perform app.log('Correction ' || p_decision, r.reference, jsonb_build_object('field', i.field));
end $$;

-- Officers read the supporting files of correction requests only with personal-record access.
do $g$ declare f text; begin
  foreach f in array array['member_loan_sureties(uuid)','surety_photos()','event_photo_update(uuid,uuid,text,int)','correction_submit(text,jsonb,jsonb)','my_corrections()',
    'correction_reply(text,text,jsonb)','announcement_toggle(uuid,boolean)','admin_corrections(text)','correction_verify(text,text)','correction_decide(uuid,text,text)','board_save(jsonb)'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $g$;
