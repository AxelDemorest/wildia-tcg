-- Every new Compte joueur receives 300 Pièces once at signup (≈ two standard boosters at 150).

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
  c_signup_bonus constant integer := 300;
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

  insert into public.currency_ledger (user_id, amount, type, metadata)
  values (new.id, c_signup_bonus, 'signup_bonus', '{}'::jsonb);

  return new;
end;
$$;