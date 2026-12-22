\set ON_ERROR_STOP on
\set a '''00000000-0000-0000-0000-00000000000a'''
\set b '''00000000-0000-0000-0000-00000000000b'''
\set s '''00000000-0000-0000-0000-00000000000c'''
insert into auth.users values (:a),(:b),(:s);
insert into user_profiles(id,display_name) values (:a,'A'),(:b,'B'),(:s,'S');
insert into user_roles(user_id,role) values (:s,'staff');
insert into members(id,society_no,full_name,date_of_birth,mobile) values ('10000000-0000-0000-0000-00000000000a','T-A','Test A','1980-01-01','9'),('10000000-0000-0000-0000-00000000000b','T-B','Test B','1981-01-01','8');
insert into member_account_links(member_id,user_id) values ('10000000-0000-0000-0000-00000000000a',:a),('10000000-0000-0000-0000-00000000000b',:b);
insert into financial_accounts(id,member_id,account_type) values ('20000000-0000-0000-0000-00000000000a','10000000-0000-0000-0000-00000000000a','share'),('20000000-0000-0000-0000-00000000000b','10000000-0000-0000-0000-00000000000b','share');
insert into ledger_entries(account_id,member_id,entry_date,kind,amount_paise,narration) values ('20000000-0000-0000-0000-00000000000a','10000000-0000-0000-0000-00000000000a',now(),'contribution',100,'x'),('20000000-0000-0000-0000-00000000000b','10000000-0000-0000-0000-00000000000b',now(),'contribution',200,'y');
insert into loan_schemes(id,name,annual_rate_bps,max_months,max_amount_paise) values ('30000000-0000-0000-0000-000000000001','T',1000,12,100000);
insert into loan_accounts(id,reference,member_id,scheme_id,sanctioned_on,sanctioned_paise,rate_bps,months,outstanding_principal_paise) values ('40000000-0000-0000-0000-000000000001','L-B','10000000-0000-0000-0000-00000000000b','30000000-0000-0000-0000-000000000001',now(),1000,1000,12,1000);
insert into sureties(loan_id,guarantor_member_id,start_date) values ('40000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-00000000000a',now());
insert into storage.objects(bucket_id,name) values ('member-photos','10000000-0000-0000-0000-00000000000a/p.jpg'),('member-photos','10000000-0000-0000-0000-00000000000b/p.jpg');
insert into content_items(type,title,state,audience,author) values ('notice','draft','Draft','public',:s);

create table public.results(name text, ok boolean); grant insert on public.results to anon, authenticated, service_role;
create function public.expect_error(name text, q text) returns void language plpgsql as $$ begin execute q; insert into results values (name,false); exception when others then insert into results values (name,true); end $$;

set role authenticated; set request.jwt.claim.sub = :a;
insert into results select 'member sees only own record', count(*)=1 and min(society_no)='T-A' from members;
insert into results select 'member sees only own ledger', count(*)=1 and sum(amount_paise)=100 from ledger_entries;
insert into results select 'member cannot read another member by id', count(*)=0 from members where id='10000000-0000-0000-0000-00000000000b';
insert into results select 'guarantor cannot read borrower loan', count(*)=0 from loan_accounts;
insert into results select 'guarantor sees surety summary', count(*)=1 from my_surety_commitments();
insert into results select 'member sees only own photo object', count(*)=1 from storage.objects;
insert into results select 'drafts hidden from members', count(*)=0 from content_items;
select expect_error('member cannot update ledger', 'update ledger_entries set amount_paise=999');
select expect_error('member cannot insert ledger', $q$insert into ledger_entries(account_id,member_id,entry_date,kind,amount_paise,narration) values ('20000000-0000-0000-0000-00000000000a','10000000-0000-0000-0000-00000000000a',now(),'contribution',1,'z')$q$);
select expect_error('member cannot grant themselves a role', $q$insert into user_roles(user_id,role) values ('00000000-0000-0000-0000-00000000000a','manager')$q$);
select expect_error('member cannot edit own record directly', $q$update members set mobile='1'$q$);
reset role;
set role anon; set request.jwt.claim.sub = '';
select expect_error('anonymous cannot read members', 'select * from members');
select expect_error('anonymous cannot read ledger', 'select * from ledger_entries');
insert into results select 'anonymous sees no draft content', count(*)=0 from content_items;
reset role;
set role authenticated; set request.jwt.claim.sub = :s;
insert into results select 'staff can read members', count(*)=2 from members;
select expect_error('staff cannot write ledger', 'delete from ledger_entries');
reset role;
select expect_error('ledger is append-only even for owner', 'update ledger_entries set amount_paise=1');
select expect_error('invalid loan stage blocked', $q$do $d$ begin insert into loan_applications(reference,member_id,scheme_id,amount_paise,months,purpose) values ('A1','10000000-0000-0000-0000-00000000000a','30000000-0000-0000-0000-000000000001',1,1,'p'); update loan_applications set stage='Approved' where reference='A1'; end $d$$q$);
select expect_error('nomination must total 100', $q$insert into nomination_versions(member_id,version,effective_from,active,requested_by,approved_by) values ('10000000-0000-0000-0000-00000000000a',1,now(),true,'00000000-0000-0000-0000-00000000000a','00000000-0000-0000-0000-00000000000c')$q$);
select expect_error('author cannot approve own content', $q$update content_items set state='Approved', approved_by=author$q$);
select name, case when ok then 'PASS' else 'FAIL' end from results;
select count(*) filter (where ok) as passed, count(*) filter (where not ok) as failed from results;
do $$ begin if exists (select 1 from results where not ok) then raise exception 'RLS tests failed'; end if; end $$;
