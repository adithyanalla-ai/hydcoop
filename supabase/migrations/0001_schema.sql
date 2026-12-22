-- Money is stored as bigint paise. Never float, never money type.
create extension if not exists pgcrypto;
create type app_role as enum ('member','staff','accounts','manager','committee','content','sysadmin');
create type content_state as enum ('Draft','Under review','Approved','Published','Archived');
create type request_state as enum ('Submitted','Verified','Approved','Rejected','Resolved');
create type loan_stage as enum ('Draft','Submitted','Under document verification','Under eligibility verification','Surety verification','Pending approval','Approved','Rejected','Disbursed','Closed');

-- identity and permissions
create table user_profiles (id uuid primary key references auth.users(id) on delete cascade, display_name text not null, preferred_language text not null default 'en' check (preferred_language in ('en','te')), created_at timestamptz not null default now());
create table roles (name app_role primary key, description text not null);
create table permissions (code text primary key);
create table role_permissions (role app_role references roles, permission text references permissions, primary key (role, permission));
create table user_roles (user_id uuid references user_profiles on delete cascade, role app_role references roles, granted_by uuid references user_profiles, granted_at timestamptz not null default now(), primary key (user_id, role));

-- members and nominees
create table members (id uuid primary key default gen_random_uuid(), gl_id text unique, society_no text not null unique, full_name text not null, relative_name text, gender text, date_of_birth date not null, community text,
  mobile text not null, email text, address text, admission_date date, status text not null default 'Inactive' check (status in ('Active','Inactive','Closed')), created_at timestamptz not null default now());
create table member_account_links (member_id uuid primary key references members, user_id uuid not null unique references user_profiles, linked_at timestamptz not null default now());
create table member_service_details (member_id uuid primary key references members, employee_id text unique, general_no text unique, rank text, unit text, posting text, joined_service date, retirement_date date, service_status text check (service_status in ('Serving','Retired')));
create table member_bank_accounts (id uuid primary key default gen_random_uuid(), member_id uuid not null references members, bank_name text not null, account_last4 char(4) not null check (account_last4 ~ '^[0-9]{4}$'), ifsc text not null, verified boolean not null default false, active boolean not null default true);
create unique index one_active_bank on member_bank_accounts(member_id) where active;
create table member_photographs (id uuid primary key default gen_random_uuid(), member_id uuid not null references members, storage_path text not null unique, approved boolean not null default false, replaced_at timestamptz, created_at timestamptz not null default now());
create unique index one_current_photo on member_photographs(member_id) where approved and replaced_at is null;
create table member_documents (id uuid primary key default gen_random_uuid(), member_id uuid not null references members, category text not null, title text not null, storage_path text not null unique, verified_by uuid references user_profiles, created_at timestamptz not null default now());
create table nomination_versions (id uuid primary key default gen_random_uuid(), member_id uuid not null references members, version int not null, effective_from date not null, active boolean not null default false, requested_by uuid references user_profiles, approved_by uuid references user_profiles,
  unique (member_id, version), check (not active or (approved_by is not null and approved_by is distinct from requested_by)));
create unique index one_active_nomination on nomination_versions(member_id) where active;
create table nominees (id uuid primary key default gen_random_uuid(), version_id uuid not null references nomination_versions on delete restrict, member_id uuid not null references members, full_name text not null, relationship text not null, date_of_birth date not null, phone text, address text, share_percent int not null check (share_percent between 1 and 100), guardian_name text);
create table nominee_photographs (id uuid primary key default gen_random_uuid(), nominee_id uuid not null references nominees, member_id uuid not null references members, storage_path text not null unique);
create table nominee_documents (id uuid primary key default gen_random_uuid(), nominee_id uuid not null references nominees, member_id uuid not null references members, title text not null, storage_path text not null unique);

-- financial operations (authoritative source is Smart CBS; app roles get read access only)
create table account_types (code text primary key, name text not null, withdrawable boolean not null default false, is_welfare boolean not null default false);
create table financial_accounts (id uuid primary key default gen_random_uuid(), member_id uuid not null references members, account_type text not null references account_types, opening_paise bigint not null default 0, unique (member_id, account_type));
create table ledger_entries (id bigint generated always as identity primary key, account_id uuid not null references financial_accounts, member_id uuid not null references members, entry_date date not null, kind text not null check (kind in ('contribution','withdrawal','adjustment','reversal')),
  amount_paise bigint not null check (amount_paise <> 0), narration text not null, reverses_id bigint unique references ledger_entries, source_ref text, created_at timestamptz not null default now(), check ((kind = 'reversal') = (reverses_id is not null)));
