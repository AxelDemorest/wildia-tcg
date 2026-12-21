-- Slow collection: duplicates do not farm, farm stops after 3 h away, shop windows last
-- 20 min, and a player opens at most 10 boosters per calendar day (Europe/Paris).

-- 1. Farm: one copy per species, at most 3 hours of absence.
create or replace function public.sync_user_economy(p_user_id uuid default auth.uid())
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid;
  v_last timestamptz;
  v_now timestamptz := now();
  v_delta_seconds numeric;
  v_farm_seconds numeric;
  v_rate numeric;
  v_multiplier numeric;
  v_accrued numeric;
  v_balance numeric;
  c_offline_cap_seconds constant numeric := 3 * 3600;
begin
  v_uid := coalesce(p_user_id, auth.uid());
  if v_uid is null then
    raise exception 'not authenticated';
  end if;

  if auth.uid() is not null and auth.uid() <> v_uid then
    raise exception 'forbidden';
  end if;

  select last_economy_sync_at
  into v_last
  from public.profiles
  where id = v_uid
  for update;

  if not found then
    raise exception 'profile not found';
  end if;

  v_delta_seconds := greatest(0, extract(epoch from (v_now - v_last)));
  v_farm_seconds := least(v_delta_seconds, c_offline_cap_seconds);

  -- Extra copies of a species stay in the classeur but do not farm.
  select coalesce(
    (
      select sum(c.farm_rate_base)
      from public.user_cards uc
      inner join public.cards c on c.id = uc.card_id
      where uc.user_id = v_uid
        and uc.quantity > 0
    ),
    0
  )
  into v_rate;

  select coalesce(
    (select value from public.economy_config where key = 'farm_global_multiplier'),
    1
  )
  into v_multiplier;

  v_accrued := floor(v_rate * v_farm_seconds * v_multiplier);

  if v_accrued > 0 then
    insert into public.currency_ledger (user_id, amount, type, metadata)
    values (
      v_uid,
      v_accrued,
      'farm_accrual',
      jsonb_build_object(
        'delta_seconds', v_delta_seconds,
        'farm_seconds', v_farm_seconds,
        'farm_rate_per_sec', v_rate,
        'multiplier', v_multiplier
      )
    );
  end if;

  update public.profiles
  set
    last_economy_sync_at = v_now,
    updated_at = v_now
  where id = v_uid;

  select public.user_currency_balance(v_uid) into v_balance;

  return jsonb_build_object(
    'balance', v_balance,
    'accrued', v_accrued,
    'delta_seconds', v_delta_seconds
  );
end;
$$;

revoke all on function public.sync_user_economy(uuid) from public;
grant execute on function public.sync_user_economy(uuid) to authenticated;
grant execute on function public.sync_user_economy(uuid) to service_role;

-- 2. Fenêtre boutique: 20 minutes.
create or replace function private.booster_shop_window(
  out window_index bigint,
  out ends_at timestamptz
)
language sql
stable
set search_path = ''
as $$
  select w.idx, to_timestamp((w.idx + 1) * 1200)
  from (select floor(extract(epoch from now()) / 1200)::bigint as idx) w;
$$;

-- 3. Daily opening quota, counted on the Europe/Paris calendar day.
create or replace function private.opens_today(p_user_id uuid)
returns integer
language sql
stable
set search_path = ''
as $$
  select count(*)::integer
  from public.draw_logs d
  where d.user_id = p_user_id
    and (d.created_at at time zone 'Europe/Paris')::date
      = (now() at time zone 'Europe/Paris')::date;
$$;

revoke execute on function private.opens_today(uuid) from public, anon, authenticated;

