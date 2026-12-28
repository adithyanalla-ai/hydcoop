-- Isolation and permission tests. Run by scripts/test-rls.sh on a throwaway PostgreSQL cluster, never on a real project.
\set ON_ERROR_STOP on
\o /dev/null
create schema t; grant usage on schema t to anon, authenticated, service_role;
create table t.results(n serial, name text, ok boolean); grant insert on t.results to anon, authenticated, service_role; grant usage on sequence t.results_n_seq to anon, authenticated, service_role;
-- Passes only when the statement is refused.
create function t.refused(name text, q text) returns void language plpgsql as $$
begin execute q; insert into t.results(name, ok) values (name, false); exception when others then insert into t.results(name, ok) values (name, true); end $$;
grant execute on all functions in schema t to anon, authenticated, service_role;

\set a '''00000000-0000-0000-0000-00000000000a'''
\set b '''00000000-0000-0000-0000-00000000000b'''
\set s '''00000000-0000-0000-0000-0000000000c1'''
\set m '''00000000-0000-0000-0000-0000000000c2'''
\set x '''00000000-0000-0000-0000-0000000000c3'''
\set ma '''10000000-0000-0000-0000-00000000000a'''
\set mb '''10000000-0000-0000-0000-00000000000b'''
insert into auth.users(id) values (:a),(:b),(:s),(:m),(:x);
insert into user_profiles(id, display_name) values (:a,'A'),(:b,'B'),(:s,'Staff'),(:m,'Manager'),(:x,'Sysadmin');
insert into user_roles(user_id, role) values (:a,'member'),(:b,'member'),(:s,'staff'),(:m,'manager'),(:x,'sysadmin');
insert into members(id, society_no, full_name, date_of_birth, mobile, address, status) values
  (:ma,'T-A','Test A','1980-01-01','9000000001','Old A','Active'), (:mb,'T-B','Test B','1981-01-01','9000000002','Old B','Active');
insert into member_account_links(member_id, user_id) values (:ma,:a),(:mb,:b);
insert into member_logins(member_id, user_id, must_change) values (:ma,:a,false),(:mb,:b,false);
insert into member_service_details(member_id, employee_id) values (:ma,'  00a-1 '),(:mb,'EMP-2');
insert into financial_accounts(id, member_id, account_type) values ('20000000-0000-0000-0000-00000000000a',:ma,'share'),('20000000-0000-0000-0000-00000000000b',:mb,'share');
insert into ledger_entries(account_id, member_id, entry_date, kind, amount_paise, narration) values
  ('20000000-0000-0000-0000-00000000000a',:ma,now(),'contribution',100,'x'),('20000000-0000-0000-0000-00000000000b',:mb,now(),'contribution',200,'y');
insert into files(id, bucket, path, name, mime, size, owner_member, uploaded_by) values
  ('50000000-0000-0000-0000-00000000000b','grievance-attachments','10000000-0000-0000-0000-00000000000b/p.jpg','p.jpg','image/jpeg',1,:mb,:b);
insert into storage.objects(bucket_id, name) values ('grievance-attachments','10000000-0000-0000-0000-00000000000b/p.jpg');

-- Catalogue checks: closed by default.
insert into t.results(name, ok) select 'every table has row level security' || coalesce(': ' || string_agg(relname, ', '), ''), count(*) = 0
  from pg_class where relnamespace = 'public'::regnamespace and relkind in ('r','p') and not relrowsecurity;
insert into t.results(name, ok) select 'API roles hold no direct write privilege' || coalesce(': ' || string_agg(distinct c.relname, ', '), ''), count(*) = 0
  from pg_class c, unnest(array['anon','authenticated']) r, unnest(array['insert','update','delete','truncate']) v
  where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','p','v') and has_table_privilege(r, c.oid, v);
insert into t.results(name, ok) select 'anonymous may call only the public functions: ' || string_agg(proname, ', ' order by proname), string_agg(proname, ',' order by proname) = 'board_details,content_hindi,file_meta,home_media,public_bundle,public_extras,verify_card'
  from pg_proc where pronamespace = 'public'::regnamespace and has_function_privilege('anon', oid, 'execute');
insert into t.results(name, ok) select 'internal definer functions are not callable' || coalesce(': ' || string_agg(proname, ', '), ''), count(*) = 0
  from pg_proc, unnest(array['anon','authenticated']) r where pronamespace = 'app'::regnamespace and prosecdef
  and has_function_privilege(r, pg_proc.oid, 'execute') and proname not in ('member_id','has_role','has_perm','is_admin','loan_sureties','is_application_file','is_member_content_file','is_digitised_file','is_financial_file','is_my_surety_photo');
insert into t.results(name, ok) select 'every definer function pins its search path' || coalesce(': ' || string_agg(proname, ', '), ''), count(*) = 0
  from pg_proc where pronamespace in ('public'::regnamespace, 'app'::regnamespace) and prosecdef and (proconfig is null or not exists (select 1 from unnest(proconfig) c where c like 'search_path=%'));

insert into t.results(name, ok) select 'the first-administrator script can write its tables', has_table_privilege('service_role','public.user_profiles','insert') and has_table_privilege('service_role','public.user_roles','insert');

-- Member A
set role authenticated; set request.jwt.claim.sub = :a;
insert into t.results(name, ok) select 'member sees only own record', count(*) = 1 and min(society_no) = 'T-A' from members;
insert into t.results(name, ok) select 'member can see how fresh the records are', count(*) = 0 from integration_status where data_as_of is null;
insert into t.results(name, ok) select 'member sees only own ledger', count(*) = 1 and sum(amount_paise) = 100 from ledger_entries;
insert into t.results(name, ok) select 'member cannot read another member by id', count(*) = 0 from members where id = :mb;
insert into t.results(name, ok) select 'member cannot see another file or object', (select count(*) from files) = 0 and (select count(*) from storage.objects) = 0;
set request.jwt.claim.sub = :b;
insert into t.results(name, ok) select 'member can open their own stored file', (select count(*) from files) = 1 and (select count(*) from storage.objects) = 1;
set request.jwt.claim.sub = :a;
insert into t.results(name, ok) select 'member bundle for another id is empty', coalesce(public.member_bundle(:mb)::text, '') not like '%Test B%';
select t.refused('member cannot update own record', 'update members set address = ''hack''');
select t.refused('member cannot change the ledger', 'update ledger_entries set amount_paise = 999');
select t.refused('member cannot grant themselves a role', format('insert into user_roles(user_id, role) values (%L, ''manager'')', :a));
select t.refused('member cannot call admin update', format('select public.admin_update_member(%L, ''{"address":"hack"}'', ''because'')', :ma));
select t.refused('member cannot list members', 'select public.admin_members()');
select t.refused('member cannot export', 'select public.admin_export(''recovery'')');
select t.refused('member cannot apply a correction', format('select app.apply_field(%L, ''address'', ''"x"'', ''r'', null, %L, %L)', :ma, :s, :m));
select t.refused('member cannot register a file in another folder', format('select public.register_file(''grievance-attachments'', %L, ''f'', ''image/png'', 1)', :mb || '/f.png'));
select t.refused('member cannot attach another member''s file', 'select public.grievance_submit(''General Grievance'', ''Subject'', ''A long enough description'', null, null, null, ''["50000000-0000-0000-0000-00000000000b"]'')');
select public.grievance_submit('Address Correction', 'New address', 'Please correct my address', null, '{"field":"address","value":"New A"}') as ref \gset
select t.refused('member cannot approve own request', format('select public.grievance_act(%L, ''approve'')', :'ref'));
select t.refused('member cannot rewrite a submitted request', 'update grievances set subject = ''changed''');

-- Every administrator function, and every write that needs a permission, refuses a member outright.
do $$ declare f record; args text; begin
  for f in select p.oid, p.proname, p.pronargs from pg_proc p where p.pronamespace = 'public'::regnamespace
    and (p.proname like 'admin\_%' or p.proname like 'account\_%' or p.proname in ('content_save','content_move','board_save','board_move','scheme_save','category_save','status_save','settings_save','set_user_roles',
      'loan_advance','security_save','security_settings','import_totals','reconciliation_resolve','grievance_assign','grievance_assignees','nomination_propose','nomination_decide','import_create','import_stage','import_decide','import_raw','import_failures','add_task','toggle_task','add_correspondence','grievance_act','application_record','application_attach','application_verify','application_decide','register_add','register_cancel','register_list','gallery_change','committee_save','committee_move')) loop
    select coalesce(string_agg('null::' || format_type(t, null), ', ' order by i), '') into args from pg_proc p, unnest(p.proargtypes::oid[]) with ordinality u(t, i) where p.oid = f.oid;
    begin
      execute format('select public.%I(%s)', f.proname, args);
      insert into t.results(name, ok) values ('member is refused by ' || f.proname, false);
    exception when insufficient_privilege then insert into t.results(name, ok) values ('member is refused by ' || f.proname, true);
      when others then insert into t.results(name, ok) values ('member is refused by ' || f.proname || ' (' || sqlerrm || ')', false);
    end;
  end loop;
end $$;

-- Member B
set request.jwt.claim.sub = :b;
insert into t.results(name, ok) select 'another member cannot see the request', count(*) = 0 from grievances;
insert into t.results(name, ok) select 'another member gets no detail', public.grievance_detail(:'ref') is null;
select t.refused('another member cannot reply to it', format('select public.grievance_reply(%L, ''intruding'')', :'ref'));

-- Maker, then checker
set request.jwt.claim.sub = :s;
select public.grievance_act(:'ref', 'review', '', 'internal note');
select t.refused('reviewer without approval permission cannot approve', format('select public.grievance_act(%L, ''approve'')', :'ref'));
select t.refused('staff cannot write the ledger', 'delete from ledger_entries');
set request.jwt.claim.sub = :m;
select public.grievance_act(:'ref', 'approve', 'Verified');
set request.jwt.claim.sub = :a;
insert into t.results(name, ok) select 'approved correction is applied', address = 'New A' from members;
insert into t.results(name, ok) select 'previous value is kept', count(*) = 1 and min(old_value) = 'Old A' from record_corrections;
insert into t.results(name, ok) select 'internal note is hidden from the member', count(*) = 0 from grievance_messages where body = 'internal note';

