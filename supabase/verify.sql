-- Read-only checks to run in the SQL editor after applying migrations. Every query should return zero rows,
-- except where a comment says what to expect. Nothing here changes data.

-- 1. Tables without row level security.
select relname from pg_class where relnamespace = 'public'::regnamespace and relkind in ('r','p') and not relrowsecurity;

-- 2. Direct write privileges held by the browser roles.
select r as role, c.relname, v as privilege from pg_class c, unnest(array['anon','authenticated']) r, unnest(array['insert','update','delete','truncate']) v
where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','p','v') and has_table_privilege(r, c.oid, v);

-- 3. Functions anonymous visitors can call. EXPECT exactly: board_details, content_hindi, file_meta, home_media, public_bundle, public_extras, verify_card.
select proname from pg_proc where pronamespace = 'public'::regnamespace and has_function_privilege('anon', oid, 'execute') order by 1;

-- 4. Server-only sign-in functions reachable from a browser session.
select proname from pg_proc where pronamespace = 'public'::regnamespace and proname in ('login_begin','login_succeeded','login_identifier','password_replaced','login_release','application_submit_online')
  and (has_function_privilege('anon', oid, 'execute') or has_function_privilege('authenticated', oid, 'execute'));

-- 5. Buckets. EXPECT every row to show public = false.
select id, public, file_size_limit from storage.buckets order by 1;

-- 6. Privileged functions without a fixed search path.
select proname from pg_proc where pronamespace in ('public'::regnamespace,'app'::regnamespace) and prosecdef
  and (proconfig is null or not exists (select 1 from unnest(proconfig) c where c like 'search_path=%'));

-- 7. Reference data. EXPECT 7 roles, 4 account types, 18 request categories, 2 board positions.
select (select count(*) from roles) roles, (select count(*) from account_types) account_types, (select count(*) from grievance_categories) categories, (select count(*) from leadership_positions) positions;

-- 8. Demonstration identities in a live project. EXPECT zero rows.
select society_no, full_name from members where society_no like 'DEMO-%';

-- 9. Migration 0013 applied and direct member creation closed. EXPECT true, false, false.
select to_regclass('public.membership_applications') is not null as applied,
  has_function_privilege('authenticated','public.admin_add_member(jsonb)','execute') as direct_add,
  has_function_privilege('authenticated','public.admin_approve_member(uuid)','execute') as direct_approve;

-- 10. The first-administrator script can write its two tables. EXPECT true, true.
select has_table_privilege('service_role','public.user_profiles','insert') as profiles, has_table_privilege('service_role','public.user_roles','insert') as roles;
