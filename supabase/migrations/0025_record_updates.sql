-- Match a reviewed document to an existing member and propose selected field updates. A second officer applies them.
-- Values that were not read are never proposed, and no financial figure can be changed this way. Additive.
create table record_changes (
  id uuid primary key default gen_random_uuid(), document_id uuid not null references digi_documents, member_id uuid not null references members,
  changes jsonb not null, status text not null default 'Proposed' check (status in ('Proposed','Applied','Rejected')),
  proposed_by uuid not null references user_profiles, proposed_at timestamptz not null default now(), decided_by uuid references user_profiles, decided_at timestamptz, reason text,
  check (status <> 'Applied' or (decided_by is not null and decided_by <> proposed_by)));
create unique index one_open_change on record_changes (document_id, member_id) where status = 'Proposed';
alter table record_changes enable row level security;
revoke all on record_changes from public, anon, authenticated;
create trigger no_delete before delete on record_changes for each row execute function app.forbid_change();

create function app.member_fields(p uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('name', m.full_name, 'relativeName', m.relative_name, 'gender', m.gender, 'dob', m.date_of_birth, 'mobile', m.mobile, 'email', m.email, 'address', m.address,
    'generalNo', d.general_no, 'rank', d.rank, 'unit', d.unit, 'joined', d.joined_service, 'retirement', d.retirement_date)
  from members m left join member_service_details d on d.member_id = m.id where m.id = p $$;
revoke execute on function app.member_fields(uuid) from public, anon, authenticated;

-- Candidates by exact identifiers only. Name alone never matches.
create function public.record_match(p_ref text, p_member_no text default '') returns jsonb language plpgsql stable security definer set search_path = public as $$
declare d digi_documents; f jsonb; ids uuid[];
begin
  perform app.need('documents.read'); perform app.need('members.read');
  select * into d from digi_documents where reference = p_ref;
  if not found then perform app.fail('Document not found.'); end if;
  f := d.fields;
  select array_agg(distinct m.id) into ids from members m left join member_service_details s on s.member_id = m.id
    where m.society_no = btrim(p_member_no) or m.id = d.member_id or m.society_no = f->>'societyNo' or upper(s.employee_id) = upper(f->>'employeeId') or upper(s.general_no) = upper(f->>'generalNo')
       or m.id in (select member_id from loan_accounts where upper(reference) = upper(f->>'loanRef'))
       or m.id in (select member_id from loan_applications where upper(reference) = upper(f->>'applicationRef'));
  return jsonb_build_object(
    'candidates', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'name', m.full_name, 'societyNo', m.society_no, 'current', app.member_fields(m.id),
        'matchedOn', to_jsonb(array_remove(array[case when m.society_no = f->>'societyNo' then 'Membership number' end, case when upper(s.employee_id) = upper(f->>'employeeId') then 'Employee Code' end,
          case when upper(s.general_no) = upper(f->>'generalNo') then 'General number' end, case when m.society_no = btrim(p_member_no) then 'Chosen by officer' end], null)),
        'nameDiffers', coalesce(lower(btrim(f->>'name')) <> lower(btrim(m.full_name)), false)))
      from members m left join member_service_details s on s.member_id = m.id where m.id = any(ids)), '[]'),
    'changes', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'member', m.full_name || ' (' || m.society_no || ')', 'status', c.status, 'changes', c.changes, 'mine', c.proposed_by = auth.uid(), 'reason', c.reason) order by c.proposed_at desc)
      from record_changes c join members m on m.id = c.member_id where c.document_id = d.id), '[]'),
    'duplicates', coalesce((select jsonb_agg(distinct o.reference) from digi_files a join digi_files b on b.sha256 = a.sha256 and b.document_id <> a.document_id join digi_documents o on o.id = b.document_id where a.document_id = d.id), '[]'));
end $$;

