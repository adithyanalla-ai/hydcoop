-- Unified Member/Admin platform. Extends 0001-0003; no existing table is duplicated.
-- Requested name -> table: member_photos=member_photographs, nominee_versions=nomination_versions, nominee_photos=nominee_photographs,
-- financial_transactions=ledger_entries, loan_repayments=loan_transactions, board_members=office_bearer_profiles,
-- board_positions=leadership_positions, committee_history=committee_tenures, notices/events/governance_documents/website_content=content_items,
-- event_photos=event_gallery_images, translations=content_translations.
-- Supabase grants new relations to the API roles by default; this view is for reading only.
revoke all on scholarships from anon, authenticated; grant select on scholarships to authenticated;
drop view grievances;
alter table service_categories rename to grievance_categories;
alter table service_requests rename to grievances;
alter table request_attachments rename to grievance_attachments;
alter table request_status_history rename to grievance_status_history;

create table grievance_statuses (code text primary key, label text not null, sort_order int not null, closed boolean not null default false);
insert into grievance_statuses values ('Submitted','Submitted',1,false),('Under Review','Under Review',2,false),('Additional Information Required','Additional Information Required',3,false),
  ('Approved','Approved',4,false),('Resolved','Resolved',5,true),('Rejected','Rejected',6,true),('Closed','Closed',7,true);
alter table grievances alter column status drop default;
alter table grievances alter column status type text using (case status::text when 'Verified' then 'Under Review' else status::text end);
alter table grievances alter column status set default 'Submitted';
alter table grievances add foreign key (status) references grievance_statuses;
alter table grievance_status_history alter column status type text using (case status::text when 'Verified' then 'Under Review' else status::text end);
alter table grievance_categories add column kind text not null default 'general' check (kind in ('correction','financial','general')),
  add column field text, add column sla_days int not null default 15 check (sla_days between 1 and 365), add column active boolean not null default true, add column sort_order int not null default 100;
alter table grievances add column subject text not null default '' check (length(subject) <= 150), add column related text, add column remarks text,
  add column due_on date, add column reviewed_by uuid references user_profiles, add column approved_by uuid references user_profiles,
  add column resolved_at timestamptz, add column updated_at timestamptz not null default now(), add column cbs_reference text,
  add check (approved_by is null or approved_by is distinct from reviewed_by);
create sequence grievance_ref_seq;
create table grievance_messages (id bigint generated always as identity primary key, grievance_id uuid not null references grievances, member_id uuid not null references members,
  author uuid references user_profiles, author_name text not null, internal boolean not null default false, body text not null check (length(body) between 1 and 2000), at timestamptz not null default now());

create table files (id uuid primary key default gen_random_uuid(), bucket text not null check (bucket in ('member-photos','nominee-photos','member-documents','nominee-documents','grievance-attachments','financial-documents','public-content')),
  path text not null unique, name text not null, mime text not null check (mime in ('image/jpeg','image/png','image/webp','application/pdf')), size int not null check (size between 1 and 4194304),
  owner_member uuid references members, uploaded_by uuid references user_profiles, is_public boolean not null default false, created_at timestamptz not null default now(),
  check (not (is_public and owner_member is not null)), check (not is_public or bucket = 'public-content'));
alter table grievance_attachments add column file_id uuid references files;
alter table member_photographs add column file_id uuid references files;
alter table member_documents add column file_id uuid references files;
alter table member_documents alter column storage_path drop not null;
alter table nominees add column photo_file uuid references files, add column document_file uuid references files;

alter table members add column demand_stopped boolean not null default false, add column mbf_due_paise bigint not null default 0, add column created_by uuid references user_profiles;
alter table loan_accounts add column paid_instalments int not null default 0, add column emi_paise bigint;
alter table loan_applications add column sureties text[] not null default '{}', add column files uuid[] not null default '{}';
create table loan_application_history (id bigint generated always as identity primary key, application_id uuid not null references loan_applications, member_id uuid not null references members, stage loan_stage not null, actor uuid references user_profiles, actor_name text not null, at timestamptz not null default now());
alter table loan_schemes add column slug text unique;
create table record_corrections (id bigint generated always as identity primary key, member_id uuid not null references members, grievance_id uuid references grievances, field text not null, old_value text, new_value text,
  reason text not null, made_by uuid references user_profiles, made_by_name text not null, approved_by uuid references user_profiles, approved_by_name text, at timestamptz not null default now());

alter table office_bearer_profiles add column full_name_te text, add column designation text not null default '', add column police_designation text,
  add column tenure_start date, add column tenure_end date, add column featured boolean not null default false, add column active boolean not null default true,
  add column photo_file uuid references files, add column author uuid references user_profiles, add column approved_by uuid references user_profiles,
  add check (tenure_end is null or tenure_start is null or tenure_end >= tenure_start),
  add check (state not in ('Approved','Published') or approved_by is null or approved_by is distinct from author);
alter table content_items drop constraint content_items_type_check;
alter table content_items add check (type in ('page','notice','circular','activity','document','faq','statistic','welfare'));
alter table content_items add column meta jsonb not null default '{}', add column attachment_file uuid references files, add column image_file uuid references files, add column sort_order int not null default 0;

alter table import_batches add column kind text not null default 'members', add column headers jsonb not null default '[]', add column raw jsonb not null default '[]', add column mapping jsonb;
alter table import_batches drop constraint import_batches_status_check;
alter table import_batches add check (status in ('Mapping','Staged','Accepted','Discarded')), drop constraint import_batches_file_sha256_key;
create table import_validation_errors (id bigint generated always as identity primary key, batch_id uuid not null references import_batches on delete cascade, line int not null, message text not null);
create table app_settings (key text primary key, value jsonb not null);
insert into app_settings values ('max_nominees','4');
alter table user_profiles add column login text unique;

create index on grievances (status, due_on);
create index on grievance_messages (grievance_id);
create index on grievance_attachments (request_id);
create index on grievance_status_history (request_id);
create index on record_corrections (member_id, at desc);
create index on files (owner_member);
create index on members (full_name);

insert into permissions select unnest(array['members.read','members.write','members.approve','nominees.write','nominees.approve','grievances.manage','grievances.approve','financial.read',
  'loans.process','loans.approve','imports.stage','imports.approve','content.edit','content.publish','reports','users.manage','audit.read','settings.manage','tasks','correspondence']) on conflict do nothing;