create table loan_schemes (id uuid primary key default gen_random_uuid(), name text not null unique, annual_rate_bps int not null check (annual_rate_bps between 0 and 4000), max_months int not null check (max_months > 0), max_amount_paise bigint not null check (max_amount_paise > 0), eligibility text, required_documents text[] not null default '{}', surety_count int not null default 0, approved_by uuid references user_profiles, active boolean not null default false);
create table loan_applications (id uuid primary key default gen_random_uuid(), reference text not null unique, member_id uuid not null references members, scheme_id uuid not null references loan_schemes, amount_paise bigint not null check (amount_paise > 0), months int not null check (months > 0), purpose text not null, stage loan_stage not null default 'Draft', created_at timestamptz not null default now());
create table loan_accounts (id uuid primary key default gen_random_uuid(), reference text not null unique, member_id uuid not null references members, scheme_id uuid not null references loan_schemes, application_id uuid references loan_applications, sanctioned_on date not null, disbursed_on date, sanctioned_paise bigint not null check (sanctioned_paise > 0), rate_bps int not null, months int not null, outstanding_principal_paise bigint not null check (outstanding_principal_paise >= 0), interest_due_paise bigint not null default 0, closed_on date);
create table repayment_schedules (loan_id uuid references loan_accounts, instalment int, due_month date not null, principal_paise bigint not null, interest_paise bigint not null, primary key (loan_id, instalment));
create table loan_transactions (id bigint generated always as identity primary key, loan_id uuid not null references loan_accounts, member_id uuid not null references members, txn_date date not null, principal_paise bigint not null default 0, interest_paise bigint not null default 0, reverses_id bigint unique references loan_transactions, source_ref text);
create table sureties (id uuid primary key default gen_random_uuid(), loan_id uuid not null references loan_accounts, guarantor_member_id uuid not null references members, start_date date not null, released_on date, unique (loan_id, guarantor_member_id));
create table monthly_demands (id uuid primary key default gen_random_uuid(), member_id uuid not null references members, demand_month date not null check (extract(day from demand_month) = 1), generated_on date not null,
  share_paise bigint not null default 0, entrance_paise bigint not null default 0, thrift_paise bigint not null default 0, voluntary_paise bigint not null default 0, mbf_paise bigint not null default 0, loan_principal_paise bigint not null default 0, loan_interest_paise bigint not null default 0, surety_recovery_paise bigint not null default 0, surety_inward_paise bigint not null default 0, other_paise bigint not null default 0, instalment_no int, stopped boolean not null default false,
  total_paise bigint generated always as (share_paise+entrance_paise+thrift_paise+voluntary_paise+mbf_paise+loan_principal_paise+loan_interest_paise+surety_recovery_paise+other_paise) stored, unique (member_id, demand_month));
create table recovery_transactions (id bigint generated always as identity primary key, demand_id uuid not null references monthly_demands, member_id uuid not null references members, recovered_on date not null, amount_paise bigint not null, exceptional boolean not null default false, source_ref text);
create table financial_adjustments (id uuid primary key default gen_random_uuid(), member_id uuid not null references members, demand_id uuid references monthly_demands, amount_paise bigint not null, reason text not null, initiated_by uuid not null references user_profiles, approved_by uuid references user_profiles, check (approved_by is distinct from initiated_by));

-- services, welfare, approvals
create table service_categories (name text primary key);
create table service_requests (id uuid primary key default gen_random_uuid(), reference text not null unique, member_id uuid not null references members, category text not null references service_categories, details text not null check (length(details) <= 2000), proposed_change jsonb, status request_state not null default 'Submitted', assigned_to uuid references user_profiles, resolution text, created_at timestamptz not null default now());
create table request_attachments (id uuid primary key default gen_random_uuid(), request_id uuid not null references service_requests, member_id uuid not null references members, storage_path text not null unique);
create table request_status_history (id bigint generated always as identity primary key, request_id uuid not null references service_requests, member_id uuid not null references members, status request_state not null, actor uuid references user_profiles, member_remark text, at timestamptz not null default now());
create table welfare_schemes (id uuid primary key default gen_random_uuid(), name text not null, kind text not null check (kind in ('welfare','mbf','scholarship','family','other')), eligibility text, documents text, opens_on date, closes_on date, benefit text, published boolean not null default false);
create table welfare_applications (request_id uuid primary key references service_requests, scheme_id uuid not null references welfare_schemes, member_id uuid not null references members);
create view scholarships with (security_invoker = true) as select * from welfare_schemes where kind = 'scholarship';
create table settlement_requests (request_id uuid primary key references service_requests, member_id uuid not null references members, settled_paise bigint, settled_on date);
create view grievances with (security_invoker = true) as select * from service_requests where category = 'General grievance';
create table approval_workflows (id uuid primary key default gen_random_uuid(), subject_table text not null, subject_id uuid not null, initiated_by uuid not null references user_profiles, verified_by uuid references user_profiles, approved_by uuid references user_profiles, decided_at timestamptz,
  check (approved_by is distinct from initiated_by), check (approved_by is null or approved_by is distinct from verified_by));

