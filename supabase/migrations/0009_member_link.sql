-- Links a phone-verified Supabase Auth user to the membership record with the same registered mobile.
create function public.link_member(p_society_no text, p_dob date) returns void language plpgsql security definer set search_path = public as $$
declare ph text; m members;
begin
  select right(regexp_replace(coalesce(phone,''), '\D', '', 'g'), 10) into ph from auth.users where id = auth.uid();
  select * into m from members where society_no = upper(trim(p_society_no)) and date_of_birth = p_dob and mobile = ph and status = 'Active';
  if m.id is null or length(coalesce(ph,'')) <> 10 or exists (select 1 from member_account_links where member_id = m.id or user_id = auth.uid())
     or exists (select 1 from user_roles where user_id = auth.uid()) then perform app.fail('The details could not be verified. Check them and try again.'); end if;
  insert into user_profiles(id, display_name) values (auth.uid(), m.full_name) on conflict (id) do nothing;
  insert into member_account_links(member_id, user_id) values (m.id, auth.uid());
  insert into user_roles(user_id, role) values (auth.uid(), 'member') on conflict do nothing;
  perform app.log('Member account activated', m.society_no);
end $$;
revoke execute on function public.link_member(text, date) from public, anon;
grant execute on function public.link_member(text, date) to authenticated;
