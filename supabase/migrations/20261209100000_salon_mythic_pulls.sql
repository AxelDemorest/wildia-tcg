-- CYR-109 — announce the mythic pulls of an opening in the salon.
--
-- Opening a booster with a salon locale writes, in the same transaction, one mythic_pull row per
-- distinct mythic card of the draw (pull_count = how many times it came out). Nobody else can
-- write such a row: the table has no write grant, and the only writer is private.open_booster_for,
-- which no API role executes. Without a locale nothing is announced.
--
-- The functions change signature, so the old ones are dropped: a leftover overload would make a
-- call ambiguous for PostgREST (PGRST203) and keep its old grants.

-- 1. How many times the card came out in the draw (always 1 for a text).
alter table public.salon_messages
  add column pull_count smallint not null default 1 check (pull_count >= 1),
  add check (kind = 'mythic_pull' or pull_count = 1);

-- 2. The shared opening, with the announcements. An unknown locale is refused before any debit.
drop function public.open_booster_shop_slot(bigint, integer);
drop function public.open_booster_pack(uuid, uuid);
drop function private.open_booster_for(uuid, uuid);

create function private.open_booster_for(p_user_id uuid, p_booster_id uuid, p_salon_locale text)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_booster public.booster_definitions%rowtype;
  v_balance numeric;
  v_sync jsonb;
  v_results jsonb := '[]'::jsonb;
  v_i integer;
  v_rarity public.card_rarity;
  v_card_id uuid;
  v_card_slug text;
  v_card_rarity public.card_rarity;
  v_draw_id uuid;
  v_roll_seed text;
  v_entry jsonb;
  v_name text;
  v_avatar text;
begin
  if p_salon_locale is not null and p_salon_locale not in ('fr', 'en') then
    raise exception 'invalid_locale';
  end if;

  select * into v_booster
  from public.booster_definitions
  where id = p_booster_id and is_active = true;

  if not found then
    raise exception 'booster not found';
  end if;

  v_sync := public.sync_user_economy(p_user_id);
  v_balance := (v_sync ->> 'balance')::numeric;

  if v_balance < v_booster.cost_coins then
    raise exception 'insufficient_balance';
  end if;

  v_roll_seed := encode(extensions.gen_random_bytes(16), 'hex');

  for v_i in 1..v_booster.slots loop
    v_rarity := public.pick_weighted_rarity(v_booster.rarity_weights);

    select c.id, c.slug, c.rarity
    into v_card_id, v_card_slug, v_card_rarity
    from public.cards c
    where c.rarity = v_rarity
    order by random()
    limit 1;

    if v_card_id is null then
      select c.id, c.slug, c.rarity
      into v_card_id, v_card_slug, v_card_rarity
      from public.cards c
      order by random()
      limit 1;
    end if;

    v_entry := jsonb_build_object(
      'card_id', v_card_id,
      'slug', v_card_slug,
      'rarity', v_card_rarity::text
    );
    v_results := v_results || jsonb_build_array(v_entry);
  end loop;

  insert into public.draw_logs (user_id, booster_id, results, roll_seed)
  values (p_user_id, v_booster.id, v_results, v_roll_seed)
  returning id into v_draw_id;

  insert into public.currency_ledger (user_id, amount, type, reference_id, metadata)
  values (
    p_user_id,
    -v_booster.cost_coins,
    'booster_purchase',
    v_draw_id,
    jsonb_build_object('booster_slug', v_booster.slug, 'roll_seed', v_roll_seed)
  );

  for v_entry in select * from jsonb_array_elements(v_results) loop
    perform public.grant_card(
      p_user_id,
      (v_entry ->> 'card_id')::uuid,
      1,
      'booster_open'
    );
  end loop;

  -- One announcement per distinct mythic card of the draw, with the number of times it came out.
  -- The identity is frozen here, like send_salon_message does for a text.
  if p_salon_locale is not null then
    select p.display_name, p.avatar_url into v_name, v_avatar
    from public.profiles p
    where p.id = p_user_id;

    insert into public.salon_messages (
      salon_locale, kind, author_id, author_display_name, author_avatar_url,
      card_id, card_slug, draw_id, pull_count
    )
    select
      p_salon_locale, 'mythic_pull', p_user_id, v_name, v_avatar,
      (r.value ->> 'card_id')::uuid, min(r.value ->> 'slug'), v_draw_id, count(*)
    from jsonb_array_elements(v_results) r
    where r.value ->> 'rarity' = 'mythic'
    group by (r.value ->> 'card_id')::uuid;
  end if;

  v_balance := public.user_currency_balance(p_user_id);

  return jsonb_build_object(
    'draw_id', v_draw_id,
    'balance', v_balance,
    'cost', v_booster.cost_coins,
    'cards', v_results,
    'roll_seed', v_roll_seed
  );
end;
$$;

revoke execute on function private.open_booster_for(uuid, uuid, text) from public, anon, authenticated;

-- 3. open_booster_pack: reserved to the server (20261119180000), as before.
create function public.open_booster_pack(
  p_booster_id uuid,
  p_user_id uuid default auth.uid(),
  p_salon_locale text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid;
begin
  v_uid := coalesce(p_user_id, auth.uid());
  if v_uid is null then
    raise exception 'not authenticated';
  end if;

  if auth.uid() is not null and auth.uid() <> v_uid then
    raise exception 'forbidden';
  end if;

  return private.open_booster_for(v_uid, p_booster_id, p_salon_locale);
end;
$$;

revoke execute on function public.open_booster_pack(uuid, uuid, text) from public, anon, authenticated;

-- 4. open_booster_shop_slot: as in 20261116231020, with the salon locale of the interface.
create function public.open_booster_shop_slot(
  p_window_index bigint,
  p_slot_index integer,
  p_salon_locale text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_booster_id uuid;
  v_opened_at timestamptz;
  v_result jsonb;
begin
  if v_uid is null then
    raise exception 'not authenticated';
  end if;

  if p_window_index is distinct from (select w.window_index from private.booster_shop_window() w)
  then
    raise exception 'window_closed';
  end if;

  select s.booster_id, s.opened_at
  into v_booster_id, v_opened_at
  from public.booster_shop_slots s
  where s.user_id = v_uid
    and s.window_index = p_window_index
    and s.slot_index = p_slot_index
  for update;

  if not found then
    raise exception 'slot_not_found';
  end if;

  if v_opened_at is not null then
    raise exception 'slot_exhausted';
  end if;

  -- FOR SHARE, not the KEY SHARE of the draw_logs foreign key: a deactivation or a price
  -- change waits for this opening, so the shared opening sees the definition checked here.
  perform 1
  from public.booster_definitions b
  where b.id = v_booster_id and b.is_active
  for share;

  if not found then
    raise exception 'booster_unavailable';
  end if;

  v_result := private.open_booster_for(v_uid, v_booster_id, p_salon_locale);

  update public.booster_shop_slots s
  set opened_at = now(), draw_id = (v_result ->> 'draw_id')::uuid
  where s.user_id = v_uid
    and s.window_index = p_window_index
    and s.slot_index = p_slot_index;

  return v_result;
end;
$$;

revoke execute on function public.open_booster_shop_slot(bigint, integer, text) from public, anon;
grant execute on function public.open_booster_shop_slot(bigint, integer, text) to authenticated;

-- 5. send_salon_message: the limit of 10 a minute counts the texts the player sent, not the
--    announcements of their openings.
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
    where m.author_id = v_uid and m.kind = 'text' and m.created_at > now() - interval '1 minute'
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

