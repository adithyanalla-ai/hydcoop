-- Members sign in with their Employee Code and a password. Passwords are held only by the identity
-- provider (Supabase Auth); this schema stores who an identity belongs to and whether it may be used.

-- Employee codes are text, trimmed and upper-cased, so leading zeroes survive and one code cannot be issued twice.
create function app.clean_employee_code() returns trigger language plpgsql set search_path = public as $$
begin new.employee_id := nullif(upper(btrim(new.employee_id)), ''); return new; end $$;
create trigger clean_employee_code before insert or update of employee_id on member_service_details for each row execute function app.clean_employee_code();
update member_service_details set employee_id = employee_id;
alter table member_service_details add constraint employee_code_format check (employee_id ~ '^[A-Z0-9][A-Z0-9/-]{1,19}$');

create table member_logins (member_id uuid primary key references members, user_id uuid not null unique references user_profiles,
  status text not null default 'active' check (status in ('active','suspended')), must_change boolean not null default true,
  temp_expires_at timestamptz, session_epoch int not null default 0, provisioned_by uuid references user_profiles,
  provisioned_at timestamptz not null default now(), password_changed_at timestamptz, last_login_at timestamptz);
create table auth_throttle (key text primary key, attempts int not null, window_start timestamptz not null);
alter table member_logins enable row level security; alter table member_logins force row level security;
alter table auth_throttle enable row level security; alter table auth_throttle force row level security;
revoke all on member_logins, auth_throttle from anon, authenticated;
grant select on member_logins to authenticated;
grant all on member_logins, auth_throttle to service_role;
create policy own_read on member_logins for select to authenticated using (user_id = auth.uid());

-- Signs a person out everywhere. Supabase keeps sessions in auth.sessions; demo mode uses session_epoch instead.
create function app.end_sessions(p_user uuid) returns void language plpgsql security definer set search_path = '' as $$
begin if to_regclass('auth.sessions') is not null then execute 'delete from auth.sessions where user_id = $1' using p_user; end if; end $$;
revoke execute on function app.end_sessions(uuid) from public, anon, authenticated;

-- The single gate for member data: a suspended account, or one still on a temporary password, is not a member.
create or replace function app.member_id() returns uuid language sql stable security definer set search_path = '' as
$$ select l.member_id from public.member_account_links l join public.member_logins a on a.user_id = l.user_id
   where l.user_id = auth.uid() and a.status = 'active' and not a.must_change $$;

create or replace function public.whoami() returns jsonb language sql stable security definer set search_path = public as
$$ select jsonb_build_object('uid', auth.uid(), 'name', app.uname(), 'memberId', app.member_id(),
  'account', (select jsonb_build_object('suspended', status = 'suspended', 'mustChange', must_change, 'epoch', session_epoch) from member_logins where user_id = auth.uid()),
  'roles', coalesce((select jsonb_agg(role) from user_roles where user_id = auth.uid() and role <> 'member'), '[]'),
  'perms', coalesce((select jsonb_agg(distinct r.permission) from user_roles u join role_permissions r on r.role = u.role where u.user_id = auth.uid()), '[]')) $$;

-- Phone OTP activation is replaced by office provisioning.
drop function public.link_member(text, date);

-- ---------- Sign-in, callable only by the web server's service role ----------
-- Every attempt is counted before the password is checked, so parallel guessing cannot outrun the limit.
create function public.login_begin(p_kind text, p_identifier text, p_source text) returns jsonb language plpgsql security definer set search_path = public as $$
declare ident text := upper(btrim(p_identifier)); r record; n int; s int; who record;
begin
  delete from auth_throttle where window_start < now() - interval '15 minutes';
  insert into auth_throttle values (p_kind || ':' || ident, 1, now()) on conflict (key) do update set attempts = auth_throttle.attempts + 1 returning attempts into n;
  insert into auth_throttle values ('source:' || p_source, 1, now()) on conflict (key) do update set attempts = auth_throttle.attempts + 1 returning attempts into s;
  if n > 5 or s > 100 then
    if n = 6 then perform app.log('Sign-in locked for 15 minutes', ident); end if;
    return jsonb_build_object('locked', true);
  end if;
  if p_kind = 'member' then
    select u.id, u.email into who from member_service_details d join member_logins a on a.member_id = d.member_id join auth.users u on u.id = a.user_id where d.employee_id = ident;
  else
    select u.id, u.email into who from auth.users u join user_profiles p on p.id = u.id
      where (upper(p.login) = ident or upper(u.email) = ident) and exists (select 1 from user_roles x where x.user_id = u.id and x.role <> 'member');
  end if;
  return jsonb_build_object('locked', false, 'userId', who.id, 'email', who.email);