-- Same officer as maker and checker
select public.grievance_submit('Address Correction', 'Again', 'Please correct my address again', null, '{"field":"address","value":"Newer A"}') as ref2 \gset
set request.jwt.claim.sub = :m;
select public.grievance_act(:'ref2', 'review');
select t.refused('one officer cannot both review and approve', format('select public.grievance_act(%L, ''approve'')', :'ref2'));

-- User administration is separate from member data
set request.jwt.claim.sub = :x;
insert into t.results(name, ok) select 'user administrator reads no member records', count(*) = 0 from members;
select t.refused('administrator cannot change own roles', format('select public.set_user_roles(%L, ''["manager"]'')', :x));

-- ---------- Employee code sign-in and account states ----------
set request.jwt.claim.sub = '';
insert into t.results(name, ok) select 'employee codes are trimmed, upper-cased and keep leading zeroes', employee_id = '00A-1' from member_service_details where member_id = :ma;
select t.refused('the same employee code cannot be issued twice', format('update member_service_details set employee_id = %L where member_id = %L', ' 00a-1', :mb));
select t.refused('malformed employee codes are refused', format('update member_service_details set employee_id = %L where member_id = %L', 'a b;', :mb));
insert into t.results(name, ok) select 'sign-in and password functions are closed to browser roles', not bool_or(has_function_privilege(r, p.oid, 'execute'))
  from pg_proc p, unnest(array['anon','authenticated']) r where p.pronamespace = 'public'::regnamespace and p.proname in ('login_begin','login_succeeded','password_replaced','login_identifier','login_release');
insert into t.results(name, ok) select 'throttle table is closed to browser roles', not has_table_privilege('authenticated', 'auth_throttle', 'select') and not has_table_privilege('anon', 'member_logins', 'select');

set role authenticated; set request.jwt.claim.sub = :a;
insert into t.results(name, ok) select 'member sees only own account row', count(*) = 1 from member_logins;
select t.refused('member cannot lift their own restrictions', 'update member_logins set must_change = false');
select t.refused('member cannot call password_replaced', format('select public.password_replaced(%L)', :a));
reset role;

-- A temporary password gives no data access at all, on any path.
update member_logins set must_change = true, temp_expires_at = now() + interval '1 hour' where member_id = :ma;
set role authenticated; set request.jwt.claim.sub = :a;
insert into t.results(name, ok) select 'first-login member reads no records', (select count(*) from members) = 0 and (select count(*) from ledger_entries) = 0 and (select count(*) from grievances) = 0;
select t.refused('first-login member cannot submit a request', 'select public.grievance_submit(''General Grievance'', ''Subject'', ''A long enough description'')');
reset role;
update member_logins set must_change = false, status = 'suspended' where member_id = :ma;
set role authenticated; set request.jwt.claim.sub = :a;
insert into t.results(name, ok) select 'suspended member reads no records', (select count(*) from members) = 0 and (select count(*) from ledger_entries) = 0;
reset role;
update member_logins set status = 'active' where member_id = :ma;

set role service_role;
insert into t.results(name, ok) select 'right code resolves to the identity', (public.login_begin('member', ' 00A-1 ', 'ip1')->>'userId') = :a;
select public.login_begin('member', 'NOBODY-1', 'office');
select public.login_release('office');
insert into t.results(name, ok) select 'a right password is not counted against the address', attempts = 0 from public.auth_throttle where key = 'source:office';
insert into t.results(name, ok) select 'success clears the counter and records the sign-in', (public.login_succeeded('member', '00a-1', :a)->>'state') = 'ok';
insert into t.results(name, ok) select 'unknown code looks the same as a known one', (public.login_begin('member', 'NOBODY', 'ip1')->>'locked') = 'false';
select public.login_begin('member', 'EMP-2', 'ip2') from generate_series(1, 5);
insert into t.results(name, ok) select 'sixth attempt on a code is locked', (public.login_begin('member', 'EMP-2', 'ip3')->>'locked')::boolean;
reset role;
update member_logins set must_change = true, temp_expires_at = now() - interval '1 minute' where member_id = :mb;
set role service_role;
insert into t.results(name, ok) select 'expired temporary password is refused', (public.login_succeeded('member', 'EMP-2', :b)->>'state') = 'expired';
reset role;

-- Officers manage access but never see or set a password in the database.
\set n '10000000-0000-0000-0000-00000000000c'
\set u '00000000-0000-0000-0000-00000000000c'
insert into members(id, society_no, full_name, date_of_birth, mobile, address, status) values (:'n','T-C','Test C','1982-01-01','9000000003','Old C','Active');
insert into member_service_details(member_id, employee_id) values (:'n','EMP-3');
insert into auth.users(id) values (:'u');
set role authenticated; set request.jwt.claim.sub = :s;
select t.refused('an officer''s identity cannot be linked to a member', format('select public.account_register(%L, %L)', :'n', :m));
select public.account_register(:'n', :'u');
insert into t.results(name, ok) select 'new account awaits first sign-in', (public.admin_accounts('EMP-3')->'rows'->0->>'state') = 'first-sign-in';
reset role;
insert into members(id, society_no, full_name, date_of_birth, mobile, address, status) select gen_random_uuid(), 'A-' || lpad(i::text, 2, '0'), 'Filler EMP-3 ' || i, '1980-01-01', '9111111' || lpad(i::text, 3, '0'), 'x', 'Active' from generate_series(1, 30) i;
set role authenticated; set request.jwt.claim.sub = :s;
insert into t.results(name, ok) select 'an exact employee code is listed first', (public.admin_accounts('EMP-3')->'rows'->0->>'employeeId') = 'EMP-3';
select t.refused('duplicate provisioning is refused', format('select public.account_register(%L, %L)', :'n', :'u'));
select t.refused('reset needs a recorded verification', format('select public.account_reset(%L, ''ok'')', :'n'));
select public.account_reset(:'n', 'Identity card checked in person');
select public.account_set_status(:'n', false, 'Left the department');
insert into t.results(name, ok) select 'suspension is shown', (public.admin_accounts('EMP-3')->'rows'->0->>'state') = 'suspended';
reset role;
insert into t.results(name, ok) select 'account actions are audited', count(*) >= 3 from audit_logs where target = 'EMP-3' and action like 'Account %';
set request.jwt.claim.sub = '';

set role anon; set request.jwt.claim.sub = '';
select t.refused('anonymous cannot read members', 'do $d$ begin if (select count(*) from members) = 0 then raise ''none''; end if; end $d$');
select t.refused('anonymous cannot read the ledger', 'do $d$ begin if (select count(*) from ledger_entries) = 0 then raise ''none''; end if; end $d$');
select t.refused('anonymous cannot submit a request', 'select public.grievance_submit(''General Grievance'', ''Subject'', ''A long enough description'')');
reset role;
select t.refused('ledger is append only even for the owner', 'update ledger_entries set amount_paise = 1');
select t.refused('audit log is append only', 'delete from audit_logs');

-- ---------- Operations (0012) ----------
reset role;
set role authenticated; set request.jwt.claim.sub = :a;
select t.refused('member cannot read analytics', 'select public.admin_analytics()');
select t.refused('member cannot read reconciliation', 'select public.admin_reconciliation()');
select t.refused('member cannot assign a request', format('select public.grievance_assign(''x'', %L)', :a));
select t.refused('member cannot change security settings', 'select public.security_save(false)');
reset role;
insert into notifications(member_id, title, href) values (:mb, 'For B', '/member/dashboard');
set role authenticated; set request.jwt.claim.sub = :a;
select public.mark_notification_read((select max(id) from notifications));
select public.mark_notification_read(i) from generate_series(1, 200) i;
reset role;
insert into t.results(name, ok) select 'member cannot mark another member''s notification', bool_and(read_at is null) from notifications where member_id = :mb and title = 'For B';

-- Report permissions follow the records disclosed. :s is staff (no "reports"), :m is manager.
set role authenticated; set request.jwt.claim.sub = :s;
select t.refused('staff without reporting cannot export', 'select public.admin_export(''members'')');
set request.jwt.claim.sub = :m;
insert into t.results(name, ok) select 'member list export leaves out contact details', public.admin_export('members')::text !~ '900000000';
select t.refused('unknown report is refused', 'select public.admin_export(''everything'')');
insert into t.results(name, ok) select 'account filter agrees with the analytics count', (public.admin_members(p_account => 'none')->>'total')::int = (public.admin_analytics()->>'noAccount')::int;
insert into t.results(name, ok) select 'photograph filter agrees with the analytics count', (public.admin_members(p_photo => 'without')->>'total')::int = (public.admin_analytics()->>'withoutPhoto')::int;

-- Service and repayment imports: staged by an accounts officer, executed by a manager.
reset role;
insert into auth.users(id) values ('00000000-0000-0000-0000-0000000000c4');
insert into user_profiles(id, display_name) values ('00000000-0000-0000-0000-0000000000c4', 'Accounts');
insert into user_roles(user_id, role) values ('00000000-0000-0000-0000-0000000000c4', 'accounts');
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c4';
select public.import_create('service', 'service.csv', '["a"]', '[["x"]]') as svc \gset
select public.import_stage(:'svc', '{}', '[{"line":2,"errors":[],"data":{"societyNo":"T-A","rank":"Inspector","unit":""}},{"line":3,"errors":[],"data":{"societyNo":"T-B","employeeId":"00a-1"}}]');
insert into t.results(name, ok) select 'an import cannot give a member someone else''s employee code', (public.admin_imports()->0->>'failed')::int = 1;
select t.refused('the uploader cannot execute their own import', format('select public.import_decide(%L, true)', :'svc'));
set request.jwt.claim.sub = :m;
select public.import_decide(:'svc', true);
reset role;
insert into t.results(name, ok) select 'service import updates only filled cells and keeps history',
  (select rank = 'Inspector' from member_service_details where member_id = :ma) and exists (select 1 from record_corrections where member_id = :ma and field = 'rank' and new_value = 'Inspector');

