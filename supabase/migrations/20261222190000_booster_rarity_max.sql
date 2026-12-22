-- Chances apply to the rarity (then a uniform card of that rarity). Optional rarity_max
-- ceilings how many cards of that rarity a booster can hold.

alter table public.booster_definitions
  add column rarity_max jsonb not null default '{}'::jsonb;

alter table public.booster_definitions
  add constraint booster_definitions_rarity_max_object
  check (jsonb_typeof(rarity_max) = 'object');

-- Remaining weights for one slot: a rarity at its ceiling is zeroed. If that leaves no
-- positive weight, the original table is returned so the pack can still fill.
create function private.rarity_weights_remaining(p_weights jsonb, p_drawn jsonb, p_max jsonb)
returns jsonb
language plpgsql
immutable
set search_path = ''
as $$
declare
  c_rarities constant text[] := array['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic'];
  v_key text;
  v_out jsonb := coalesce(p_weights, '{}'::jsonb);
  v_drawn integer;
  v_max integer;
  v_any boolean := false;
begin
  foreach v_key in array c_rarities loop
    if coalesce(p_max, '{}'::jsonb) ? v_key then
      v_max := (p_max ->> v_key)::integer;
      v_drawn := coalesce((p_drawn ->> v_key)::integer, 0);
      if v_drawn >= v_max then
        v_out := v_out || jsonb_build_object(v_key, 0);
      end if;
    end if;
  end loop;

  foreach v_key in array c_rarities loop
    if coalesce((v_out ->> v_key)::numeric, 0) > 0 then
      v_any := true;
      exit;
    end if;
  end loop;

  if not v_any then
    return coalesce(p_weights, '{}'::jsonb);
  end if;
  return v_out;
end;
$$;

revoke execute on function private.rarity_weights_remaining(jsonb, jsonb, jsonb)
  from public, anon, authenticated;

-- One rarity per slot, using remaining weights so a ceiling is honoured when another
-- rarity can still be drawn.
create function private.pick_booster_rarities(p_weights jsonb, p_max jsonb, p_slots integer)
returns public.card_rarity[]
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_drawn jsonb := '{}'::jsonb;
  v_result public.card_rarity[] := array[]::public.card_rarity[];
  v_i integer;
  v_rarity public.card_rarity;
  v_count integer;
begin
  for v_i in 1..p_slots loop
    v_rarity := public.pick_weighted_rarity(
      private.rarity_weights_remaining(p_weights, v_drawn, p_max)
    );
    v_result := v_result || v_rarity;
    v_count := coalesce((v_drawn ->> v_rarity::text)::integer, 0) + 1;
    v_drawn := v_drawn || jsonb_build_object(v_rarity::text, v_count);
  end loop;
  return v_result;
end;
$$;

revoke execute on function private.pick_booster_rarities(jsonb, jsonb, integer)
  from public, anon, authenticated;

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
  v_rarities public.card_rarity[];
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
  v_rarities := private.pick_booster_rarities(
    v_booster.rarity_weights,
    v_booster.rarity_max,
    v_booster.slots
  );

  for v_i in 1..array_length(v_rarities, 1) loop
    v_rarity := v_rarities[v_i];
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

create or replace function public.admin_set_booster_definition(
  p_slug text,
  p_changes jsonb,
  p_author_id uuid,
  p_restored_from bigint default null
)
returns bigint
language plpgsql
security invoker
set search_path = ''
as $$
declare
  c_rarities constant text[] := array['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic'];
  v_old public.booster_definitions%rowtype;
  v_new public.booster_definitions%rowtype;
  v_rarity text;
  v_chance numeric;
  v_max_raw jsonb;
  v_field text;
  v_before jsonb;
  v_after jsonb;
  v_change_id bigint;
  v_unlimited boolean := false;
  v_max_sum integer := 0;
