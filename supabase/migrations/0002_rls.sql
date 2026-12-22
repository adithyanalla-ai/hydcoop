-- Default deny: RLS on every table, then narrow grants. Writes by signed-in users go through
-- server code (service role) or the guarded functions below, never direct table writes.
create schema if not exists app;
grant usage on schema app to anon, authenticated;

create function app.member_id() returns uuid language sql stable security definer set search_path = '' as
$$ select member_id from public.member_account_links where user_id = auth.uid() $$;
create function app.has_role(variadic r public.app_role[]) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.user_roles where user_id = auth.uid() and role = any(r)) $$;
grant execute on all functions in schema app to anon, authenticated;

do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;
revoke all on scholarships, grievances from anon; grant select on scholarships, grievances to authenticated;

-- member owns row
do $$ declare t text; begin
  foreach t in array array['member_service_details','member_bank_accounts','member_photographs','member_documents','nomination_versions','nominees','nominee_photographs','nominee_documents',
    'financial_accounts','ledger_entries','loan_applications','loan_accounts','loan_transactions','monthly_demands','recovery_transactions','financial_adjustments',
    'service_requests','request_attachments','request_status_history','welfare_applications','settlement_requests','notifications'] loop
    execute format('create policy own_read on public.%I for select to authenticated using (member_id = app.member_id())', t);
    execute format($p$create policy personnel_read on public.%I for select to authenticated using (app.has_role('staff','accounts','manager'))$p$, t);
  end loop;
end $$;
create policy own_read on members for select to authenticated using (id = app.member_id());
create policy personnel_read on members for select to authenticated using (app.has_role('staff','accounts','manager'));
create policy own_read on member_account_links for select to authenticated using (user_id = auth.uid());
create policy own_read on user_profiles for select to authenticated using (id = auth.uid());
create policy admin_read on user_profiles for select to authenticated using (app.has_role('sysadmin'));
create policy own_read on user_roles for select to authenticated using (user_id = auth.uid());
create policy admin_read on user_roles for select to authenticated using (app.has_role('sysadmin'));
create policy own_read on repayment_schedules for select to authenticated using (exists (select 1 from loan_accounts l where l.id = loan_id and l.member_id = app.member_id()));
create policy personnel_read on repayment_schedules for select to authenticated using (app.has_role('staff','accounts','manager'));
-- A guarantor sees their surety row only; borrower tables stay closed to them.
create policy guarantor_read on sureties for select to authenticated using (guarantor_member_id = app.member_id() or exists (select 1 from loan_accounts l where l.id = loan_id and l.member_id = app.member_id()));
create policy personnel_read on sureties for select to authenticated using (app.has_role('staff','accounts','manager'));
create function public.my_surety_commitments() returns table (loan_reference text, borrower_name text, borrower_society_no text, start_date date, released_on date)
language sql stable security definer set search_path = '' as
$$ select l.reference, m.full_name, m.society_no, s.start_date, s.released_on from public.sureties s
   join public.loan_accounts l on l.id = s.loan_id join public.members m on m.id = l.member_id where s.guarantor_member_id = app.member_id() $$;
revoke all on function public.my_surety_commitments() from public, anon; grant execute on function public.my_surety_commitments() to authenticated;

-- reference data
create policy read_ref on roles for select to authenticated using (true);
create policy read_ref on permissions for select to authenticated using (true);
create policy read_ref on role_permissions for select to authenticated using (true);
create policy read_ref on account_types for select to authenticated using (true);
create policy read_ref on service_categories for select to authenticated using (true);
create policy read_ref on loan_schemes for select to authenticated using (active or app.has_role('staff','accounts','manager'));