-- leadership, governance, content
create table leadership_positions (id uuid primary key default gen_random_uuid(), title text not null unique, sort_order int not null default 0, active boolean not null default true);
create table office_bearer_profiles (id uuid primary key default gen_random_uuid(), full_name text not null, position_id uuid references leadership_positions, department_designation text, biography text, responsibilities text, contributions text, official_contact text, contact_public boolean not null default false, photo_path text, sort_order int not null default 0, state content_state not null default 'Draft');
create table management_committees (id uuid primary key default gen_random_uuid(), name text not null, starts_on date, ends_on date, is_current boolean not null default false, photo_path text, state content_state not null default 'Draft');
create table committee_memberships (committee_id uuid references management_committees, profile_id uuid references office_bearer_profiles, position_id uuid references leadership_positions, sort_order int not null default 0, primary key (committee_id, profile_id));
create table committee_tenures (id uuid primary key default gen_random_uuid(), profile_id uuid not null references office_bearer_profiles, position_id uuid not null references leadership_positions, starts_on date not null, ends_on date, check (ends_on is null or ends_on >= starts_on));
create table content_items (id uuid primary key default gen_random_uuid(), type text not null check (type in ('page','notice','circular','activity','document','faq','statistic')), title text not null, body text not null default '', category text not null default 'General', audience text not null default 'public' check (audience in ('public','members','group')), audience_group text, pinned boolean not null default false, priority boolean not null default false, publish_date date, expires_on date, venue text, attachment_path text, cover_path text, state content_state not null default 'Draft', author uuid not null references user_profiles, approved_by uuid references user_profiles,
  check (state not in ('Approved','Published') or (approved_by is not null and approved_by <> author)));
create table event_gallery_images (id uuid primary key default gen_random_uuid(), content_id uuid not null references content_items on delete cascade, storage_path text not null unique, alt_text text not null, sort_order int not null default 0);
create table content_translations (content_id uuid references content_items on delete cascade, language text check (language in ('te','en')), title text not null, body text not null default '', approved boolean not null default false, primary key (content_id, language));

-- operations
create table notifications (id bigint generated always as identity primary key, member_id uuid not null references members, title text not null, href text not null, read_at timestamptz, created_at timestamptz not null default now());
create table tasks (id uuid primary key default gen_random_uuid(), title text not null, assignee uuid references user_profiles, due_on date, done boolean not null default false);
create table correspondence (id uuid primary key default gen_random_uuid(), direction text not null check (direction in ('Inward','Outward')), reference text not null unique, party text not null, subject text not null, on_date date not null default current_date);
create table audit_logs (id bigint generated always as identity primary key, at timestamptz not null default now(), actor uuid, action text not null, target text not null, detail jsonb);
create table import_batches (id uuid primary key default gen_random_uuid(), file_name text not null, file_sha256 text unique, uploaded_by uuid not null references user_profiles, approved_by uuid references user_profiles, status text not null default 'Staged' check (status in ('Staged','Accepted','Discarded')), created_at timestamptz not null default now(), check (approved_by is distinct from uploaded_by), check (status <> 'Accepted' or approved_by is not null));
create table import_records (id bigint generated always as identity primary key, batch_id uuid not null references import_batches on delete cascade, line int not null, raw jsonb not null, errors text[] not null default '{}', unique (batch_id, line));
create table reconciliation_records (id bigint generated always as identity primary key, batch_id uuid not null references import_batches, member_id uuid references members, field text not null, ledger_paise bigint, source_paise bigint, resolved_by uuid references user_profiles, resolution text);
create table integration_status (system text primary key, mode text not null, last_success timestamptz, data_as_of date, message text);

create index on ledger_entries (member_id, entry_date);
create index on loan_accounts (member_id);
create index on loan_transactions (loan_id, txn_date);
create index on sureties (guarantor_member_id);
create index on monthly_demands (demand_month);
create index on service_requests (status, created_at);
create index on service_requests (member_id);
create index on notifications (member_id, created_at desc);
create index on content_items (type, state, publish_date desc);
create index on audit_logs (at desc);