begin
  lock table public.booster_definitions in share row exclusive mode;

  select b.* into v_old
  from public.booster_definitions b
  where b.slug = p_slug;

  if not found then
    raise exception 'unknown_booster';
  end if;

  v_new := v_old;
  v_new.cost_coins := coalesce((p_changes ->> 'cost_coins')::numeric, v_old.cost_coins);
  v_new.slots := coalesce((p_changes ->> 'slots')::integer, v_old.slots);
  v_new.shop_weight := coalesce((p_changes ->> 'shop_weight')::numeric, v_old.shop_weight);
  v_new.is_active := coalesce((p_changes ->> 'is_active')::boolean, v_old.is_active);
  foreach v_rarity in array c_rarities loop
    v_chance := (p_changes -> 'rarity_weights' ->> v_rarity)::numeric;
    if v_chance <> coalesce((v_old.rarity_weights ->> v_rarity)::numeric, 0) then
      v_new.rarity_weights := v_new.rarity_weights || jsonb_build_object(v_rarity, v_chance);
    end if;
  end loop;

  foreach v_rarity in array c_rarities loop
    if (p_changes -> 'rarity_max') ? v_rarity then
      v_max_raw := p_changes -> 'rarity_max' -> v_rarity;
      if jsonb_typeof(v_max_raw) = 'null' then
        v_new.rarity_max := v_new.rarity_max - v_rarity;
      else
        v_new.rarity_max := v_new.rarity_max || jsonb_build_object(v_rarity, (v_max_raw #>> '{}')::integer);
      end if;
    end if;
  end loop;

  update public.booster_definitions b
  set
    cost_coins = v_new.cost_coins,
    slots = v_new.slots,
    shop_weight = v_new.shop_weight,
    is_active = v_new.is_active,
    rarity_weights = v_new.rarity_weights,
    rarity_max = v_new.rarity_max,
    updated_at = now()
  where b.id = v_old.id
    and (b.cost_coins, b.slots, b.shop_weight, b.is_active, b.rarity_weights, b.rarity_max)
      is distinct from
      (v_new.cost_coins, v_new.slots, v_new.shop_weight, v_new.is_active, v_new.rarity_weights, v_new.rarity_max);

  if not found then
    return null;
  end if;

  if not exists (
    select 1 from public.booster_definitions b where b.is_active and b.shop_weight > 0
  ) then
    raise exception 'no_available_booster';
  end if;

  if not exists (
    select 1
    from unnest(c_rarities) as r (rarity)
    where (v_new.rarity_weights ->> r.rarity)::numeric > 0
  ) then
    raise exception 'no_positive_chance';
  end if;

  foreach v_rarity in array c_rarities loop
    if coalesce((v_new.rarity_weights ->> v_rarity)::numeric, 0) <= 0 then
      continue;
    end if;
    if not (v_new.rarity_max ? v_rarity) then
      v_unlimited := true;
    else
      v_max_sum := v_max_sum + (v_new.rarity_max ->> v_rarity)::integer;
    end if;
  end loop;

  if not v_unlimited and v_max_sum < v_new.slots then
    raise exception 'rarity_max_too_low';
  end if;

  for v_field, v_before, v_after in
    select c.field, c.before, c.after
    from (
      values
        (0, 'cost_coins', to_jsonb(trim_scale(v_old.cost_coins)),
          to_jsonb(trim_scale(v_new.cost_coins))),
        (1, 'slots', to_jsonb(v_old.slots), to_jsonb(v_new.slots)),
        (2, 'shop_weight', to_jsonb(trim_scale(v_old.shop_weight)),
          to_jsonb(trim_scale(v_new.shop_weight))),
        (3, 'is_active', to_jsonb(v_old.is_active), to_jsonb(v_new.is_active))
      union all
      select 3 + r.position, 'rarity_weights.' || r.rarity,
        coalesce(v_old.rarity_weights -> r.rarity, '0'),
        coalesce(v_new.rarity_weights -> r.rarity, '0')
      from unnest(c_rarities) with ordinality as r (rarity, position)
      union all
      select 9 + r.position, 'rarity_max.' || r.rarity,
        coalesce(v_old.rarity_max -> r.rarity, 'null'::jsonb),
        coalesce(v_new.rarity_max -> r.rarity, 'null'::jsonb)
      from unnest(c_rarities) with ordinality as r (rarity, position)
    ) as c (position, field, before, after)
    where c.before <> c.after
    order by c.position
  loop
    insert into public.admin_setting_changes
      (scope, target, field, old_value, new_value, author_id, restored_from)
    values ('booster_definition', p_slug, v_field, v_before, v_after, p_author_id, p_restored_from)
    returning id into v_change_id;
  end loop;

  return v_change_id;
end;
$$;

revoke execute on function public.admin_set_booster_definition(text, jsonb, uuid, bigint)
  from public, anon, authenticated;
grant execute on function public.admin_set_booster_definition(text, jsonb, uuid, bigint)
  to service_role;