-- published content is the only anonymous surface
grant select on content_items, content_translations, event_gallery_images, office_bearer_profiles, leadership_positions, management_committees, committee_memberships, committee_tenures, welfare_schemes to anon;
create policy public_read on content_items for select to anon, authenticated using (state = 'Published' and audience = 'public' and (expires_on is null or expires_on >= current_date));
create policy member_read on content_items for select to authenticated using (state = 'Published' and audience = 'members' and app.member_id() is not null);
create policy editor_read on content_items for select to authenticated using (app.has_role('content','manager'));
create policy public_read on content_translations for select to anon, authenticated using (approved and exists (select 1 from content_items c where c.id = content_id));
create policy public_read on event_gallery_images for select to anon, authenticated using (exists (select 1 from content_items c where c.id = content_id));
create policy public_read on office_bearer_profiles for select to anon, authenticated using (state = 'Published');
create policy public_read on leadership_positions for select to anon, authenticated using (active);
create policy public_read on management_committees for select to anon, authenticated using (state = 'Published');
create policy public_read on committee_memberships for select to anon, authenticated using (exists (select 1 from management_committees c where c.id = committee_id) and exists (select 1 from office_bearer_profiles p where p.id = profile_id));
create policy public_read on committee_tenures for select to anon, authenticated using (exists (select 1 from office_bearer_profiles p where p.id = profile_id));
create policy public_read on welfare_schemes for select to anon, authenticated using (published);
-- contact details are column-restricted: only rows cleared for publication expose them
revoke select on office_bearer_profiles from anon;
grant select (id, full_name, position_id, department_designation, biography, responsibilities, contributions, photo_path, sort_order, state) on office_bearer_profiles to anon;

-- operations
create policy personnel on tasks for select to authenticated using (app.has_role('staff','accounts','manager'));
create policy personnel on correspondence for select to authenticated using (app.has_role('staff'));
create policy auditors on audit_logs for select to authenticated using (app.has_role('manager','sysadmin'));
create policy importers on import_batches for select to authenticated using (app.has_role('accounts','manager'));
create policy importers on import_records for select to authenticated using (app.has_role('accounts','manager'));
create policy importers on reconciliation_records for select to authenticated using (app.has_role('accounts','manager'));
create policy personnel on integration_status for select to authenticated using (app.has_role('staff','accounts','manager','sysadmin'));
create policy approvers on approval_workflows for select to authenticated using (app.has_role('staff','accounts','manager'));

-- history is append-only, even for the service role
create function app.forbid_change() returns trigger language plpgsql as $$ begin raise exception '% is append-only; post a reversal instead', tg_table_name; end $$;
do $$ declare t text; begin
  foreach t in array array['ledger_entries','loan_transactions','recovery_transactions','audit_logs','request_status_history'] loop
    execute format('create trigger append_only before update or delete on public.%I for each row execute function app.forbid_change()', t);
    execute format('create trigger no_truncate before truncate on public.%I execute function app.forbid_change()', t);
  end loop;
end $$;

-- status transitions
create function app.check_loan_stage() returns trigger language plpgsql as $$
begin
  if new.stage = old.stage then return new; end if;
  if (old.stage, new.stage) in (('Draft','Submitted'),('Submitted','Under document verification'),('Under document verification','Under eligibility verification'),('Under eligibility verification','Surety verification'),('Surety verification','Pending approval'),('Pending approval','Approved'),('Approved','Disbursed'),('Disbursed','Closed'))
     or (new.stage = 'Rejected' and old.stage in ('Submitted','Under document verification','Under eligibility verification','Surety verification','Pending approval')) then return new; end if;
  raise exception 'invalid loan stage transition % -> %', old.stage, new.stage;
end $$;
create trigger loan_stage_guard before update of stage on loan_applications for each row execute function app.check_loan_stage();

create function app.check_nomination_total() returns trigger language plpgsql as $$
declare total int;
begin
  if new.active then
    select coalesce(sum(share_percent),0) into total from public.nominees where version_id = new.id;
    if total <> 100 then raise exception 'nomination shares total %, expected 100', total; end if;
  end if;
  return new;
end $$;
create trigger nomination_total before insert or update on nomination_versions for each row execute function app.check_nomination_total();
create function app.lock_active_nominees() returns trigger language plpgsql as $$
begin
  if exists (select 1 from public.nomination_versions v where v.id = coalesce(new.version_id, old.version_id) and v.active) then raise exception 'approved nominations are immutable; create a new version'; end if;
  return coalesce(new, old);
end $$;
create trigger nominees_locked before insert or update or delete on nominees for each row execute function app.lock_active_nominees();
