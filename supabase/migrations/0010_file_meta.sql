create function public.file_meta(p_id uuid) returns jsonb language sql stable security invoker set search_path = public as
$$ select jsonb_build_object('bucket', bucket, 'path', path, 'name', name, 'mime', mime) from files where id = p_id $$;
-- Public card verification discloses name, society number and status for one unguessable member id.
create function public.verify_card(p_member uuid) returns jsonb language sql stable security definer set search_path = public as
$$ select jsonb_build_object('name', full_name, 'societyNo', society_no, 'status', status) from members where id = p_member $$;
revoke execute on function public.file_meta(uuid), public.verify_card(uuid) from public;
grant execute on function public.file_meta(uuid), public.verify_card(uuid) to anon, authenticated;
create function public.import_raw(p_batch uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform app.need('imports.stage');
  return (select jsonb_build_object('kind', kind, 'rows', raw) from import_batches where id = p_batch and uploaded_by = auth.uid());
end $$;
revoke execute on function public.import_raw(uuid) from public, anon;
grant execute on function public.import_raw(uuid) to authenticated;
create function public.admin_export(p_kind text) returns jsonb language plpgsql security definer set search_path = public as $$
declare head jsonb; body jsonb;
begin
  perform app.need('reports');
  if p_kind = 'recovery' then
    head := '["Month","Society no","Demand (Rs)","Recovered (Rs)","Pending (Rs)"]';
    select jsonb_agg(jsonb_build_array(to_char(d.demand_month,'YYYY-MM'), m.society_no, d.total_paise / 100.0, r.paid / 100.0, greatest(d.total_paise - r.paid, 0) / 100.0) order by d.demand_month desc, m.society_no) into body
    from monthly_demands d join members m on m.id = d.member_id cross join lateral (select coalesce(sum(amount_paise),0) paid from recovery_transactions t where t.demand_id = d.id) r;
  elsif p_kind = 'requests' then
    head := '["Reference","Category","Submitted","Status"]';
    select jsonb_agg(jsonb_build_array(reference, category, created_at::date, status) order by created_at desc) into body from grievances;
  elsif p_kind = 'failed-imports' then
    head := '["File","Line","Society no","Problems"]';
    select jsonb_agg(jsonb_build_array(b.file_name, e.line, coalesce(r.raw->>'societyNo',''), e.message) order by b.created_at desc, e.line) into body
    from import_validation_errors e join import_batches b on b.id = e.batch_id left join import_records r on r.batch_id = e.batch_id and r.line = e.line;
  else perform app.fail('Unknown report.');
  end if;
  perform app.log('Exported report', p_kind);
  return jsonb_build_array(head) || coalesce(body, '[]');
end $$;
revoke execute on function public.admin_export(text) from public, anon;
grant execute on function public.admin_export(text) to authenticated;
create function public.admin_correspondence() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform app.need('correspondence');
  return coalesce((select jsonb_agg(z) from (select direction, reference, party, subject, on_date at from correspondence order by on_date desc, reference desc limit 200) z), '[]');
end $$;
revoke execute on function public.admin_correspondence() from public, anon;
grant execute on function public.admin_correspondence() to authenticated;
