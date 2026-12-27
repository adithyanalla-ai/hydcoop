-- Member statement: show when a transaction was recorded as well as its effective date.
-- Entries written before this migration on loans and recoveries have no recording time, and none is invented.
-- Adding the column first and the default second keeps existing rows empty.
alter table loan_transactions add column created_at timestamptz;
alter table loan_transactions alter column created_at set default now();
alter table recovery_transactions add column created_at timestamptz;
alter table recovery_transactions alter column created_at set default now();
alter function public.member_history(uuid, date, date) rename to member_history_claims;
alter function public.member_history_claims(uuid, date, date) set schema app;
revoke execute on function app.member_history_claims(uuid, date, date) from public, anon, authenticated;

create function public.member_history(p_member uuid default null, p_from date default null, p_to date default null) returns jsonb language sql stable security definer set search_path = public as $$
  -- The inner function decides whose rows these are.
  select coalesce(jsonb_agg(a.x || jsonb_build_object('recorded', (case split_part(a.x->>'id', '-', 1)
      when 'SAV' then (select created_at from ledger_entries where id = split_part(a.x->>'id', '-', 2)::bigint)
      when 'LRP' then (select created_at from loan_transactions where id = split_part(a.x->>'id', '-', 2)::bigint)
      when 'RCV' then (select created_at from recovery_transactions where id = split_part(a.x->>'id', '-', 2)::bigint)
      when 'VCH' then (select decided_at from vouchers where reference = a.x->>'id') end at time zone 'Asia/Kolkata')::date) order by a.n), '[]')
  from jsonb_array_elements(app.member_history_claims(p_member, p_from, p_to)) with ordinality a(x, n)
$$;
revoke execute on function public.member_history(uuid, date, date) from public, anon;
grant execute on function public.member_history(uuid, date, date) to authenticated;