create function public.record_propose(p_ref text, p_member uuid, p_fields jsonb) returns uuid language plpgsql security definer set search_path = public as $$
declare d digi_documents; cur jsonb; k text; v text; list jsonb := '[]'; i uuid;
begin
  perform app.need('documents.process'); perform app.need('members.read');
  select * into d from digi_documents where reference = p_ref;
  if not found or d.status in ('Uploaded','Rejected') then perform app.fail('Review the document before proposing changes.'); end if;
  cur := app.member_fields(p_member);
  if cur is null then perform app.fail('Choose a member.'); end if;
  for k in select jsonb_array_elements_text(p_fields) loop
    v := btrim(coalesce(d.fields->>k, ''));
    if not cur ? k then perform app.fail('That field cannot be updated from a document.'); end if;
    if v = '' or v ~ '[?�]' then perform app.fail('An unreadable value cannot replace a record.'); end if;
    if v is distinct from cur->>k then list := list || jsonb_build_object('field', k, 'from', cur->>k, 'to', v); end if;
  end loop;
  if jsonb_array_length(list) = 0 then perform app.fail('Select at least one value that differs from the record.'); end if;
  if exists (select 1 from record_changes where document_id = d.id and member_id = p_member and status = 'Proposed') then perform app.fail('A proposal is already awaiting approval.'); end if;
  insert into record_changes(document_id, member_id, changes, proposed_by) values (d.id, p_member, list, auth.uid()) returning id into i;
  perform app.log('Record update proposed', d.reference, jsonb_build_object('fields', (select jsonb_agg(x->>'field') from jsonb_array_elements(list) x)));
  return i;
end $$;

create function public.record_decide(p_id uuid, p_approve boolean, p_reason text default '') returns void language plpgsql security definer set search_path = public as $$
declare c record_changes; x jsonb; k text; v text; cur jsonb;
begin
  perform app.need('documents.approve'); perform app.need('members.read');
  select * into c from record_changes where id = p_id for update;
  if not found or c.status <> 'Proposed' then perform app.fail('This proposal has already been decided.'); end if;
  if not p_approve then
    if length(btrim(coalesce(p_reason,''))) < 5 then perform app.fail('Give the reason for rejecting.'); end if;
    update record_changes set status = 'Rejected', decided_by = auth.uid(), decided_at = now(), reason = btrim(p_reason) where id = c.id;
    return;
  end if;
  if c.proposed_by = auth.uid() then perform app.fail('Maker-checker: another officer must approve this update.'); end if;
  perform 1 from members where id = c.member_id for update;
  cur := app.member_fields(c.member_id);
  insert into member_service_details(member_id) values (c.member_id) on conflict do nothing;
  for x in select * from jsonb_array_elements(c.changes) loop
    k := x->>'field'; v := x->>'to';
    if cur->>k is distinct from x->>'from' then perform app.fail('The record has changed since this was proposed. Reject it and propose again.'); end if;
    case k
      when 'name' then update members set full_name = v where id = c.member_id;
      when 'relativeName' then update members set relative_name = v where id = c.member_id;
      when 'gender' then update members set gender = v where id = c.member_id;
      when 'dob' then update members set date_of_birth = v::date where id = c.member_id;
      when 'mobile' then if v !~ '^[6-9][0-9]{9}$' then perform app.fail('The mobile number is not valid.'); end if; update members set mobile = v where id = c.member_id;
      when 'email' then update members set email = v where id = c.member_id;
      when 'address' then update members set address = v where id = c.member_id;
      when 'generalNo' then update member_service_details set general_no = v where member_id = c.member_id;
      when 'rank' then update member_service_details set rank = v where member_id = c.member_id;
      when 'unit' then update member_service_details set unit = v where member_id = c.member_id;
      when 'joined' then update member_service_details set joined_service = v::date where member_id = c.member_id;
      when 'retirement' then update member_service_details set retirement_date = v::date where member_id = c.member_id;
    end case;
  end loop;
  update record_changes set status = 'Applied', decided_by = auth.uid(), decided_at = now() where id = c.id;
  perform app.notify(c.member_id, 'Your member record was updated from a verified document', '/member/profile');
  perform app.log('Record update applied', c.id::text, jsonb_build_object('fields', (select jsonb_agg(y->>'field') from jsonb_array_elements(c.changes) y)));
end $$;
do $$ declare f text; begin
  foreach f in array array['record_match(text,text)','record_propose(text,uuid,jsonb)','record_decide(uuid,boolean,text)'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
