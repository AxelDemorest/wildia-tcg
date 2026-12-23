-- Farm keeps accruing for up to 4 hours away, then stops until the next visit.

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
  v_palier_factor numeric;
  v_accrued numeric;
  v_balance numeric;
  c_offline_cap_seconds constant numeric := 4 * 3600;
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

  v_palier_factor := private.player_palier_factor(v_uid);

  v_accrued := floor(v_rate * v_farm_seconds * v_multiplier * v_palier_factor);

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
        'multiplier', v_multiplier,
        'palier_factor', v_palier_factor
      )
    );
  end if;

  update public.profiles
  set
    last_economy_sync_at = v_now,
    updated_at = v_now
  where id = v_uid;

  -- A binder change is visible at the next economy read; drop a tag the debit no longer holds.
  update public.player_palier_tags
  set palier_id = null
  where user_id = v_uid
    and palier_id is not null
    and not exists (
      select 1
      from public.farm_paliers p
      where p.id = player_palier_tags.palier_id
        and (v_rate * 3600) >= p.threshold_coins_per_hour
    );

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
