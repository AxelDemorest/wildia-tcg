-- CYR-108 — salon joueur: the public thread of the home page, one per interface locale.
--
-- Anyone reads it. Nobody writes to the table directly: a player sends a message through
-- send_salon_message, which takes the author from the session, freezes the display name and the
-- avatar of that day, and applies the limit of 10 messages a minute. The limit lives here only, so
-- a direct REST call cannot get around it.

-- 1. The table. A row is a text message or, from CYR-109, a mythic pull (a card and the draw it
--    came from). draw_id has no foreign key: the line stays when the draw log is purged.
create table public.salon_messages (
  id uuid primary key default gen_random_uuid(),
  salon_locale text not null check (salon_locale in ('fr', 'en')),
  kind text not null check (kind in ('text', 'mythic_pull')),
  author_id uuid not null references auth.users (id) on delete cascade,
  author_display_name text,
  author_avatar_url text,
  body text,
  card_id uuid references public.cards (id) on delete cascade,
  card_slug text,
  draw_id uuid,
  created_at timestamptz not null default now(),
  constraint salon_messages_text_has_body
    check (kind <> 'text' or body is not null),
  constraint salon_messages_body_length
    check (body is null or char_length(body) between 1 and 500),
  constraint salon_messages_pull_has_card
    check (kind <> 'mythic_pull' or (card_id is not null and card_slug is not null and draw_id is not null))
);

-- The thread of a locale, newest first; the author's own rows, newest first, serve the one-minute
-- count of the limit and the cascade of the author's deletion.
create index salon_messages_locale_created_at_idx
  on public.salon_messages (salon_locale, created_at desc);
create index salon_messages_created_at_idx on public.salon_messages (created_at);
create index salon_messages_author_created_at_idx on public.salon_messages (author_id, created_at);

-- 2. Public read, no direct write.
alter table public.salon_messages enable row level security;

revoke all on table public.salon_messages from anon, authenticated;
grant select on table public.salon_messages to anon, authenticated;

create policy "salon_messages_select_public"
  on public.salon_messages for select to anon, authenticated
  using (true);

-- 3. Realtime: new rows reach the open pages of the visitors (postgres_changes).
alter publication supabase_realtime add table public.salon_messages;

-- 4. Sending. The body is cleaned and checked like lib/chat/message-schema.ts does: the blanks
--    String.prototype.trim removes are removed, the length counts code points, and any control
--    character inside the message (line break and tab included) is refused.
--    Concurrent sends of one author wait for each other, so the limit cannot be passed by a burst.
create or replace function public.send_salon_message(p_body text, p_locale text)
returns public.salon_messages
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_body text;
  v_name text;
  v_avatar text;
  v_row public.salon_messages;
begin
  if v_uid is null then
    raise exception 'not authenticated';
  end if;

  if p_locale is distinct from 'fr' and p_locale is distinct from 'en' then
    raise exception 'invalid_locale';
  end if;

  v_body := regexp_replace(
    coalesce(p_body, ''),
    '^[\u0009-\u000d\u0020\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff]+|[\u0009-\u000d\u0020\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff]+$',
    '',
    'g'
  );

  if v_body = '' then
    raise exception 'empty';
  end if;
  if char_length(v_body) > 500 then
    raise exception 'too_long';
  end if;
  if v_body ~ '[\u0001-\u001f\u007f-\u009f]' then
    raise exception 'invalid_chars';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_uid::text, 0));

  if (
    select count(*)
    from public.salon_messages m
    where m.author_id = v_uid and m.created_at > now() - interval '1 minute'
  ) >= 10 then
    raise exception 'rate_limited';
  end if;

  select p.display_name, p.avatar_url into v_name, v_avatar
  from public.profiles p
  where p.id = v_uid;

  insert into public.salon_messages (salon_locale, kind, author_id, author_display_name, author_avatar_url, body)
  values (p_locale, 'text', v_uid, v_name, v_avatar, v_body)
  returning * into v_row;

  return v_row;
end;
$$;

revoke execute on function public.send_salon_message(text, text) from public, anon;
grant execute on function public.send_salon_message(text, text) to authenticated;