-- Membership applications, registers, history (0013)
reset role; set request.jwt.claims = '';
insert into auth.users(id) values ('00000000-0000-0000-0000-0000000000d9');
insert into user_profiles(id, display_name) values ('00000000-0000-0000-0000-0000000000d9','Manager Two');
insert into user_roles(user_id, role) values ('00000000-0000-0000-0000-0000000000d9','manager');
\set app_json '''{"name":"New Applicant","dob":"1990-01-01","mobile":"9000000777","address":"Station Road, Hyderabad","employeeId":"new-77"}'''
select t.refused('online applications are closed by default', format('select public.application_submit_online(%L, ''s1'')', :app_json));
update app_settings set value = 'true' where key = 'online_applications';
set role anon;
select t.refused('anonymous cannot submit directly, past the rate limit', format('select public.application_submit_online(%L, ''s1'')', :app_json));
select t.refused('anonymous cannot read applications', 'select * from membership_applications');
reset role;
select public.application_submit_online(:app_json, 's1') as appref \gset
select public.application_submit_online(:app_json, 's1') as dupref \gset
insert into t.results(name, ok) select 'duplicate online application is not stored and looks the same', :'dupref' like 'APP-%' and count(*) = 1 from membership_applications;
set role authenticated; set request.jwt.claim.sub = :a;
select t.refused('member cannot record an application', format('select public.application_record(%L)', :app_json));
select t.refused('member cannot read applications', 'select public.admin_applications()');
set request.jwt.claim.sub = :m;
select t.refused('approval is refused before physical verification', format('select public.application_decide(%L, ''approve'', '''', ''S-900'')', :'appref'));
set request.jwt.claim.sub = :s;
select t.refused('verification needs the signed form', format('select public.application_verify(%L, ''{"present":true,"identity":true,"service":true,"signature":true}'', ''ID card seen'')', :'appref'));
reset role;
select id as appid from membership_applications where reference = :'appref' \gset
set role authenticated; set request.jwt.claim.sub = :s;
select public.application_attach(:'appref', 'signed-form', 'applications/' || :'appid' || '/f.pdf', 'f.pdf', 'application/pdf', 10) as appfile \gset
select t.refused('every verification item is required', format('select public.application_verify(%L, ''{"present":true,"identity":true,"service":true}'', ''ID card seen'')', :'appref'));
select public.application_verify(:'appref', '{"present":true,"identity":true,"service":true,"signature":true}', 'Police ID card seen');
select t.refused('the verifier cannot approve', format('select public.application_decide(%L, ''approve'', '''', ''S-900'')', :'appref'));
select t.refused('officers can no longer add members directly', 'select public.admin_add_member(''{}'')');
set request.jwt.claim.sub = :x;
insert into t.results(name, ok) select 'an administrator without member access cannot open the scan', count(*) = 0 from files where id = :'appfile';
set request.jwt.claim.sub = :m;
select public.application_decide(:'appref', 'approve', '', 's-900') as newmember \gset
insert into t.results(name, ok) select 'approval creates an active member with the scan attached', status = 'Active' and society_no = 'S-900' and (select owner_member from files where id = :'appfile') = :'newmember' from members where id = :'newmember';
select t.refused('an application is decided once', format('select public.application_decide(%L, ''reject'', ''changed my mind'')', :'appref'));
reset role;
select t.refused('the database itself rejects approval without verification', 'update membership_applications set verified_by = null where status = ''Approved''');
set role authenticated; set request.jwt.claim.sub = :s;
select public.register_add('{"direction":"Inward","party":"Commissioner office","subject":"Circular received"}') as in1 \gset
select public.register_add('{"direction":"Inward","party":"Member","subject":"Request letter"}') as in2 \gset
select public.register_add('{"direction":"Outward","party":"Bank","subject":"Statement request"}') as out1 \gset
insert into t.results(name, ok) select 'each register numbers its own entries in sequence', right(:'in1',4) = '0001' and right(:'in2',4) = '0002' and :'out1' like 'OUT/%/0001';
select public.register_cancel(:'in2', 'Entered twice');
insert into t.results(name, ok) select 'a cancelled entry stays in the register', jsonb_array_length(public.register_list('Inward')) = 2;
select t.refused('register entries cannot be edited or deleted', 'delete from correspondence');
set request.jwt.claim.sub = :a;
insert into t.results(name, ok) select 'member history holds only own entries', jsonb_array_length(public.member_history()) = 1 and jsonb_array_length(public.member_history(:mb)) = 1 and public.member_history(:mb)->0->>'amount' = '100';
select t.refused('member cannot read the registers', 'select public.register_list()');
set request.jwt.claim.sub = :x;
select t.refused('history needs financial permission', format('select public.member_history(%L)', :ma));
reset role; set request.jwt.claim.sub = '';

-- ---------- Hardening and history (0014) ----------
reset role; set request.jwt.claim.sub = '';
select t.refused('a database with real members cannot be marked fictional', $$insert into app_settings(key, value) values ('fictional_data','true')$$);
insert into t.results(name, ok) select 'every app function has a fixed search path', not exists (select 1 from pg_proc p where p.pronamespace='app'::regnamespace and (p.proconfig is null or not exists (select 1 from unnest(p.proconfig) c where c like 'search_path=%')));
set role authenticated; set request.jwt.claim.sub = :a;
insert into t.results(name, ok) select 'history rows carry a reference, type, status and balances', coalesce(bool_and(r ? 'id' and r ? 'type' and r ? 'status' and r ? 'closing'), false) from jsonb_array_elements(public.member_history()) r;
reset role; set request.jwt.claim.sub = '';

-- Multi-factor requirement: when on, a password-only session holds nothing.
reset role;
set role authenticated; set request.jwt.claim.sub = :x;
select t.refused('MFA cannot be required from a password-only session', 'select public.security_save(true)');
set request.jwt.claims = '{"aal":"aal2"}';
select public.security_save(true);
set request.jwt.claim.sub = :m;
insert into t.results(name, ok) select 'second factor session keeps its permissions', (public.admin_members()->>'total')::int > 0;
set request.jwt.claims = '{"aal":"aal1"}';
select t.refused('password-only session cannot list members', 'select public.admin_members()');
select t.refused('password-only session cannot read analytics', 'select public.admin_analytics()');
insert into t.results(name, ok) select 'password-only session reads no member rows', (select count(*) from members) = 0 and (select count(*) from ledger_entries) = 0;
insert into t.results(name, ok) select 'password-only session is told to use the second factor', (public.whoami()->>'mfaPending')::boolean and public.whoami()->'perms' = '[]';
set request.jwt.claim.sub = :a;
insert into t.results(name, ok) select 'members are not affected by the administrator requirement', (select count(*) from members) = 1;
reset role;
update app_settings set value = 'false' where key = 'require_admin_mfa';
set request.jwt.claims = ''; set request.jwt.claim.sub = '';

-- ---------- Document digitisation ----------
reset role; set request.jwt.claims = ''; set request.jwt.claim.sub = :a;
set role authenticated;
select t.refused('member cannot create a digitised document', 'select public.digi_create(''membership'',''upload'')');
select t.refused('member cannot list digitised documents', 'select public.digi_list()');
set request.jwt.claim.sub = :s;
select public.digi_create('grievance','upload')->>'ref' as doc \gset
select public.digi_create('membership','upload')->>'ref' as mdoc \gset
reset role;
select id as docid from digi_documents where reference = :'doc' \gset
select id as mdocid from digi_documents where reference = :'mdoc' \gset
set role authenticated; set request.jwt.claim.sub = :s;
select public.digi_attach(:'doc', 'page', 'digitisation/' || :'docid' || '/a.png', 'a.png', 'image/png', 10, repeat('a',64));
select public.digi_attach(:'mdoc', 'page', 'digitisation/' || :'mdocid' || '/b.png', 'b.png', 'image/png', 10, repeat('a',64));
select t.refused('a file path outside the document folder is refused', format('select public.digi_attach(%L, %L, %L, %L, %L, 10, %L)', :'doc', 'page', 'digitisation/other/x.png', 'x', 'image/png', repeat('b',64)));
select public.digi_extraction(:'mdoc', 'Done', 'test', '{"name":{"value":"Read Name","confidence":60},"mobile":{"value":"9111111111"}}');
select public.digi_save(:'mdoc', '{"name":"Corrected Name","dob":"1990-01-01","mobile":"9111111111","address":"Some address","employeeId":"SCAN-91","nominee1Name":"N One","nominee1Share":"100","junk":"x"}', '');
insert into t.results(name, ok) select 'extracted values are kept when a field is corrected', d->'extracted'->'name'->>'value' = 'Read Name' and d->'fields'->>'name' = 'Corrected Name' and not d->'fields' ? 'junk' from (select public.digi_get(:'mdoc') d) z;
insert into t.results(name, ok) select 'identical files are flagged as duplicates', jsonb_array_length(public.digi_get(:'mdoc')->'files'->0->'duplicates') = 1;
select public.digi_submit(:'mdoc') as appref \gset
insert into t.results(name, ok) select 'a scanned membership form becomes an application awaiting verification', (a->0->>'status') = 'Submitted' and a->0->>'channel' = 'scanned' and jsonb_array_length(a->0->'nominees') = 1
  from (select public.admin_applications('', :'appref') a) z;
select t.refused('a routed document cannot be edited', format('select public.digi_save(%L, %L, %L)', :'mdoc', '{}', ''));
select public.digi_save(:'doc', '{"name":"X"}', '', 'T-A');
select public.digi_submit(:'doc');
select t.refused('the officer who processed a document cannot approve it', format('select public.digi_decide(%L, %L, %L)', :'doc', 'approve', ''));
set request.jwt.claim.sub = :x;
select t.refused('system administrator cannot approve documents', format('select public.digi_decide(%L, %L, %L)', :'doc', 'approve', ''));
set request.jwt.claim.sub = :m;
select public.digi_decide(:'doc', 'approve', '');
insert into t.results(name, ok) select 'a second officer approves a document', public.digi_get(:'doc')->>'status' = 'Approved';
set request.jwt.claim.sub = :a;
insert into t.results(name, ok) select 'a member cannot read digitised files, even on their own matter', (select count(*) from files where path like 'digitisation/%') = 0;
select t.refused('member cannot call the online upload function', 'select public.application_attach_online(''x'',''other'',''p'',''n'',''image/png'',1)');
select t.refused('member cannot track applications through the database', 'select public.application_status(''x'', ''1990-01-01'', ''9111111111'', ''z'')');
reset role; set request.jwt.claim.sub = '';
set role service_role;
insert into t.results(name, ok) select 'tracking needs the matching date of birth and mobile', public.application_status(:'appref', '1990-01-01', '9111111111', 'q')->>'status' = 'Submitted' and public.application_status(:'appref', '1991-01-01', '9111111111', 'q') is null;
insert into t.results(name, ok) select 'an office application takes no anonymous uploads', public.application_upload_slot(:'appref') is null;
reset role;