-- Same body as 20261218180000, plus the daily quota after the farm sync.
create or replace function private.open_booster_for(p_user_id uuid, p_booster_id uuid, p_salon_locale text)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  c_referee_reward constant integer := 150;
  c_referrer_reward constant integer := 100;
  c_daily_open_limit constant integer := 10;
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
  v_referral_id uuid;
  v_referrer_id uuid;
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

  if private.opens_today(p_user_id) >= c_daily_open_limit then
    raise exception 'daily_open_limit';
  end if;

  if v_balance < v_booster.cost_coins then
    raise exception 'insufficient_balance';
  end if;

  v_roll_seed := encode(extensions.gen_random_bytes(16), 'hex');

  for v_i in 1..v_booster.slots loop
    v_rarity := public.pick_weighted_rarity(v_booster.rarity_weights);
    v_card_id := null;

    select c.id, c.slug, c.rarity
    into v_card_id, v_card_slug, v_card_rarity
    from public.cards c
    where c.rarity = v_rarity
      and c.obtainable
    order by random()
    limit 1;

    if v_card_id is null then
      select c.id, c.slug, c.rarity
      into v_card_id, v_card_slug, v_card_rarity
      from public.cards c
      where c.obtainable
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

  -- The Filleul's first opening settles their Parrainage, once. The Parrain's account is locked
  -- first, in the order of its deletion (auth.users, then the set null on referrals): locked only
  -- by their journal row's foreign key, after the Parrainage, it would deadlock with the deletion.
  -- A deletion committed meanwhile leaves the update below a null referrer_id: only the Filleul
  -- is paid.
  select r.referrer_id into v_referrer_id
  from public.referrals r
  where r.referee_id = p_user_id and r.rewarded_at is null;

  if v_referrer_id is not null then
    perform 1 from auth.users u where u.id = v_referrer_id for key share;
  end if;

  update public.referrals r
  set rewarded_at = now()
  where r.referee_id = p_user_id and r.rewarded_at is null
  returning r.id, r.referrer_id into v_referral_id, v_referrer_id;

  if found then
    insert into public.currency_ledger (user_id, amount, type, reference_id)
    values (p_user_id, c_referee_reward, 'referral_reward', v_referral_id);

    if v_referrer_id is not null then
      insert into public.currency_ledger (user_id, amount, type, reference_id)
      values (v_referrer_id, c_referrer_reward, 'referral_reward', v_referral_id);
    end if;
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

-- 4. The offre boutique also tells how many ouvertures remain today.
create or replace function public.get_booster_shop_offer()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_window_index bigint;
  v_ends_at timestamptz;
  v_slot_count integer;
  v_slot integer;
  v_booster_id uuid;
  v_slots jsonb;
  c_daily_open_limit constant integer := 10;
begin
  if v_uid is null then
    raise exception 'not authenticated';
  end if;

  select w.window_index, w.ends_at
  into v_window_index, v_ends_at
  from private.booster_shop_window() w;

  if not exists (
    select 1
    from public.booster_shop_slots s
    where s.user_id = v_uid and s.window_index = v_window_index
  ) then
    delete from public.booster_shop_slots s
    where s.user_id = v_uid and s.window_index < v_window_index;

    -- Rounded and bounded to 0..20 emplacements, whatever the config holds.
    v_slot_count := least(
      greatest(
        round(coalesce(
          (select c.value from public.economy_config c where c.key = 'booster_shop_slot_count'),
          6
        )),
        0
      ),
      20
    )::integer;

    for v_slot in 0 .. v_slot_count - 1 loop
      v_booster_id := private.pick_shop_booster();
      if v_booster_id is not null then
        insert into public.booster_shop_slots (user_id, window_index, slot_index, booster_id)
        values (v_uid, v_window_index, v_slot, v_booster_id)
        on conflict (user_id, window_index, slot_index) do nothing;
      end if;
    end loop;
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'slot_index', s.slot_index,
        'booster', jsonb_build_object(
          'id', b.id,
          'slug', b.slug,
          'cost_coins', b.cost_coins,
          'slots', b.slots
        ),
        'exhausted', s.opened_at is not null
      )
      order by s.slot_index
    ),
    '[]'::jsonb
  )
  into v_slots
  from public.booster_shop_slots s
  join public.booster_definitions b on b.id = s.booster_id
  where s.user_id = v_uid and s.window_index = v_window_index;

  return jsonb_build_object(
    'window_index', v_window_index,
    'ends_at', v_ends_at,
    'slots', v_slots,
    'openings_remaining', greatest(0, c_daily_open_limit - private.opens_today(v_uid))
  );
end;
$$;
