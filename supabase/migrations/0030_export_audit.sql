-- Officers' downloads of the books are recorded, as the other report exports already are.
create function public.export_note(p_what text, p_rows int) returns void language plpgsql security definer set search_path = public as $$
begin
  if not app.is_admin() then raise exception 'Administrator sign-in required.' using errcode = '42501'; end if;
  perform app.log('Exported report', left(p_what, 60), jsonb_build_object('rows', p_rows));
end $$;
revoke execute on function public.export_note(text, int) from public, anon;
grant execute on function public.export_note(text, int) to authenticated;