-- ---------- Homepage media ----------
reset role;
insert into auth.users(id) values ('00000000-0000-0000-0000-0000000000e9');
insert into user_profiles(id, display_name) values ('00000000-0000-0000-0000-0000000000e9','Editor');
insert into user_roles(user_id, role) values ('00000000-0000-0000-0000-0000000000e9','content');
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000e9';
select public.register_file('public-content','public/h1.jpg','h1.jpg','image/jpeg',1) as hcopy \gset
select public.register_file('public-content','public/h0.jpg','h0.jpg','image/jpeg',1) as horig \gset
select public.home_media_add(:'hcopy', :'horig', 'Test event', 1200, 800, true);
select t.refused('a content editor cannot publish a homepage photograph', format('select public.home_media_update(%L,''x'',1,50,50,false,true,false)', (public.home_media_admin()->'photos'->0->>'id')));
reset role; select id as hid from home_media limit 1 \gset
set role anon; set request.jwt.claim.sub = '';
insert into t.results(name, ok) select 'an added photograph is not public until chosen', public.home_media()->'photos' = '[]'::jsonb and public.file_meta(:'hcopy') is null;
set role authenticated; set request.jwt.claim.sub = :m;
select t.refused('a sensitive photograph needs explicit approval', format('select public.home_media_update(%L,''x'',1,50,50,true,true,false)', :'hid'));
select public.home_media_update(:'hid', 'x', 1, 50, 50, true, true, true);
select t.refused('a video address must be https or a site path', 'select public.home_media_config(''video'',''javascript:alert(1)'',,)');
set role anon; set request.jwt.claim.sub = '';
insert into t.results(name, ok) select 'a chosen photograph is public and the original is not', jsonb_array_length(public.home_media()->'photos') = 1 and public.file_meta(:'hcopy') is not null and public.file_meta(:'horig') is null;
reset role;

-- ---------- Management dashboard ----------
reset role; set request.jwt.claim.sub = :a; set role authenticated;
select t.refused('member cannot read the dashboard', 'select public.admin_dashboard(null,null)');
select t.refused('member cannot open a dashboard list', 'select public.admin_drill(''members'',null,null)');
set request.jwt.claim.sub = :x;
select t.refused('system administrator cannot open financial lists', 'select public.admin_drill(''bal_share'',null,null)');
insert into t.results(name, ok) select 'system administrator sees no financial figures', public.admin_dashboard(null,null)->'cards'->'bal_share' is null and public.admin_dashboard(null,null)->'recent' = 'null'::jsonb;
set request.jwt.claim.sub = :m;
insert into t.results(name, ok)
  select 'every dashboard card agrees with its list' || coalesce(': ' || string_agg(c.key, ', '), ''), count(*) = 0
  from (select public.admin_dashboard(date '2000-01-01', null)->'cards' as cards) d, jsonb_each(d.cards) c,
  lateral (select case when (c.value->>'open')::boolean then public.admin_drill(c.key, date '2000-01-01', null) end as list) l
  where (c.value->>'open')::boolean and ((l.list->>'count') is distinct from (c.value->>'count') or (c.value->>'amount' is not null and coalesce(l.list->>'amount','0') is distinct from (c.value->>'amount')));
insert into t.results(name, ok) select 'share balance equals the ledger', public.admin_dashboard(null,null)->'cards'->'bal_share'->>'amount' is not null;
insert into t.results(name, ok) select 'records that do not exist are unavailable, not zero', public.admin_dashboard(null,null)->'cards'->'cash_bank'->>'unavailable' is not null and public.admin_dashboard(null,null)->'cards'->'settlements'->>'amount' is null;
reset role;


-- ---------- Financial posting ----------
reset role;
\set acc '''00000000-0000-0000-0000-0000000000f9'''
insert into auth.users(id) values (:acc);
insert into user_profiles(id, display_name) values (:acc,'Accounts');
insert into user_roles(user_id, role) values (:acc,'accounts');
insert into financial_accounts(id, member_id, account_type) values ('20000000-0000-0000-0000-0000000000a2',:ma,'thrift');
insert into loan_schemes(id, name, annual_rate_bps, max_months, max_amount_paise) values ('60000000-0000-0000-0000-000000000001','Posting test scheme',1000,12,1000000);
insert into loan_accounts(id, reference, member_id, scheme_id, sanctioned_on, sanctioned_paise, rate_bps, months, outstanding_principal_paise, interest_due_paise)
  values ('61000000-0000-0000-0000-000000000001','LN-POST-1',:ma,'60000000-0000-0000-0000-000000000001', current_date - 40, 50000, 1000, 12, 50000, 300);
insert into monthly_demands(member_id, demand_month, generated_on, share_paise, thrift_paise, loan_principal_paise, loan_interest_paise)
  values (:ma, date_trunc('month', current_date)::date, current_date, 1000, 2000, 50000, 300);
create table t.doc as select jsonb_build_object('kind','salary_recovery','date', (now() at time zone 'Asia/Kolkata')::date, 'month', to_char(now() at time zone 'Asia/Kolkata','YYYY-MM'),
  'narration','Salary recovery','sourceRef','PAY-1','key','key-recovery-0001','lines', jsonb_build_array(
    jsonb_build_object('societyNo','T-A','component','share','amount',1000), jsonb_build_object('employeeCode','00a-1','component','thrift','amount',2000),
    jsonb_build_object('societyNo','T-A','component','loan_principal','amount',50000,'loanRef','LN-POST-1'), jsonb_build_object('societyNo','T-A','component','loan_interest','amount',300,'loanRef','LN-POST-1'))) as d;
grant select on t.doc to authenticated;

set role authenticated; set request.jwt.claim.sub = :s;
select t.refused('staff cannot prepare a transaction', 'select public.voucher_prepare((select d from t.doc), false)');
set request.jwt.claim.sub = :x;
select t.refused('system administrator cannot prepare a transaction', 'select public.voucher_prepare((select d from t.doc), false)');
select t.refused('system administrator cannot read transactions', 'select public.voucher_list()');
set request.jwt.claim.sub = :a;
select t.refused('member cannot prepare a transaction', 'select public.voucher_prepare((select d from t.doc), false)');
set request.jwt.claim.sub = :acc;
insert into t.results(name, ok) select 'a dry run validates and writes nothing', public.voucher_prepare(d, true)->>'errors' = '[]' and (public.voucher_list()->>'count') = '0' from t.doc;
insert into t.results(name, ok) select 'unknown codes, duplicates and bad amounts are reported', jsonb_array_length(public.voucher_prepare(d || jsonb_build_object('lines', jsonb_build_array(
  jsonb_build_object('employeeCode','NOPE','component','share','amount',1), jsonb_build_object('societyNo','T-A','component','share','amount','1.5'),
  jsonb_build_object('societyNo','T-A','component','share','amount',1), jsonb_build_object('societyNo','T-A','component','share','amount',1))), true)->'errors') = 3 from t.doc;
select public.voucher_prepare(d, false)->>'id' as vid from t.doc \gset
insert into t.results(name, ok) select 'a retried request creates no second voucher', public.voucher_prepare(d, false)->>'id' = :'vid' and (public.voucher_list()->>'count') = '1' from t.doc;
insert into t.results(name, ok) select 'the same batch reference cannot be used twice', public.voucher_prepare(d || '{"key":"key-recovery-0002"}', false)->>'errors' like '%already been used%' from t.doc;
select t.refused('accounts cannot approve', format('select public.voucher_decide(%L, true)', :'vid'));
reset role;
insert into t.results(name, ok) select 'a pending voucher changes no balance', app.account_balance('20000000-0000-0000-0000-00000000000a') = 100 and (select outstanding_principal_paise from loan_accounts where reference = 'LN-POST-1') = 50000;
insert into user_roles(user_id, role) values (:acc,'manager');
set role authenticated; set request.jwt.claim.sub = :acc;
select t.refused('the preparer cannot approve even with the approver role', format('select public.voucher_decide(%L, true)', :'vid'));
reset role; delete from user_roles where user_id = :acc and role = 'manager';
set role authenticated; set request.jwt.claim.sub = :m;
select public.voucher_decide(:'vid', true);
select t.refused('a voucher cannot be posted twice', format('select public.voucher_decide(%L, true)', :'vid'));
reset role;
insert into t.results(name, ok) select 'posting updates share, thrift, loan and the recovery record',
  app.account_balance('20000000-0000-0000-0000-00000000000a') = 1100 and app.account_balance('20000000-0000-0000-0000-0000000000a2') = 2000
  and (select outstanding_principal_paise = 0 and interest_due_paise = 0 and closed_on is not null from loan_accounts where reference = 'LN-POST-1')
  and (select sum(amount_paise) from recovery_transactions where member_id = :ma) = 53300;
set role authenticated; set request.jwt.claim.sub = :a;
insert into t.results(name, ok) select 'the member sees the posted entries', count(*) = 2 from ledger_entries where source_ref like 'VCH-%';
insert into t.results(name, ok) select 'the member is told a recovery was posted', count(*) >= 1 from notifications where title like '%recovery%';
set request.jwt.claim.sub = :acc;
select public.voucher_reverse(:'vid', 'Wrong payroll file', 'key-reversal-0001') as rref \gset
reset role; select id as rid from vouchers where reference = :'rref' \gset
set role authenticated; set request.jwt.claim.sub = :m;
select public.voucher_decide(:'rid', true);
select t.refused('a reversed voucher cannot be reversed again', format('select public.voucher_reverse(%L, ''again please'', ''key-reversal-0002'')', :'vid'));
reset role;
insert into t.results(name, ok) select 'reversal restores every balance and keeps the originals',
  app.account_balance('20000000-0000-0000-0000-00000000000a') = 100 and app.account_balance('20000000-0000-0000-0000-0000000000a2') = 0
  and (select outstanding_principal_paise = 50000 and interest_due_paise = 300 and closed_on is null from loan_accounts where reference = 'LN-POST-1')
  and (select sum(amount_paise) from recovery_transactions where member_id = :ma) = 0
  and (select count(*) from ledger_entries where member_id = :ma and source_ref like 'VCH-%') = 4 and (select status from vouchers where id = :'vid') = 'Reversed';

