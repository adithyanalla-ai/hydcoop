-- Homepage media: an authorised photograph library, and a switch between photographs, the official video and a poster.
-- Additive: no existing row is changed or deleted.

create table home_media (
  id uuid primary key default gen_random_uuid(), file_id uuid not null unique references files, original_id uuid references files,
  alt text not null, width int not null check (width > 0), height int not null check (height > 0), sort_order int not null default 0,
  shown boolean not null default false, sensitive boolean not null default false,
  focal_x int not null default 50 check (focal_x between 0 and 100), focal_y int not null default 40 check (focal_y between 0 and 100),
  added_by uuid not null references user_profiles, added_at timestamptz not null default now(), approved_by uuid references user_profiles, approved_at timestamptz,
  check (not shown or not sensitive or approved_by is not null));
alter table home_media enable row level security;
revoke all on home_media from anon, authenticated;
insert into app_settings values ('home_media', '{"mode":"photos","mp4":"","webm":"","poster":""}') on conflict do nothing;

-- What the public homepage may know: the mode and the photographs an officer has chosen to show.
create function public.home_media() returns jsonb language sql stable security definer set search_path = public as $$
  select (select value from app_settings where key = 'home_media') || jsonb_build_object('photos', coalesce(
    (select jsonb_agg(jsonb_build_object('id', id, 'fileId', file_id, 'alt', alt, 'width', width, 'height', height, 'x', focal_x, 'y', focal_y) order by sort_order, added_at)
     from home_media where shown), '[]')) $$;

create function public.home_media_admin() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not (app.has_perm('content.edit') or app.has_perm('content.publish')) then raise exception 'Not allowed.' using errcode = '42501'; end if;
  return (select value from app_settings where key = 'home_media') || jsonb_build_object('photos', coalesce(
    (select jsonb_agg(jsonb_build_object('id', id, 'fileId', file_id, 'alt', alt, 'width', width, 'height', height, 'x', focal_x, 'y', focal_y,
       'order', sort_order, 'shown', shown, 'sensitive', sensitive, 'approved', approved_by is not null) order by sort_order, added_at) from home_media), '[]'));
end $$;

create function public.home_media_add(p_file uuid, p_original uuid, p_alt text, p_width int, p_height int, p_sensitive boolean) returns void language plpgsql security definer set search_path = public as $$
declare v uuid;
begin
  perform app.need('content.edit');
  if btrim(coalesce(p_alt, '')) = '' then perform app.fail('Describe the photograph.'); end if;
  if (select count(*) from files where id in (p_file, p_original) and bucket = 'public-content' and uploaded_by = auth.uid() and not is_public) <> 2 then perform app.fail('Upload the photograph again.'); end if;
  insert into home_media(file_id, original_id, alt, width, height, sensitive, added_by, sort_order)
    values (p_file, p_original, left(btrim(p_alt), 150), p_width, p_height, coalesce(p_sensitive, false), auth.uid(), (select coalesce(max(sort_order), 0) + 1 from home_media))
    returning id into v;
  perform app.log('home_media.added', v::text);
end $$;

create function public.home_media_update(p_id uuid, p_alt text, p_order int, p_x int, p_y int, p_sensitive boolean, p_shown boolean, p_approve boolean) returns void language plpgsql security definer set search_path = public as $$
declare m home_media; ok boolean;
begin
  perform app.need('content.publish');
  select * into m from home_media where id = p_id for update;
  if not found then perform app.fail('Photograph not found.'); end if;
  -- Approval of a sensitive photograph is given once, deliberately, and lapses if the mark is removed.
  ok := p_sensitive and (m.approved_by is not null or coalesce(p_approve, false));
  if p_shown and p_sensitive and not ok then perform app.fail('A sensitive photograph needs your explicit approval before it is shown.'); end if;
  update home_media set alt = coalesce(nullif(left(btrim(p_alt), 150), ''), alt), sort_order = p_order, focal_x = p_x, focal_y = p_y, sensitive = p_sensitive, shown = p_shown,
    approved_by = case when ok then coalesce(m.approved_by, auth.uid()) end, approved_at = case when ok then coalesce(m.approved_at, now()) end where id = p_id;
  update files set is_public = p_shown where id = m.file_id;
  perform app.log(case when p_shown then 'home_media.shown' else 'home_media.hidden' end, p_id::text);
end $$;

create function public.home_media_config(p_mode text, p_mp4 text, p_webm text, p_poster text) returns void language plpgsql security definer set search_path = public as $$
declare u text;
begin
  perform app.need('content.publish');
  if p_mode not in ('photos','video','poster') then perform app.fail('Choose a mode.'); end if;
  foreach u in array array[p_mp4, p_webm, p_poster] loop
    if coalesce(u, '') <> '' and u !~ '^(/[^/\\]|https://)[^\s"<>]*$' then perform app.fail('Use an https address or a path on this site.'); end if;
  end loop;
  if p_mode = 'video' and coalesce(p_mp4, '') = '' and coalesce(p_webm, '') = '' then perform app.fail('Add the video address before choosing video.'); end if;
  update app_settings set value = jsonb_build_object('mode', p_mode, 'mp4', coalesce(p_mp4, ''), 'webm', coalesce(p_webm, ''), 'poster', coalesce(p_poster, '')) where key = 'home_media';
  perform app.log('home_media.config', 'home_media', jsonb_build_object('mode', p_mode));
end $$;

do $$ declare f text; begin
  foreach f in array array['home_media_admin()','home_media_add(uuid,uuid,text,int,int,boolean)','home_media_update(uuid,text,int,int,int,boolean,boolean,boolean)','home_media_config(text,text,text,text)'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
revoke execute on function public.home_media() from public;
grant execute on function public.home_media() to anon, authenticated;
