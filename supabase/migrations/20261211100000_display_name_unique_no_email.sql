-- CYR-121 — the pseudo is chosen, never derived from the e-mail. handle_new_user used to fall
-- back on the e-mail's local part, which then showed on the public profile, the showcase, the
-- salon (frozen in salon_messages.author_display_name, readable by anon) and the mythic
-- announcements. A player without a pseudo now has a null display_name, shown as "Joueur".
--
-- The pseudo is unique on lower(btrim(display_name)), and "Joueur" / "Player" are reserved (they
-- are what a player without pseudo is called). Players write display_name through the Data API
-- (column grants unchanged), so the index and the CHECK are what refuse a duplicate (23505) or a
-- reserved name (23514).
--
-- Order matters: the existing profiles are cleaned first (e-mail-derived and reserved names, then
-- duplicates), the CHECK and the unique index come last, else they would refuse existing rows.
-- The helpers stay in `private` so they can be tested, and are not callable by the API.

-- The profiles are rewritten below: no sign-up may slip a row in between the cleanup and the
-- unique index.
lock table public.profiles in share row exclusive mode;

-- 1. Existing names taken from the e-mail (every provider) or reserved go back to null, and the
--    salon rows frozen with such an e-mail-derived name lose it too. A reserved name is public
--    already: its frozen rows stay.
create or replace function private.reset_email_derived_display_names()
returns void
language sql
set search_path = ''
as $$
  with derived as (
    select p.id
    from public.profiles p
    join auth.users u on u.id = p.id
    where p.display_name = btrim(left(btrim(split_part(u.email, '@', 1)), 40))
  ),
  rewritten as (
    update public.salon_messages m
    set author_display_name = null
    from auth.users u
    where u.id = m.author_id
      and m.kind in ('text', 'mythic_pull')
      and m.author_display_name = btrim(left(btrim(split_part(u.email, '@', 1)), 40))
  )
  update public.profiles p
  set display_name = null
  where p.id in (select id from derived)
    or lower(btrim(p.display_name)) in ('joueur', 'player');
$$;

-- 2. Case-insensitive duplicates: the oldest profile keeps the pseudo, the others go back to
--    null (their salon rows stay).
create or replace function private.dedupe_display_names()
returns void
language sql
set search_path = ''
as $$
  update public.profiles p
  set display_name = null
  from (
    select id,
      row_number() over (
        partition by lower(btrim(display_name)) order by created_at, id
      ) as rank
    from public.profiles
    where display_name is not null
  ) ranked
  where p.id = ranked.id and ranked.rank > 1;
$$;

revoke execute on function private.reset_email_derived_display_names()
  from public, anon, authenticated;
revoke execute on function private.dedupe_display_names()
  from public, anon, authenticated;

select private.reset_email_derived_display_names();
select private.dedupe_display_names();

alter table public.profiles
  add constraint profiles_display_name_not_reserved
  check (display_name is null or lower(btrim(display_name)) not in ('joueur', 'player'));

create unique index profiles_display_name_unique_idx
  on public.profiles (lower(btrim(display_name)));

-- 2b. A player who has a pseudo can change it but not clear it (null or blank, blank being refused
--    by the length CHECK already). Only the Data API roles are held to it: the cleanups above, the
--    sign-up and the service role still write null.
create or replace function private.require_display_name()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('authenticated', 'anon')
    and old.display_name is not null
    and new.display_name is null then
    raise exception 'display_name_required' using errcode = '23514';
  end if;
  return new;
end;
$$;

revoke execute on function private.require_display_name()
  from public, anon, authenticated;

create trigger profiles_display_name_required
  before update of display_name on public.profiles
  for each row execute function private.require_display_name();

-- 3. A signup never fails because of the pseudo: no pseudo, a reserved one, or one already taken
--    (a Google or Discord name, say) gives a profile without pseudo. Provider name and avatar
--    rules are those of 20261126120000, minus the e-mail fallback.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_provider text := new.raw_app_meta_data ->> 'provider';
  v_meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_name text := nullif(btrim(left(btrim(coalesce(
    case v_provider
      when 'google' then coalesce(
        nullif(btrim(v_meta ->> 'name'), ''),
        nullif(btrim(v_meta ->> 'full_name'), '')
      )
      when 'discord' then coalesce(
        nullif(btrim(v_meta -> 'custom_claims' ->> 'global_name'), ''),
        nullif(btrim(v_meta ->> 'full_name'), '')
      )
      else nullif(btrim(v_meta ->> 'display_name'), '')
    end,
    ''
  )), 40)), '');
  v_locale text := v_meta ->> 'locale';
  v_avatar text := case
    when v_provider in ('google', 'discord')
      then coalesce(nullif(btrim(v_meta ->> 'picture'), ''), nullif(btrim(v_meta ->> 'avatar_url'), ''))
  end;
begin
  if v_avatar is null
    or v_avatar !~ '^https://'
    or v_avatar like 'https://cdn.discordapp.com/embed/avatars/%' then
    v_avatar := null;
  end if;

  begin
    insert into public.profiles (id, display_name, avatar_url, locale)
    values (
      new.id,
      v_name,
      v_avatar,
      case when v_locale in ('fr', 'en') then v_locale else 'fr' end
    );
  exception when unique_violation or check_violation then
    insert into public.profiles (id, display_name, avatar_url, locale)
    values (
      new.id,
      null,
      v_avatar,
      case when v_locale in ('fr', 'en') then v_locale else 'fr' end
    );
  end;
  return new;
end;
$$;

-- 4. The sign-up asks, before creating the account, whether a pseudo is taken, to answer with a
--    clear message. The unconfirmed account of the same address does not count: the server
--    deletes it right after (delete_unconfirmed_account). Same account rule as that function:
--    Supabase Auth keeps the e-mail in lower case. Server only: it tells which pseudos exist.
create or replace function public.display_name_taken(p_name text, p_email text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    join auth.users u on u.id = p.id
    where lower(btrim(p.display_name)) = lower(btrim(p_name))
      and not (u.email = lower(btrim(p_email)) and u.email_confirmed_at is null)
  );
$$;

revoke execute on function public.display_name_taken(text, text)
  from public, anon, authenticated;
grant execute on function public.display_name_taken(text, text)
  to service_role;
