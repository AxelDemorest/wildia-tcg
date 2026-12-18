-- CYR-125 — the Parrainage rewards (ADR 0006): the Filleul's first successful Ouverture pays 150
-- coins to the Filleul and 100 to the Parrain, in the transaction of the opening.
--
-- The Parrainage is settled once: setting `rewarded_at` only where it is still null is the guard,
-- and the opening already locks the Filleul's profile row (sync_user_economy), so two openings of
-- one account wait for each other. An opening refused before its debit pays nothing; a reward that
-- cannot be written fails the opening. Each journal row points to the Parrainage (reference_id),
-- never to the other account, and has no metadata. A Parrain whose account was deleted is null in
-- the Parrainage (on delete set null): only the Filleul is paid. The Parrain's journal row is
-- written without locking their profile, on purpose: the journal is append-only, a balance its sum.

-- 1. The Parrain's counters read the Parrainages by referrer_id.
create index referrals_referrer_id_idx on public.referrals (referrer_id);

-- 2. The shared opening: body of 20261209100000, plus the settlement before the final balance.
create or replace function private.open_booster_for(p_user_id uuid, p_booster_id uuid, p_salon_locale text)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  c_referee_reward constant integer := 150;
  c_referrer_reward constant integer := 100;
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

-- 3. What the Parrainage tab shows its holder: as a Parrain, how many Filleuls still wait for
--    their first opening and how many were rewarded; as a Filleul, whether their own Parrainage
--    is pending or settled (null without one). Counters only: never an account of the other side.
create function public.get_referral_summary()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  return jsonb_build_object(
    'pending', (
      select count(*)
      from public.referrals r
      where r.referrer_id = auth.uid() and r.rewarded_at is null
    ),
    'rewarded', (
      select count(*)
      from public.referrals r
      where r.referrer_id = auth.uid() and r.rewarded_at is not null
    ),
    'referee_status', (
      select case when r.rewarded_at is null then 'pending' else 'settled' end
      from public.referrals r
      where r.referee_id = auth.uid()
    )
  );
end;
$$;

revoke execute on function public.get_referral_summary() from public, anon;
grant execute on function public.get_referral_summary() to authenticated;
