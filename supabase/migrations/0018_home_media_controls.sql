-- Homepage media: adjustable time per photograph, and no photograph added twice.
-- No row is changed or deleted. The two replaced functions accept the old arguments, so the earlier site keeps working.

alter table home_media add column sha256 text;
create unique index home_media_sha256 on home_media (sha256) where sha256 is not null;

create or replace function public.home_media_admin() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not (app.has_perm('content.edit') or app.has_perm('content.publish')) then raise exception 'Not allowed.' using errcode = '42501'; end if;
  return (select value from app_settings where key = 'home_media') || jsonb_build_object('photos', coalesce(
    (select jsonb_agg(jsonb_build_object('id', id, 'fileId', file_id, 'alt', alt, 'width', width, 'height', height, 'x', focal_x, 'y', focal_y,
       'order', sort_order, 'shown', shown, 'sensitive', sensitive, 'approved', approved_by is not null, 'sha', sha256) order by sort_order, added_at) from home_media), '[]'));
end $$;

drop function public.home_media_add(uuid, uuid, text, int, int, boolean);
create function public.home_media_add(p_file uuid, p_original uuid, p_alt text, p_width int, p_height int, p_sensitive boolean, p_sha text default null) returns void language plpgsql security definer set search_path = public as $$
declare v uuid;
begin
  perform app.need('content.edit');
  if btrim(coalesce(p_alt, '')) = '' then perform app.fail('Describe the photograph.'); end if;
  if (select count(*) from files where id in (p_file, p_original) and bucket = 'public-content' and uploaded_by = auth.uid() and not is_public) <> 2 then perform app.fail('Upload the photograph again.'); end if;
  if exists (select 1 from home_media where sha256 = p_sha) then perform app.fail('This photograph is already in the library.'); end if;
  insert into home_media(file_id, original_id, alt, width, height, sensitive, added_by, sort_order, sha256)
    values (p_file, p_original, left(btrim(p_alt), 150), p_width, p_height, coalesce(p_sensitive, false), auth.uid(), (select coalesce(max(sort_order), 0) + 1 from home_media), p_sha)
    returning id into v;
  perform app.log('home_media.added', v::text);
end $$;

drop function public.home_media_config(text, text, text, text);
create function public.home_media_config(p_mode text, p_mp4 text, p_webm text, p_poster text, p_seconds int default null) returns void language plpgsql security definer set search_path = public as $$
declare u text;
begin
  perform app.need('content.publish');
  if p_mode not in ('photos','video','poster') then perform app.fail('Choose a mode.'); end if;
  foreach u in array array[p_mp4, p_webm, p_poster] loop
    if coalesce(u, '') <> '' and u !~ '^(/[^/\\]|https://)[^\s"<>]*$' then perform app.fail('Use an https address or a path on this site.'); end if;
  end loop;
  if p_mode = 'video' and coalesce(p_mp4, '') = '' and coalesce(p_webm, '') = '' then perform app.fail('Add the video address before choosing video.'); end if;
  if p_seconds not between 3 and 15 then perform app.fail('Choose 3 to 15 seconds per photograph.'); end if;
  update app_settings set value = value || jsonb_build_object('mode', p_mode, 'mp4', coalesce(p_mp4, ''), 'webm', coalesce(p_webm, ''), 'poster', coalesce(p_poster, ''))
    || case when p_seconds is null then '{}'::jsonb else jsonb_build_object('seconds', p_seconds) end where key = 'home_media';
  perform app.log('home_media.config', 'home_media', jsonb_build_object('mode', p_mode, 'seconds', p_seconds));
end $$;

revoke execute on function public.home_media_add(uuid,uuid,text,int,int,boolean,text), public.home_media_config(text,text,text,text,int) from public, anon;
grant execute on function public.home_media_add(uuid,uuid,text,int,int,boolean,text), public.home_media_config(text,text,text,text,int) to authenticated;