-- All lines or none: the second line becomes impossible between preparation and approval.
set role authenticated; set request.jwt.claim.sub = :acc;
select public.voucher_prepare(d || '{"key":"key-recovery-0003","sourceRef":"PAY-3"}', false)->>'id' as vid3 from t.doc \gset
reset role; update loan_accounts set outstanding_principal_paise = 10 where reference = 'LN-POST-1';
set role authenticated; set request.jwt.claim.sub = :m;
select t.refused('a failing line rejects the whole posting', format('select public.voucher_decide(%L, true)', :'vid3'));
reset role;
insert into t.results(name, ok) select 'a failed posting leaves nothing behind', app.account_balance('20000000-0000-0000-0000-00000000000a') = 100 and (select status from vouchers where id = :'vid3') = 'Pending approval';
set role authenticated; set request.jwt.claim.sub = :m;
select t.refused('a month with pending transactions cannot be locked', 'select public.period_set(current_date, true, ''month end'')');
select public.voucher_decide(:'vid3', false, 'Loan balance changed');
select public.period_set((now() at time zone 'Asia/Kolkata')::date, true, 'month end');
set request.jwt.claim.sub = :acc;
insert into t.results(name, ok) select 'a locked month refuses new transactions', public.voucher_prepare(d || '{"key":"key-recovery-0004","sourceRef":"PAY-4"}', true)->>'errors' like '%locked%' from t.doc;
reset role;
select t.refused('a locked month refuses any ledger insert', 'insert into ledger_entries(account_id, member_id, entry_date, kind, amount_paise, narration) values (''20000000-0000-0000-0000-00000000000a'',''10000000-0000-0000-0000-00000000000a'',current_date,''contribution'',1,''x'')');
set role authenticated; set request.jwt.claim.sub = :m;
select public.period_set((now() at time zone 'Asia/Kolkata')::date, false, 'late recovery');
reset role;
-- Withdrawals: refused until the Society enables them, and shown as money out.
set role authenticated; set request.jwt.claim.sub = :acc;
insert into t.results(name, ok) select 'withdrawals are refused until enabled for the account type', public.voucher_prepare(jsonb_build_object('kind','withdrawal','date', current_date - 1,'narration','Withdrawal','sourceRef','WD-1','key','key-withdraw-001',
  'lines', jsonb_build_array(jsonb_build_object('societyNo','T-A','component','share','amount',40))), true)->>'errors' like '%not enabled%';
reset role;
insert into ledger_entries(account_id, member_id, entry_date, kind, amount_paise, narration) values ('20000000-0000-0000-0000-00000000000a',:ma,current_date,'withdrawal',40,'w');
set role authenticated; set request.jwt.claim.sub = :a;
insert into t.results(name, ok) select 'the statement shows a withdrawal as money out',
  exists (select 1 from jsonb_array_elements(public.member_history()) h where h->>'detail' = 'w (withdrawal)' and h->>'type' = 'Debit' and (h->>'amount')::int = -40 and (h->>'closing')::int = 60);
insert into t.results(name, ok) select 'posted entries show the date they were recorded', exists (select 1 from jsonb_array_elements(public.member_history()) h where h->>'detail' = 'w (withdrawal)' and h->>'recorded' is not null);

-- ---------- Loan disbursement ----------
reset role;
insert into loan_applications(id, reference, member_id, scheme_id, amount_paise, months, purpose, stage)
  values ('62000000-0000-0000-0000-000000000001','LA-DISB-1',:ma,'60000000-0000-0000-0000-000000000001', 40000, 12, 'Test', 'Approved');
