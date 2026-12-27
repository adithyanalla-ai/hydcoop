-- Hindi as a third language. Additive: no row is changed, and earlier versions of the site keep working.
alter table user_profiles drop constraint user_profiles_preferred_language_check;
alter table user_profiles add constraint user_profiles_preferred_language_check check (preferred_language in ('en','te','hi'));
alter table content_translations drop constraint content_translations_language_check;
alter table content_translations add constraint content_translations_language_check check (language in ('te','en','hi'));

create or replace function public.set_language(p_lang text) returns void language sql security definer set search_path = public as
$$ update user_profiles set preferred_language = case when p_lang in ('te','hi') then p_lang else 'en' end where id = auth.uid() $$;

-- Runs as the caller, so row level security decides which translations are visible.
create function public.content_hindi() returns jsonb language sql stable security invoker set search_path = public as
$$ select coalesce(jsonb_object_agg(t.content_id, jsonb_build_object('titleHi', t.title, 'bodyHi', t.body)), '{}') from content_translations t join content_items c on c.id = t.content_id where t.language = 'hi' $$;

-- Only a draft can be translated, so every translation passes the same approval as the English text.
create function public.content_translate(p_id uuid, p_lang text, p_title text, p_body text) returns void language plpgsql security definer set search_path = public as $$
begin
  perform app.need('content.edit');
  if p_lang <> 'hi' then perform app.fail('That language is edited with the item itself.'); end if;
  if not exists (select 1 from content_items where id = p_id and state = 'Draft') then perform app.fail('Save the item as a draft first.'); end if;
  if btrim(coalesce(p_title, '')) = '' then delete from content_translations where content_id = p_id and language = p_lang;
  else
    insert into content_translations(content_id, language, title, body, approved) values (p_id, p_lang, btrim(p_title), coalesce(p_body, ''), true)
      on conflict (content_id, language) do update set title = excluded.title, body = excluded.body;
  end if;
end $$;
revoke execute on function public.content_translate(uuid,text,text,text), public.content_hindi() from public, anon;
grant execute on function public.content_hindi() to anon, authenticated;
grant execute on function public.content_translate(uuid,text,text,text) to authenticated;
