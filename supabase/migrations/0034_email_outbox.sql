-- Email: a queue filled by the database and emptied by the web server. Messages are deliberately generic: they carry
-- no balance, amount, password or document. Nothing is queued until an administrator switches email on.
create table email_outbox (id bigint generated always as identity primary key, to_email text not null, kind text not null, subject text not null, body text not null,
  status text not null default 'Queued' check (status in ('Queued','Sending','Sent','Failed')), attempts int not null default 0, error text,
  created_at timestamptz not null default now(), claimed_at timestamptz, sent_at timestamptz);
create index on email_outbox (status, id);
alter table email_outbox enable row level security; revoke all on email_outbox from public, anon, authenticated;
insert into app_settings values ('email_enabled', 'false') on conflict do nothing;

create function app.mail_queue(p_to text, p_kind text, p_subject text, p_body text) returns void language plpgsql security definer set search_path = public as $$
declare a text := lower(btrim(coalesce(p_to, '')));
begin
  if (select value from app_settings where key = 'email_enabled') is distinct from 'true'::jsonb then return; end if;
  if a !~ '^[^@\s,;<>"]+@[^@\s,;<>"]+\.[a-z]{2,}$' or a ~ '\.(invalid|test|example)$' or length(a) > 120 then return; end if;
  insert into email_outbox(to_email, kind, subject, body) values (a, p_kind, p_subject, p_body);
end $$;
create function app.mail_on_notification() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.title = 'Your password was changed' then return null; end if; -- sent once, as a security notice
  perform app.mail_queue((select email from members where id = new.member_id), 'notification', 'You have a new notification',
    'There is a new notification in your member account. Sign in to the Society website to read it.');
  return null;
end $$;
create function app.mail_on_application() returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- Not on submission: anyone can type any address into the public form.
  if new.status is distinct from old.status then
    perform app.mail_queue(new.email, 'application', 'Your membership application: ' || new.status,
      'The status of your membership application ' || new.reference || ' is now: ' || new.status || '. Contact the Society office if you have questions.');
  end if;
  return null;
end $$;
create function app.mail_on_login() returns trigger language plpgsql security definer set search_path = public as $$
declare a text := (select email from members where id = new.member_id);
begin
  if tg_op = 'INSERT' then
    perform app.mail_queue(a, 'activation', 'Your online member account has been created',
      'An online account has been created for your membership. Collect your temporary password from the Society office, sign in and set your own password. No password is ever sent by email.');
  elsif new.password_changed_at is distinct from old.password_changed_at and new.password_changed_at is not null then
    perform app.mail_queue(a, 'security', 'Your password was changed', 'The password of your member account was changed. If you did not do this, contact the Society office at once.');
  elsif new.status is distinct from old.status then
    perform app.mail_queue(a, 'security', 'Your member account access changed', 'Your online account is now: ' || new.status || '. Contact the Society office if you have questions.');
  end if;
  return null;
end $$;
create trigger mail after insert on notifications for each row execute function app.mail_on_notification();
create trigger mail after update on membership_applications for each row execute function app.mail_on_application();
create trigger mail after insert or update on member_logins for each row execute function app.mail_on_login();

create function public.mail_claim(p_limit int default 20) returns jsonb language plpgsql security definer set search_path = public as $$
declare r jsonb;
begin
  with next as (select id from email_outbox where (status = 'Queued' or (status = 'Sending' and claimed_at < now() - interval '10 minutes')) and attempts < 5
      order by id limit least(greatest(p_limit, 1), 50) for update skip locked),
    taken as (update email_outbox o set status = 'Sending', claimed_at = now(), attempts = attempts + 1 from next where o.id = next.id returning o.id, o.to_email, o.subject, o.body)
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'to', to_email, 'subject', subject, 'body', body) order by id), '[]') into r from taken;
  return r;
end $$;
create function public.mail_done(p_id bigint, p_ok boolean, p_error text default '') returns void language sql security definer set search_path = public as
$$ update email_outbox set status = case when p_ok then 'Sent' when attempts >= 5 then 'Failed' else 'Queued' end, sent_at = case when p_ok then now() end,
     error = case when p_ok then null else left(p_error, 200) end where id = p_id and status = 'Sending' $$;
create function public.email_status() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform app.need('settings.manage');
  return jsonb_build_object('enabled', (select value = 'true'::jsonb from app_settings where key = 'email_enabled'),
    'queued', (select count(*) from email_outbox where status in ('Queued','Sending')), 'sent', (select count(*) from email_outbox where status = 'Sent'),
    'failed', (select count(*) from email_outbox where status = 'Failed'), 'lastError', (select error from email_outbox where error is not null order by id desc limit 1));
end $$;
create function public.email_set(p_enabled boolean) returns void language plpgsql security definer set search_path = public as $$
begin
  perform app.need('settings.manage');
  update app_settings set value = to_jsonb(p_enabled) where key = 'email_enabled';
  perform app.log('Email notifications changed', p_enabled::text);
end $$;
revoke execute on function app.mail_queue(text, text, text, text), app.mail_on_notification(), app.mail_on_application(), app.mail_on_login() from public, anon, authenticated;
revoke execute on function public.mail_claim(int), public.mail_done(bigint, boolean, text), public.email_status(), public.email_set(boolean) from public, anon, authenticated;
grant execute on function public.mail_claim(int), public.mail_done(bigint, boolean, text) to service_role;
grant execute on function public.email_status(), public.email_set(boolean) to authenticated;