end $$;

create function public.login_succeeded(p_kind text, p_identifier text, p_user uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare a member_logins;
begin
  delete from auth_throttle where key = p_kind || ':' || upper(btrim(p_identifier));
  if p_kind <> 'member' then return jsonb_build_object('state', 'ok'); end if;
  select * into a from member_logins where user_id = p_user for update;
  if a.member_id is null or a.status <> 'active' or not exists (select 1 from members where id = a.member_id and status = 'Active') then return jsonb_build_object('state', 'unavailable'); end if;
  if a.must_change and a.temp_expires_at < now() then return jsonb_build_object('state', 'expired'); end if;
  update member_logins set last_login_at = now() where member_id = a.member_id;
  return jsonb_build_object('state', 'ok', 'mustChange', a.must_change, 'epoch', a.session_epoch);
end $$;

-- What a signed-in person types to sign in, so that a password change can re-check it.
create function public.login_identifier(p_user uuid) returns text language sql stable security definer set search_path = public as $$
  select coalesce((select d.employee_id from member_logins a join member_service_details d on d.member_id = a.member_id where a.user_id = p_user),
    (select coalesce(p.login, u.email) from user_profiles p join auth.users u on u.id = p.id where p.id = p_user)) $$;

-- Only the server calls this, after it has itself replaced the password, so the restriction cannot be lifted by a member.
create function public.password_replaced(p_user uuid) returns int language plpgsql security definer set search_path = public as $$
declare a member_logins;
begin
  update member_logins set must_change = false, temp_expires_at = null, password_changed_at = now(), session_epoch = session_epoch + 1
    where user_id = p_user returning * into a;
  perform app.end_sessions(p_user);
  if a.member_id is not null then
    perform app.log('Account password changed', coalesce((select employee_id from member_service_details where member_id = a.member_id), a.member_id::text));
    perform app.notify(a.member_id, 'Your password was changed', '/member/settings');
  else perform app.log('Account password changed', p_user::text); end if;
  return coalesce(a.session_epoch, 0);
end $$;
revoke execute on function public.login_begin(text, text, text), public.login_succeeded(text, text, uuid), public.password_replaced(uuid), public.login_identifier(uuid) from public, anon, authenticated;
grant execute on function public.login_begin(text, text, text), public.login_succeeded(text, text, uuid), public.password_replaced(uuid), public.login_identifier(uuid) to service_role;

-- ---------- Account management by authorised officers ----------
insert into permissions values ('accounts.manage');

create function public.account_register(p_member uuid, p_user uuid) returns void language plpgsql security definer set search_path = public as $$
declare m members; code text;
begin
  perform app.need('accounts.manage');
  select * into m from members where id = p_member for update;
  select employee_id into code from member_service_details where member_id = p_member;
  if m.id is null or m.status <> 'Active' then perform app.fail('Only an approved, active member can be given access.'); end if;
  if code is null then perform app.fail('Assign an employee code before creating the account.'); end if;
  if exists (select 1 from member_account_links where member_id = p_member) then perform app.fail('This member already has an account.'); end if;
  if not exists (select 1 from auth.users where id = p_user) or exists (select 1 from user_roles where user_id = p_user)
     or exists (select 1 from member_account_links where user_id = p_user) then perform app.fail('That sign-in identity cannot be used.'); end if;
  insert into user_profiles(id, display_name) values (p_user, m.full_name) on conflict (id) do nothing;
  insert into user_roles(user_id, role, granted_by) values (p_user, 'member', auth.uid());
  insert into member_account_links(member_id, user_id) values (p_member, p_user);
  insert into member_logins(member_id, user_id, temp_expires_at, provisioned_by) values (p_member, p_user, now() + interval '72 hours', auth.uid());
  perform app.log('Account created', code);
end $$;

-- Call before replacing the password: member data is closed from this moment until the member sets their own.
create function public.account_reset(p_member uuid, p_verification text) returns uuid language plpgsql security definer set search_path = public as $$
declare a member_logins; code text;
begin
  perform app.need('accounts.manage');
  if length(btrim(coalesce(p_verification, ''))) < 10 then perform app.fail('Record how the member''s identity was verified (at least 10 characters).'); end if;
  select employee_id into code from member_service_details where member_id = p_member;
  update member_logins set must_change = true, temp_expires_at = now() + interval '72 hours', session_epoch = session_epoch + 1 where member_id = p_member returning * into a;
  if a.member_id is null then perform app.fail('This member has no account.'); end if;
  delete from auth_throttle where key = 'member:' || code;
  perform app.end_sessions(a.user_id);
  perform app.log('Account password reset', code, jsonb_build_object('verification', btrim(p_verification)));
  return a.user_id;
end $$;

create function public.account_set_status(p_member uuid, p_active boolean, p_reason text) returns uuid language plpgsql security definer set search_path = public as $$
declare a member_logins;
begin
  perform app.need('accounts.manage');
  if length(btrim(coalesce(p_reason, ''))) < 5 then perform app.fail('Enter the reason.'); end if;
  update member_logins set status = case when p_active then 'active' else 'suspended' end, session_epoch = session_epoch + 1 where member_id = p_member returning * into a;
  if a.member_id is null then perform app.fail('This member has no account.'); end if;
  if not p_active then perform app.end_sessions(a.user_id); end if;
  perform app.log(case when p_active then 'Account reactivated' else 'Account suspended' end,
    coalesce((select employee_id from member_service_details where member_id = p_member), p_member::text), jsonb_build_object('reason', btrim(p_reason)));
  return a.user_id;
end $$;

create function public.admin_accounts(p_q text default '', p_state text default '', p_page int default 1) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare out jsonb;
begin
  perform app.need('accounts.manage');
  with x as (
    select m.id, m.full_name, m.society_no, m.status, d.employee_id, a.last_login_at, a.temp_expires_at,
      case when a.member_id is null then 'none' when a.status = 'suspended' then 'suspended' when a.must_change and a.temp_expires_at < now() then 'expired'
           when a.must_change then 'first-sign-in' else 'active' end as state
    from members m left join member_service_details d on d.member_id = m.id left join member_logins a on a.member_id = m.id
    where p_q = '' or concat_ws(' ', m.full_name, m.society_no, d.employee_id) ilike '%' || p_q || '%'),
  f as (select * from x where p_state = '' or state = p_state)
  select jsonb_build_object(
    'total', (select count(*) from f),
    'counts', coalesce((select jsonb_object_agg(state, n) from (select state, count(*) n from x group by state) c), '{}'),
    'rows', coalesce((select jsonb_agg(jsonb_build_object('memberId', id, 'name', full_name, 'societyNo', society_no, 'membership', status, 'employeeId', employee_id,
      'state', state, 'lastLogin', last_login_at, 'expires', temp_expires_at) order by exact desc, society_no)
      from (select *, coalesce(employee_id = upper(btrim(p_q)), false) as exact from f order by exact desc, society_no limit 25 offset (greatest(p_page, 1) - 1) * 25) p), '[]'),
    'history', coalesce((select jsonb_agg(jsonb_build_object('at', at, 'action', action, 'target', target, 'by', coalesce((select display_name from user_profiles where id = actor), 'System')) order by at desc, id desc)
      from (select * from audit_logs where action like 'Account %' or action like 'Sign-in %' order by at desc, id desc limit 15) h), '[]')
  ) into out;
  return out;
end $$;
revoke execute on function public.account_register(uuid, uuid), public.account_reset(uuid, text), public.account_set_status(uuid, boolean, text), public.admin_accounts(text, text, int) from public, anon;
grant execute on function public.account_register(uuid, uuid), public.account_reset(uuid, text), public.account_set_status(uuid, boolean, text), public.admin_accounts(text, text, int) to authenticated;
revoke execute on function app.clean_employee_code() from public, anon, authenticated;