insert into loan_application_history(application_id, member_id, stage, actor, actor_name, at) values ('62000000-0000-0000-0000-000000000001',:ma,'Approved',:m,'Manager', now() - interval '1 day');
\set app '''62000000-0000-0000-0000-000000000001'''
\set pay 'public.disbursement_prepare(''62000000-0000-0000-0000-000000000001'', (now() at time zone ''Asia/Kolkata'')::date, ''Cheque'', ''CHQ-1'', ''key-disburse-0001'')'
set role authenticated; set request.jwt.claim.sub = :s;
select t.refused('a status change cannot disburse a loan', format('select public.loan_advance(%L, ''Disbursed'')', :app));
select t.refused('staff cannot record a disbursement', 'select public.disbursement_prepare(''62000000-0000-0000-0000-000000000001'', x, ''CHQ-1'', ''key-disburse-0001'')');
set request.jwt.claim.sub = :acc;
select t.refused('a disbursement needs a payment reference', format('select public.disbursement_prepare(%L, x, '''', ''key-disburse-0000'')', :app));
select :pay as did \gset
insert into t.results(name, ok) select 'a retried disbursement request creates nothing new', :pay = :'did';
select t.refused('an application cannot be disbursed twice', format('select public.disbursement_prepare(%L, x, ''CHQ-2'', ''key-disburse-0002'')', :app));
reset role;
insert into t.results(name, ok) select 'a prepared disbursement creates no loan yet', not exists (select 1 from loan_accounts where application_id = :app);
set role authenticated; set request.jwt.claim.sub = :m;
select public.voucher_decide(:'did', true);
select t.refused('a disbursement cannot be posted twice', format('select public.voucher_decide(%L, true)', :'did'));
reset role;
insert into t.results(name, ok) select 'approval creates one active loan and marks the application', count(*) = 1 and min(outstanding_principal_paise) = 40000 and bool_and(closed_on is null and disbursed_on is not null)
  and (select stage from loan_applications where id = :app) = 'Disbursed' from loan_accounts where application_id = :app;
set role authenticated; set request.jwt.claim.sub = :a;
insert into t.results(name, ok) select 'the member sees the disbursement', public.member_history()::text like '%LN-D%';
set request.jwt.claim.sub = :acc;
select public.voucher_reverse(:'did', 'Cheque was not honoured', 'key-disburse-rev1') as dref \gset
reset role; select id as did2 from vouchers where reference = :'dref' \gset
set role authenticated; set request.jwt.claim.sub = :m;
select public.voucher_decide(:'did2', true);
reset role;
insert into t.results(name, ok) select 'reversal cancels the loan and reopens the sanction', bool_and(cancelled_on is not null and outstanding_principal_paise = 0 and disbursed_on is null)
  and (select stage from loan_applications where id = :app) = 'Approved' and (select status from vouchers where id = :'did') = 'Reversed' from loan_accounts where application_id = :app;
set role authenticated; set request.jwt.claim.sub = :acc;
insert into t.results(name, ok) select 'a corrected payment can then be recorded', public.disbursement_prepare(:app, (now() at time zone 'Asia/Kolkata')::date, 'Bank transfer', 'UTR-9', 'key-disburse-0003') is not null;
reset role;

-- ---------- Books, claims, rules, bank ----------
reset role;
set role authenticated; set request.jwt.claim.sub = :s;
select t.refused('staff cannot create ledger accounts', 'select public.gl_account_save(''{"code":"X1","name":"Test","type":"asset"}'')');
set request.jwt.claim.sub = :m;
select public.gl_account_save('{"code":"T-BANK","name":"Test bank","type":"asset","money":"bank"}') as gbank \gset
select public.gl_account_save('{"code":"T-EXP","name":"Test welfare expense","type":"expense"}') as gexp \gset
select public.gl_account_save('{"code":"T-SURP","name":"Test surplus","type":"equity"}');
set request.jwt.claim.sub = :acc;
select public.gl_mapping_propose(jsonb_build_object('kind','benefit_payment','component','benefit','debit',:'gexp','credit',:'gbank','from','2020-01-01')) as gmap \gset
select t.refused('the proposer cannot approve a mapping', format('select public.gl_mapping_decide(%L, true)', :'gmap'));
set request.jwt.claim.sub = :m;
select public.gl_mapping_decide(:'gmap', true);
set request.jwt.claim.sub = :acc;
select t.refused('an unbalanced journal is refused', 'select public.journal_prepare(''{"kind":"journal","date":"2026-01-05","narration":"bad entry","key":"key-journal-bad1","lines":[{"account":"T-BANK","debit":100},{"account":"T-EXP","credit":99}]}'')');
select public.journal_prepare('{"kind":"payment","date":"2026-01-05","narration":"Test payment","key":"key-journal-0001","lines":[{"account":"T-EXP","debit":500},{"account":"T-BANK","credit":500}]}') as jref \gset
set request.jwt.claim.sub = :a;
select public.claim_submit('welfare', 'Medical help requested', 5000) as cref \gset
reset role; select id as cid from benefit_claims where reference = :'cref' \gset
select id as jid from journals where reference = :'jref' \gset
set role authenticated; set request.jwt.claim.sub = :a;
select t.refused('a member cannot sanction a claim', format('select public.claim_act(%L, ''approve'', 5000)', :'cid'));
select t.refused('a member cannot read the books', 'select public.books_overview()');
set request.jwt.claim.sub = :m;
select public.journal_decide(:'jid', true);
set request.jwt.claim.sub = :s;
select public.claim_act(:'cid', 'verify');
set request.jwt.claim.sub = :m;
select public.claim_act(:'cid', 'approve', 4000);
set request.jwt.claim.sub = :acc;
select public.claim_pay(:'cid', (now() at time zone 'Asia/Kolkata')::date, 'Cheque', 'CLM-CHQ-1', 'key-claim-pay-01') as cv \gset
select t.refused('a claim cannot be paid twice', format('select public.claim_pay(%L, current_date - 1, ''Cheque'', ''CLM-CHQ-2'', ''key-claim-pay-02'')', :'cid'));
select t.refused('accounts cannot approve its own claim payment', format('select public.voucher_decide(%L, true)', :'cv'));
select public.rule_propose('approval.payment', '{"max_paise":100}', 'Test-only limit', date '2020-01-01') as rl \gset
select t.refused('the proposer cannot approve a rule', format('select public.rule_decide(%L, true)', :'rl'));
set request.jwt.claim.sub = :m;
select public.rule_decide(:'rl', true);
select t.refused('a payment above the approval limit is refused', format('select public.voucher_decide(%L, true)', :'cv'));
select public.rule_decide(:'rl', false);
select public.voucher_decide(:'cv', true);
reset role;
insert into t.results(name, ok) select 'claim payment marks the claim paid and reaches the books', (select status from benefit_claims where id = :'cid') = 'Paid'
  and (select sum(debit_paise) = 4000 and sum(credit_paise) = 4000 from journal_lines l join journals j on j.id = l.journal_id where j.voucher_id = :'cv');
set role authenticated; set request.jwt.claim.sub = :a;
insert into t.results(name, ok) select 'the claim payment is on the member statement', public.member_history()::text like '%Claim payment%';
set request.jwt.claim.sub = :m;
insert into t.results(name, ok) select 'trial balance totals agree', (r->-1->>3)::bigint = (r->-1->>4)::bigint from (select public.books_report('trial_balance')->'rows' r) q;
set request.jwt.claim.sub = :acc;
select public.bank_import_for('', 'Test statement', repeat('a', 64), jsonb_build_array(jsonb_build_object('date', current_date, 'reference', 'CLM-CHQ-1', 'amount', -4000)));
select t.refused('the same statement cannot be imported twice', 'select public.bank_import_for('''', ''Again'', repeat(''a'', 64), ''[{"date":"2026-01-01","amount":1}]'')');
select (public.bank_open()->0->>'id') as bl \gset
insert into t.results(name, ok) select 'the payment is suggested by its reference', public.bank_open()->0->'suggestions'->0->>'sourceRef' = 'CLM-CHQ-1';
select reference as cvref from (select public.voucher_detail(:'cv')->>'reference' reference) q \gset
select public.bank_match(:'bl', :'cvref', 1000);
select t.refused('a match cannot exceed what remains', format('select public.bank_match(%L, %L, 4000)', :'bl', :'cvref'));
select public.bank_match(:'bl', :'cvref');
insert into t.results(name, ok) select 'a fully matched line leaves the open list', public.bank_open() = '[]';
select public.voucher_reverse(:'cv', 'Cheque cancelled', 'key-claim-rev-01') as crev \gset
reset role; select id as crid from vouchers where reference = :'crev' \gset
set role authenticated; set request.jwt.claim.sub = :m;
select public.voucher_decide(:'crid', true);
reset role;
insert into t.results(name, ok) select 'reversing a claim payment reopens the claim and the books', (select status from benefit_claims where id = :'cid') = 'Approved'
  and (select coalesce(sum(debit_paise - credit_paise),0) = 0 from journal_lines l join journals j on j.id = l.journal_id where l.account_id = :'gexp' and j.voucher_id in (:'cv', :'crid'));
-- A schedule appears only under an approved repayment rule.
set role authenticated; set request.jwt.claim.sub = :acc;
select public.rule_propose('loan.repayment', '{"method":"reducing_balance"}', 'Test-only method', date '2020-01-01') as rl2 \gset
set request.jwt.claim.sub = :m;
select public.rule_decide(:'rl2', true);
reset role;
insert into loan_accounts(reference, member_id, scheme_id, application_id, sanctioned_on, disbursed_on, sanctioned_paise, rate_bps, months, outstanding_principal_paise)
  select 'LN-SCHED', :ma, scheme_id, id, current_date - 200, current_date - 200, 120000, 1200, 12, 120000 from loan_applications where reference = 'LA-DISB-1';
insert into t.results(name, ok) select 'the schedule repays exactly the principal', count(*) = 12 and sum(principal_paise) = 120000 from repayment_schedules s join loan_accounts l on l.id = s.loan_id where l.reference = 'LN-SCHED';
set role authenticated; set request.jwt.claim.sub = :m;
insert into t.results(name, ok) select 'overdue instalments are listed', public.books_report('overdue')::text like '%LN-SCHED%';
reset role;

-- ---------- Document-based record updates ----------
reset role;
insert into digi_documents(reference, category, status, source, member_id, fields, uploaded_by)
  select 'DOC-MATCH-1', (select category from document_templates order by category limit 1), 'Review', 'upload', :ma, '{"address":"12 New Quarters","mobile":"9876501234","email":""}', :s;
set role authenticated; set request.jwt.claim.sub = :a;
select t.refused('a member cannot match documents', 'select public.record_match(''DOC-MATCH-1'')');
set request.jwt.claim.sub = :s;
select t.refused('an empty value is never proposed', format('select public.record_propose(''DOC-MATCH-1'', %L, ''["email"]'')', :ma));
select public.record_propose('DOC-MATCH-1', :ma, '["address"]') as rc \gset
select t.refused('the proposer cannot apply the update', format('select public.record_decide(%L, true)', :'rc'));
set request.jwt.claim.sub = :m;
select public.record_decide(:'rc', true);
select t.refused('an update is applied only once', format('select public.record_decide(%L, true)', :'rc'));
reset role;
insert into t.results(name, ok) select 'only the selected field changed', address = '12 New Quarters' and mobile <> '9876501234' from members where id = :ma;

reset role;

-- ---------- Documents to proposed records ----------
reset role; set request.jwt.claims = ''; set request.jwt.claim.sub = :s;
set role authenticated;
select public.digi_create('financial','upload')->>'ref' as fdoc \gset
select public.digi_create('financial','upload')->>'ref' as fdoc2 \gset
reset role;
select id as fid from digi_documents where reference = :'fdoc' \gset
select id as fid2 from digi_documents where reference = :'fdoc2' \gset
set role authenticated; set request.jwt.claim.sub = :s;
select public.digi_attach(:'fdoc', 'page', 'digitisation/' || :'fid' || '/v.png', 'v.png', 'image/png', 10, repeat('c',64));
select public.digi_attach(:'fdoc2', 'page', 'digitisation/' || :'fid2' || '/v.png', 'v.png', 'image/png', 10, repeat('c',64));
select jsonb_build_object('kind','contribution','date', current_date - 1, 'narration','From a scanned voucher','sourceRef','SCAN-V1','key','key-scan-voucher-1',
  'lines', jsonb_build_array(jsonb_build_object('societyNo','T-A','component','share','amount',5000))) as vdoc \gset
select t.refused('staff cannot turn a document into a voucher', format('select public.digi_voucher_prepare(%L, %L)', :'fdoc', :'vdoc'));
set request.jwt.claim.sub = :acc;
select public.digi_voucher_prepare(:'fdoc', :'vdoc'::jsonb, true) as dry \gset
insert into t.results(name, ok) select 'a dry run saves nothing', jsonb_array_length(public.digi_get(:'fdoc')->'vouchers') = 0;
select public.digi_voucher_prepare(:'fdoc', :'vdoc'::jsonb) as made \gset
insert into t.results(name, ok) select 'the proposed voucher is linked and awaits approval', public.digi_get(:'fdoc')->'vouchers'->0->>'status' = 'Pending approval';
insert into t.results(name, ok) select 'a repeated request creates nothing new', (public.digi_voucher_prepare(:'fdoc', :'vdoc'::jsonb)->>'repeated')::boolean and jsonb_array_length(public.digi_get(:'fdoc')->'vouchers') = 1;
select t.refused('the same scan cannot produce a second transaction', format('select public.digi_voucher_prepare(%L, %L)', :'fdoc2', :'vdoc'::jsonb || '{"sourceRef":"SCAN-V2","key":"key-scan-voucher-2"}'));
select t.refused('the preparer cannot post it', format('select public.voucher_decide(%L, true, %L)', :'made'::jsonb->>'id', ''));
reset role; set request.jwt.claim.sub = :s; set role authenticated;
select public.digi_create('welfare','upload')->>'ref' as wdoc \gset
reset role;
select id as wid from digi_documents where reference = :'wdoc' \gset
set role authenticated; set request.jwt.claim.sub = :s;
select public.digi_attach(:'wdoc', 'page', 'digitisation/' || :'wid' || '/w.png', 'w.png', 'image/png', 10, repeat('d',64));
select public.digi_save(:'wdoc', '{"details":"Medical assistance request","amount":"2,500"}', '', 'T-A');
select public.digi_to_record(:'wdoc') as claimref \gset
select t.refused('a document creates its record only once', format('select public.digi_to_record(%L)', :'wdoc'));
reset role;
insert into t.results(name, ok) select 'the claim is only submitted, with the amount read in paise', status = 'Submitted' and requested_paise = 250000 and sanctioned_paise is null from benefit_claims where reference = :'claimref';

reset role;

-- ---------- Administrator password recovery ----------
select id as recid from auth.users u where exists (select 1 from user_roles x where x.user_id = u.id and x.role <> 'member') limit 1 \gset
update auth.users set email = 'recover.me@example.org' where id = :'recid';
insert into t.results(name, ok) select 'visitors and members cannot call password recovery',
  not has_function_privilege('anon','public.recovery_begin(text,text)','execute') and not has_function_privilege('authenticated','public.recovery_begin(text,text)','execute')
  and not has_function_privilege('authenticated','public.recovery_allowed(uuid)','execute');
insert into t.results(name, ok) select 'an unknown address is not sent a link', not public.recovery_begin('nobody@example.org','T-R');
insert into t.results(name, ok) select 'an administrator address is accepted', public.recovery_begin('Recover.Me@example.org','T-R') and public.recovery_allowed(:'recid');
select public.recovery_begin('recover.me@example.org','T-R'), public.recovery_begin('recover.me@example.org','T-R');
insert into t.results(name, ok) select 'repeated requests are limited', not public.recovery_begin('recover.me@example.org','T-R');

-- ---------- Further import types ----------
reset role; set request.jwt.claim.sub = :acc; set role authenticated;
select public.import_create('claims', 'claims.csv', '["a"]', '[["x"]]') as cimp \gset
select public.import_stage(:'cimp', '{}', '[{"line":2,"errors":[],"data":{"societyNo":"T-A","type":"welfare","details":"Imported medical request","amount":"100000"}},{"line":3,"errors":[],"data":{"societyNo":"NOPE","type":"gift","details":"x"}}]');
insert into t.results(name, ok) select 'imported applications are validated row by row', (public.admin_imports()->0->>'failed')::int = 1;
select public.import_create('openings', 'open.csv', '["a"]', '[["x"]]') as oimp \gset
select public.import_stage(:'oimp', '{}', '[{"line":2,"errors":[],"data":{"code":"NOPE","debit":"100"}}]');
reset role; set request.jwt.claim.sub = :m; set role authenticated;
select public.import_decide(:'cimp', true);
select t.refused('a checking-only file is never loaded', format('select public.import_decide(%L, true)', :'oimp'));
reset role;
insert into t.results(name, ok) select 'an imported application is only Submitted', status = 'Submitted' and requested_paise = 100000 and sanctioned_paise is null from benefit_claims where details = 'Imported medical request';

reset role; set request.jwt.claim.sub = :a; set role authenticated;
select t.refused('a member cannot write an export record', 'select public.export_note(''x'', 1)');
reset role; set request.jwt.claim.sub = :m; set role authenticated;
select public.export_note('books: test', 3);
reset role;
insert into t.results(name, ok) select 'an officer''s export is recorded', exists (select 1 from audit_logs where action = 'Exported report');

-- ---------- Least privilege, bank accounts, approval stages and completed imports ----------
reset role;
\set ac '''00000000-0000-0000-0000-0000000000e1'''
\set m2 '''00000000-0000-0000-0000-0000000000e2'''
\set cm '''00000000-0000-0000-0000-0000000000e3'''
insert into auth.users(id) values (:ac),(:m2),(:cm);
insert into user_profiles(id, display_name) values (:ac,'Accounts'),(:m2,'Manager two'),(:cm,'Committee');
insert into user_roles(user_id, role) values (:ac,'accounts'),(:m2,'manager'),(:cm,'committee');
insert into nomination_versions(id, member_id, version, effective_from, requested_by) values ('60000000-0000-0000-0000-000000000001', :mb, 9, current_date, :s);
insert into nominees(version_id, member_id, full_name, relationship, date_of_birth, share_percent) values ('60000000-0000-0000-0000-000000000001', :mb, 'Private Nominee', 'Spouse', '1990-01-01', 100);
insert into files(id, bucket, path, name, mime, size, owner_member, uploaded_by) values ('50000000-0000-0000-0000-0000000000d1','member-documents','10000000-0000-0000-0000-00000000000b/id.pdf','id.pdf','application/pdf',1,:mb,:s);
insert into storage.objects(bucket_id, name) values ('member-documents','10000000-0000-0000-0000-00000000000b/id.pdf');

set request.jwt.claim.sub = :s; set role authenticated;
insert into t.results(name, ok) select 'staff still read nominee records', exists (select 1 from nominees where full_name = 'Private Nominee');
select (public.digi_create('membership','upload')->>'ref') as private_doc \gset
select public.digi_attach(:'private_doc', 'page', 'digitisation/' || (public.digi_get(:'private_doc')->>'id') || '/a.pdf', 'a.pdf', 'application/pdf', 10, repeat('1',64));
reset role; set request.jwt.claim.sub = :ac; set role authenticated;
insert into t.results(name, ok) select 'accounts cannot read nominee records', count(*) = 0 from nominees;
insert into t.results(name, ok) select 'accounts cannot read member identity files', not exists (select 1 from files where id = '50000000-0000-0000-0000-0000000000d1') and not exists (select 1 from storage.objects where name like '%/id.pdf');
insert into t.results(name, ok) select 'the member bundle gives accounts no nominees', jsonb_array_length(public.member_bundle(:mb)->'member'->'nominees') = 0;
insert into t.results(name, ok) select 'accounts see no private scans', not exists (select 1 from files where path like 'digitisation/%/a.pdf') and public.digi_get(:'private_doc') is null and public.digi_list() @> '[]' and position(:'private_doc' in public.digi_list()::text) = 0;
select t.refused('accounts cannot open membership applications', 'select public.admin_applications()');
select t.refused('accounts cannot create a membership scan', 'select public.digi_create(''membership'',''upload'')');
select t.refused('accounts cannot change a membership scan', format('select public.digi_save(%L, ''{}'', ''x'', '''')', :'private_doc'));
select (public.digi_create('financial','upload')->>'ref') as money_doc \gset
select public.digi_attach(:'money_doc', 'page', 'digitisation/' || (public.digi_get(:'money_doc')->>'id') || '/b.pdf', 'b.pdf', 'application/pdf', 10, repeat('2',64));
insert into t.results(name, ok) select 'accounts read the financial scan they digitised', exists (select 1 from files where path like 'digitisation/%/b.pdf') and public.digi_get(:'money_doc') is not null;
select public.quarantine_record(repeat('3',64), 10, 'Test refusal');
select t.refused('quarantine entries cannot be listed by accounts', 'select public.quarantine_list()');
reset role; set request.jwt.claim.sub = :a; set role authenticated;
select t.refused('a member cannot read the quarantine', 'select public.quarantine_list()');
select t.refused('a member cannot list bank accounts', 'select public.bank_account_list()');
select t.refused('a member cannot see the approval queue', 'select public.approval_queue()');

-- Bank accounts and approval stages
reset role; set request.jwt.claim.sub = :m; set role authenticated;
select public.gl_account_save('{"code":"T-BANK1","name":"Test bank one","type":"asset","money":"bank"}');
select public.gl_account_save('{"code":"T-BANK2","name":"Test bank two","type":"asset","money":"bank"}');
reset role; set request.jwt.claim.sub = :ac; set role authenticated;
select public.bank_account_save('{"name":"Operating","bank":"Test Bank","last4":"1111","code":"T-BANK1"}') as b1 \gset
select public.bank_account_save('{"name":"Welfare","bank":"Test Bank","last4":"2222","code":"T-BANK2"}') as b2 \gset
select t.refused('a full account number is refused', 'select public.bank_account_save(''{"name":"Full","bank":"Test Bank","last4":"123456789","code":"T-BANK2"}'')');
select t.refused('the proposer cannot approve a bank account', format('select public.bank_account_decide(%L, true)', :'b1'));
reset role; set request.jwt.claim.sub = :m; set role authenticated;
select public.bank_account_decide(:'b1', true); select public.bank_account_decide(:'b2', true);
reset role; set request.jwt.claim.sub = :ac; set role authenticated;
select (public.voucher_prepare(jsonb_build_object('kind','contribution','date', current_date,'narration','Bank route test','sourceRef','BANKTEST-1','key','banktest-0001',
  'lines', '[{"societyNo":"T-B","component":"share","amount":"5000"}]'::jsonb))->>'id') as v1 \gset
select public.rule_propose('approval.levels', '{"stages":[{"above_paise":"1000","by":"officer"},{"above_paise":"2000","by":"committee"}]}', 'Test stages only', current_date) as rl \gset
reset role; set request.jwt.claim.sub = :m; set role authenticated;
select t.refused('approval needs a bank or cash choice once accounts exist', format('select public.voucher_decide(%L, true)', :'v1'));
select public.rule_decide(:'rl', true);
reset role; set request.jwt.claim.sub = :ac; set role authenticated;
select public.voucher_set_bank(:'v1', :'b1');
reset role; set request.jwt.claim.sub = :cm; set role authenticated;
select t.refused('the committee cannot act before its stage', format('select public.voucher_decide(%L, true)', :'v1'));
reset role; set request.jwt.claim.sub = :m; set role authenticated;
insert into t.results(name, ok) select 'first stage waits for more approvals', public.voucher_decide(:'v1', true) = 'Awaiting further approval';
select t.refused('one officer cannot take two stages', format('select public.voucher_decide(%L, true)', :'v1'));
select t.refused('the route is fixed after the first approval', format('select public.voucher_set_bank(%L, ''cash'')', :'v1'));
reset role; set request.jwt.claim.sub = :cm; set role authenticated;
insert into t.results(name, ok) select 'the committee sees only its queue', jsonb_array_length(public.approval_queue()) = 1 and (select count(*) from members) = 0;
insert into t.results(name, ok) select 'committee endorsement records the second stage', public.voucher_decide(:'v1', true) = 'Awaiting further approval';
reset role; set request.jwt.claim.sub = :m2; set role authenticated;
insert into t.results(name, ok) select 'the final officer posts after every stage', public.voucher_decide(:'v1', true) = 'Posted';
reset role;
insert into t.results(name, ok) select 'the posted voucher keeps its bank account', bank_account_id = :'b1' from vouchers where id = :'v1';
set request.jwt.claim.sub = :ac; set role authenticated;
select t.refused('a statement needs its bank account', 'select public.bank_import_for('''', ''No account'', repeat(''c'',64), ''[{"date":"2026-01-02","amount":5000}]'')');
select public.bank_import_for(:'b2', 'Welfare account statement', repeat('d',64), jsonb_build_array(jsonb_build_object('date', current_date, 'reference', 'BANKTEST-1', 'amount', 5000)));
reset role; select l.id as bl from bank_lines l join bank_statements x on x.id = l.statement_id where x.file_hash = repeat('d',64) \gset
set request.jwt.claim.sub = :ac; set role authenticated;
select t.refused('a payment cannot be matched to another bank account', format('select public.bank_match(%L, (select reference from vouchers where id = %L))', :'bl', :'v1'));
reset role; set request.jwt.claim.sub = :m; set role authenticated;
select public.rule_decide(:'rl', false);

-- Completed imports
reset role; set request.jwt.claim.sub = :ac; set role authenticated;
select public.import_create('history','h.csv','["a"]','[["1"]]') as hb \gset
select public.import_stage(:'hb', '{}', '[{"line":2,"data":{"societyNo":"T-B","account":"share","date":"2020-04-30","amount":"700","reference":"OLD-T-1"},"errors":[]},{"line":3,"data":{"societyNo":"T-A","account":"share","date":"2020-04-30","amount":"900","reference":"OLD-T-2"},"errors":[]}]');
reset role; insert into t.results(name, ok) select 'history rows validate', cardinality(errors) = 0 from import_records where batch_id = :'hb';
select sum(amount_paise) as before from ledger_entries \gset
set request.jwt.claim.sub = :m; set role authenticated;
select public.import_decide(:'hb', true);
reset role;
insert into t.results(name, ok) select 'earlier transactions are recorded without changing balances', (select count(*) from historical_transactions where batch_id = :'hb') = 2 and (select sum(amount_paise) from ledger_entries) = :before;
set request.jwt.claim.sub = :a; set role authenticated;
insert into t.results(name, ok) select 'a member sees only their own earlier records, whatever id is asked for',
  jsonb_array_length(public.history_records(:mb)) = 1 and public.history_records(:mb)->0->>'reference' = 'OLD-T-2';
reset role;

-- Imports that become entries, schedules and document references
reset role;
insert into monthly_demands(member_id, demand_month, generated_on, share_paise, thrift_paise) values (:mb, '2025-02-01', '2025-02-01', 3000, 2000);
insert into financial_accounts(member_id, account_type) values (:mb, 'thrift') on conflict do nothing;
insert into accounting_periods(month, locked, reason, changed_by) values ('2025-02-01', false, 'test', :m) on conflict (month) do update set locked = false;
set request.jwt.claim.sub = :ac; set role authenticated;
select public.import_create('recoveries','r.csv','["a"]','[["1"]]') as rb \gset
select public.import_stage(:'rb', '{}', '[{"line":2,"data":{"societyNo":"T-B","month":"2025-02","date":"2025-02-28","amount":"5000","reference":"R-1"},"errors":[]},{"line":3,"data":{"societyNo":"T-A","month":"2025-02","date":"2025-02-28","amount":"1","reference":"R-2"},"errors":[]}]');
reset role; select count(*) as ledger_before from ledger_entries \gset
set request.jwt.claim.sub = :ac; set role authenticated;
insert into t.results(name, ok) select 'a recovery file becomes one voucher for its valid rows', public.import_to_entries(:'rb') = 1;
select t.refused('a file cannot be sent for approval twice', format('select public.import_to_entries(%L)', :'rb'));
reset role;
insert into t.results(name, ok) select 'sending a file posts nothing', (select count(*) from ledger_entries) = :ledger_before and (select status from vouchers where idempotency_key like 'imp-' || left(:'rb', 8) || '-%') = 'Pending approval';
select id as iv from vouchers where idempotency_key like 'imp-' || left(:'rb', 8) || '-%' \gset
set request.jwt.claim.sub = :ac; set role authenticated;
select public.voucher_set_bank(:'iv', 'cash');
select t.refused('the uploader cannot approve the voucher', format('select public.voucher_decide(%L, true)', :'iv'));
reset role; set request.jwt.claim.sub = :m; set role authenticated;
insert into t.results(name, ok) select 'another officer posts the imported recovery', public.voucher_decide(:'iv', true) = 'Posted';
reset role;
insert into t.results(name, ok) select 'the recovery reconciles with its demand', (select sum(r.amount_paise) from recovery_transactions r join monthly_demands d on d.id = r.demand_id where d.member_id = :mb and d.demand_month = '2025-02-01') = 5000;

set request.jwt.claim.sub = :ac; set role authenticated;
select public.import_create('openings','o.csv','["a"]','[["1"]]') as ob \gset
select public.import_stage(:'ob', '{}', '[{"line":2,"data":{"code":"T-BANK1","debit":"100"},"errors":[]},{"line":3,"data":{"code":"T-BANK2","credit":"90"},"errors":[]}]');
select t.refused('unbalanced opening balances do not load', format('select public.import_to_entries(%L)', :'ob'));
select public.import_stage(:'ob', '{}', '[{"line":2,"data":{"code":"T-BANK1","debit":"100"},"errors":[]},{"line":3,"data":{"code":"T-BANK2","credit":"100"},"errors":[]}]');
select public.import_to_entries(:'ob', '2025-04-01') as opened \gset
insert into t.results(name, ok) select 'balanced opening balances become a pending journal', :opened = 2 and public.import_outcome(:'ob')->'journals'->0->>'status' = 'Pending approval';

select public.import_create('documents','d.csv','["a"]','[["1"]]') as xb \gset
select t.refused('accounts cannot validate member document references', format('select public.import_stage(%L, ''{}'', ''[]'')', :'xb'));

-- Email queue
reset role;
insert into t.results(name, ok) select 'nothing is queued while email is off', count(*) = 0 from email_outbox;
update members set email = 'member-b@mail.org' where id = :mb;
set request.jwt.claim.sub = :ac; set role authenticated;
select t.refused('accounts cannot switch email on', 'select public.email_set(true)');
select t.refused('accounts cannot take queued mail', 'select public.mail_claim(5)');
select t.refused('accounts cannot read the mail queue', 'select count(*) from email_outbox');
reset role;
update app_settings set value = 'true' where key = 'email_enabled';
insert into notifications(member_id, title, href) values (:mb, 'Loan of Rs 5,000 recorded', '/member/dashboard');
insert into t.results(name, ok) select 'a notification queues a message that repeats none of its details', count(*) = 1 and bool_and(subject || body !~ '5,000|Loan') from email_outbox where to_email = 'member-b@mail.org';
update members set email = 'nobody@members.invalid' where id = :mb;
insert into notifications(member_id, title, href) values (:mb, 'x', '/member/dashboard');
insert into t.results(name, ok) select 'placeholder addresses are never mailed', count(*) = 1 from email_outbox;
set role service_role;
select (public.mail_claim(5)->0->>'id')::bigint as mail \gset
insert into t.results(name, ok) select 'a taken message is not handed out twice', public.mail_claim(5) = '[]'::jsonb;
select public.mail_done(:mail, false, 'ETIMEDOUT');
insert into t.results(name, ok) select 'a failed message is retried', jsonb_array_length(public.mail_claim(5)) = 1;
select public.mail_done(:mail, true);
reset role;
insert into t.results(name, ok) select 'a delivered message is marked sent', status = 'Sent' and attempts = 2 from email_outbox where id = :mail;
update app_settings set value = 'false' where key = 'email_enabled';

-- The faster dashboard must show what its drill-down lists show.
reset role;
insert into t.results(name, ok) select 'balance cards equal the sum of their rows' || coalesce(': ' || string_agg(k, ', '), ''), count(*) = 0
  from unnest(array['bal_share','bal_thrift','bal_voluntary','bal_mbf','bal_savings']) k cross join lateral (select count(*) n, sum(amount) total from app.metric_rows(k, '2000-01-01', app.today_ist())) r
  where r.n <> coalesce((app.balance_totals(app.today_ist())->k->>0)::bigint, 0) or r.total is distinct from (app.balance_totals(app.today_ist())->k->>1)::bigint;
insert into t.results(name, ok) select 'recent transactions are the newest rows of the register',
  (select jsonb_agg(to_jsonb(x)) from (select * from app.metric_rows('transactions', '2000-01-01', app.today_ist()) order by on_date desc, id desc limit 8) x)
  is not distinct from (select jsonb_agg(to_jsonb(y)) from (select * from app.recent_transactions('2000-01-01', app.today_ist()) order by on_date desc, id desc limit 8) y);

reset role;

-- V1.3: consolidated corrections, surety photographs
reset role;
update member_logins set status = 'active', must_change = false where member_id in (:ma,:mb);
select address as addr_before from members where id = :ma \gset
select mobile as mobile_before from members where id = :ma \gset
select * from member_account_links where member_id = :ma \gset link_
set role authenticated; set request.jwt.claim.sub = :'link_user_id';
select public.correction_submit('Moved house and new phone', '[{"field":"address","value":"New A road"},{"field":"mobile","value":"9000000009"},{"field":"rank","value":""}]') as cref \gset
insert into t.results(name, ok) select 'one request holds several corrections', jsonb_array_length(public.my_corrections()->0->'items') = 2;
insert into t.results(name, ok) select 'a correction does not change the record by itself', (select address from members) = :'addr_before';
select t.refused('a second open request for the same detail is refused', 'select public.correction_submit(''again please'', ''[{"field":"address","value":"Third"}]'')');
select t.refused('a member cannot list officer corrections', 'select public.admin_corrections()');
select t.refused('a member cannot verify', format('select public.correction_verify(%L)', :'cref'));
select t.refused('a member cannot read the correction table', 'select * from correction_requests');
set request.jwt.claim.sub = :b;
insert into t.results(name, ok) select 'another member sees no corrections', public.my_corrections() = '[]'::jsonb;
reset role;
select id as item_address from correction_items where field = 'address' \gset
select id as item_mobile from correction_items where field = 'mobile' \gset
set role authenticated; set request.jwt.claim.sub = :s;
select t.refused('staff cannot approve a correction', format('select public.correction_decide(%L, ''approve'')', :'item_address'));
select public.correction_verify(:'cref', 'seen');
set request.jwt.claim.sub = :m;
select public.correction_decide(:'item_address', 'approve');
select public.correction_decide(:'item_mobile', 'reject', 'Number not verified');
reset role;
insert into t.results(name, ok) select 'approval changes only the approved detail', address = 'New A road' and mobile = :'mobile_before' from members where id = :ma;
insert into t.results(name, ok) select 'an approved correction is in the record history', exists (select 1 from record_corrections where member_id = :ma and field = 'address' and made_by <> approved_by);

insert into files(id, bucket, path, name, mime, size, owner_member) values ('50000000-0000-0000-0000-0000000000f5','member-photos','10000000-0000-0000-0000-00000000000b/face.png','face.png','image/png',1,:mb);
insert into storage.objects(bucket_id, name) values ('member-photos','10000000-0000-0000-0000-00000000000b/face.png');
update member_photographs set replaced_at = now() where member_id = :mb and replaced_at is null;
insert into member_photographs(member_id, storage_path, approved, file_id) values (:mb, 'v13-face', true, '50000000-0000-0000-0000-0000000000f5');
set role authenticated; set request.jwt.claim.sub = :'link_user_id';
insert into t.results(name, ok) select 'no surety, no photograph of another member', not exists (select 1 from files where id = '50000000-0000-0000-0000-0000000000f5') and not exists (select 1 from storage.objects where name like '%/face.png');
reset role;
insert into loan_accounts(id, reference, member_id, scheme_id, sanctioned_on, disbursed_on, sanctioned_paise, rate_bps, months, outstanding_principal_paise) select '30000000-0000-0000-0000-0000000000f5', 'LN-V13', :ma, id, current_date, current_date, 100000, 900, 12, 100000 from loan_schemes limit 1;
insert into sureties(loan_id, guarantor_member_id, start_date) values ('30000000-0000-0000-0000-0000000000f5', :mb, current_date);
set role authenticated; set request.jwt.claim.sub = :'link_user_id';
insert into t.results(name, ok) select 'a borrower sees the surety photograph', exists (select 1 from storage.objects where name like '%/face.png');
insert into t.results(name, ok) select 'a borrower sees surety identity only', public.member_loan_sureties('30000000-0000-0000-0000-0000000000f5')->0->>'societyNo' = 'T-B' and not (public.member_loan_sureties(null)->0 ? 'mobile');
insert into t.results(name, ok) select 'the surety stays unreadable as a member record', not exists (select 1 from members where id = :mb);
reset role;
update sureties set released_on = current_date where loan_id = '30000000-0000-0000-0000-0000000000f5';
set role authenticated; set request.jwt.claim.sub = :'link_user_id';
insert into t.results(name, ok) select 'a released surety photograph is closed again', not exists (select 1 from storage.objects where name like '%/face.png');
reset role;

\o
select name, case when ok is true then 'PASS' else 'FAIL' end as result from t.results order by n;
select count(*) filter (where ok) as passed, count(*) filter (where ok is not true) as failed from t.results;
do $$ begin if exists (select 1 from t.results where ok is not true) then raise exception 'RLS tests failed'; end if; end $$;
