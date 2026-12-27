-- Password recovery for administrators. The identity provider issues, expires and consumes the link;
-- these two functions decide who may be sent one, limit requests and keep the record. Server only.

create function public.recovery_begin(p_email text, p_source text) returns boolean language plpgsql security definer set search_path = public as $$
declare mail text := lower(btrim(p_email)); who uuid; n int; s int;
begin
  delete from auth_throttle where window_start < now() - interval '15 minutes';
  insert into auth_throttle values ('recover:' || mail, 1, now()) on conflict (key) do update set attempts = auth_throttle.attempts + 1 returning attempts into n;
  insert into auth_throttle values ('recover-source:' || p_source, 1, now()) on conflict (key) do update set attempts = auth_throttle.attempts + 1 returning attempts into s;
  if n > 3 or s > 10 then return false; end if;
  select u.id into who from auth.users u where lower(u.email) = mail and mail not like '%@members.invalid'
    and exists (select 1 from user_roles x where x.user_id = u.id and x.role <> 'member');
  if who is null then return false; end if;
  perform app.log('Password recovery requested', who::text);
  return true;
end $$;

create function public.recovery_allowed(p_user uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from user_roles where user_id = p_user and role <> 'member') $$;

revoke execute on function public.recovery_begin(text, text), public.recovery_allowed(uuid) from public, anon, authenticated;
grant execute on function public.recovery_begin(text, text), public.recovery_allowed(uuid) to service_role;
