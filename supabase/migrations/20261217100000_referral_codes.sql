-- CYR-123 — every Compte joueur gets an opaque, unique Code de parrainage when it is created.
-- The code is what a future Filleul types at sign-up (CYR-124); here it is only created and shown
-- to its holder. It is neither derived from the pseudo nor from the e-mail, and the player cannot
-- change it: the table is read-only for the API roles (the holder reads their own row).
--
-- The alphabet leaves out 0, 1, I and O, which are mistaken for each other when a code is read
-- aloud or retyped. A later lookup is `code = upper(btrim(input))`.

create table public.referral_codes (
  user_id uuid primary key references auth.users (id) on delete cascade,
  code text not null unique,
  created_at timestamptz not null default now()
);

alter table public.referral_codes enable row level security;

revoke all on public.referral_codes from anon;
revoke insert, update, delete, truncate on public.referral_codes from authenticated;

create policy "referral_codes_select_own"
  on public.referral_codes for select to authenticated
  using ((select auth.uid()) = user_id);

-- 8 characters of `23456789ABCDEFGHJKLMNPQRSTUVWXYZ` (32 symbols: a random byte maps to one
-- without bias, since 256 is a multiple of 32).
create or replace function private.new_referral_code()
returns text
language sql
volatile
set search_path = ''
as $$
  select string_agg(
    substr('23456789ABCDEFGHJKLMNPQRSTUVWXYZ', get_byte(random.bytes, position) % 32 + 1, 1),
    ''
    order by position
  )
  from (select extensions.gen_random_bytes(8) as bytes) random,
    generate_series(0, 7) as position;
$$;

-- Gives the account a code, drawing again when another account holds it already. Only the insert
-- sits in the subtransaction that catches the collision, so it cancels nothing else. Five tries: a
-- second collision is already improbable, and past the last one the error goes up rather than
-- leaving an account without code.
create or replace function private.assign_referral_code(p_user_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_try int;
  v_code text;
begin
  for v_try in 1..5 loop
    v_code := private.new_referral_code();
    begin
      insert into public.referral_codes (user_id, code) values (p_user_id, v_code);
      return;
    exception when unique_violation then
      if v_try = 5 then
        raise;
      end if;
    end;
  end loop;
end;
$$;

-- Gives a code to every account that has none; the accounts that have one keep it.
create or replace function private.backfill_referral_codes()
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_user_id uuid;
begin
  for v_user_id in
    select u.id
    from auth.users u
    where not exists (select 1 from public.referral_codes r where r.user_id = u.id)
  loop
    perform private.assign_referral_code(v_user_id);
  end loop;
end;
$$;

revoke execute on function private.new_referral_code() from public, anon, authenticated;
revoke execute on function private.assign_referral_code(uuid) from public, anon, authenticated;
revoke execute on function private.backfill_referral_codes() from public, anon, authenticated;

select private.backfill_referral_codes();

-- Every sign-up path creates its account through this trigger, the fallback without pseudo
-- included. The code is assigned after the profile block, outside its exception handler, so a
-- code collision is never taken for a pseudo one. Body of 20261211100000, plus that call.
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

  perform private.assign_referral_code(new.id);
  return new;
end;
$$;