-- Paliers de farm (CYR-149): collection debit unlocks paliers, the highest held palier slows
-- farm, and a player may store one chosen tag. Thresholds and factors stay closed to the API.

-- 1. The six paliers of a fresh install. Super administrateur edits them later; this lot does
--    not add or remove a row.
create table public.farm_paliers (
  id smallint primary key check (id between 1 and 6),
  threshold_coins_per_hour integer not null check (threshold_coins_per_hour > 0),
  factor numeric(4, 2) not null check (factor >= 0 and factor <= 1),
  name_fr text not null check (char_length(btrim(name_fr)) between 1 and 40),
  name_en text not null check (char_length(btrim(name_en)) between 1 and 40)
);

alter table public.farm_paliers enable row level security;
revoke all on public.farm_paliers from anon, authenticated;

insert into public.farm_paliers (id, threshold_coins_per_hour, factor, name_fr, name_en) values
  (1, 250, 0.95, 'Naturaliste', 'Naturalist'),
  (2, 550, 0.90, 'Zoologiste', 'Zoologist'),
  (3, 1000, 0.83, 'Écologue', 'Ecologist'),
  (4, 1600, 0.75, 'Vigie', 'Lookout'),
  (5, 2400, 0.66, 'Guide', 'Guide'),
  (6, 3300, 0.56, 'Biologiste', 'Biologist');

-- 2. Chosen tag of a Compte joueur. Null until the owner picks one. Deleted with the account.
create table public.player_palier_tags (
  user_id uuid primary key references auth.users (id) on delete cascade,
  palier_id smallint references public.farm_paliers (id)
);

alter table public.player_palier_tags enable row level security;
revoke all on public.player_palier_tags from anon, authenticated;

create or replace function private.start_player_palier_tag()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.player_palier_tags (user_id) values (new.id);
  return new;
end;
$$;

revoke all on function private.start_player_palier_tag()
  from public, anon, authenticated, service_role;

drop trigger if exists on_auth_user_created_palier_tag on auth.users;

create trigger on_auth_user_created_palier_tag
  after insert on auth.users
  for each row
  execute function private.start_player_palier_tag();

insert into public.player_palier_tags (user_id)
select id from auth.users
on conflict (user_id) do nothing;

-- 3. Collection debit: coins per hour at factor 1, one copy per species.
create function private.collection_debit_per_hour(p_user_id uuid)
returns numeric
language sql
stable
set search_path = ''
as $$
  select coalesce(
    (
      select sum(c.farm_rate_base)
      from public.user_cards uc
      inner join public.cards c on c.id = uc.card_id
      where uc.user_id = p_user_id
        and uc.quantity > 0
    ),
    0
  ) * 3600;
$$;

revoke execute on function private.collection_debit_per_hour(uuid)
  from public, anon, authenticated;

-- Highest held palier's factor, or 1 below the first threshold.
create function private.player_palier_factor(p_user_id uuid)
returns numeric
language sql
stable
set search_path = ''
as $$
  select coalesce(
    (
      select p.factor
      from public.farm_paliers p
      where p.threshold_coins_per_hour <= private.collection_debit_per_hour(p_user_id)
      order by p.threshold_coins_per_hour desc
      limit 1
    ),
    1
  );
$$;

revoke execute on function private.player_palier_factor(uuid)
  from public, anon, authenticated;

-- Clears a stored tag whose palier is no longer held. No fallback.
create function private.clear_unheld_palier_tags()
returns void
language sql
set search_path = ''
as $$
  update public.player_palier_tags t
  set palier_id = null
  where t.palier_id is not null
    and not exists (
      select 1
      from public.farm_paliers p
      where p.id = t.palier_id
        and private.collection_debit_per_hour(t.user_id) >= p.threshold_coins_per_hour
    );
$$;

revoke execute on function private.clear_unheld_palier_tags()
  from public, anon, authenticated;

-- 4. Farm credit applies the global multiplier and the current palier factor to the whole
--    lazy interval, capped at 3 hours.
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

-- 5. History of palier edits: ('farm_palier', '1', 'factor').
alter table public.admin_setting_changes
  drop constraint admin_setting_changes_scope_check;
alter table public.admin_setting_changes
  add constraint admin_setting_changes_scope_check
  check (scope in ('economy_config', 'booster_definition', 'site_settings', 'farm_palier'));

-- Neighbor rules of the whole table, after a write.
create function private.farm_paliers_are_valid()
returns boolean
language sql
stable
set search_path = ''
as $$
  select not exists (
    select 1
    from public.farm_paliers current
    join public.farm_paliers previous on previous.id = current.id - 1
    where current.threshold_coins_per_hour <= previous.threshold_coins_per_hour
       or current.factor > previous.factor
  );
$$;

revoke execute on function private.farm_paliers_are_valid()
  from public, anon, authenticated;

-- Sets one palier and records each changed field. Invalid values write nothing.
create function public.admin_set_farm_palier(
  p_id smallint,
  p_threshold integer,
  p_factor numeric,
  p_name_fr text,
  p_name_en text,
  p_author_id uuid,
  p_restored_from bigint default null
)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_old public.farm_paliers%rowtype;
  v_name_fr text := btrim(p_name_fr);
  v_name_en text := btrim(p_name_en);
  v_changes integer := 0;
begin
  if p_threshold is null or p_threshold <= 0 or p_threshold <> trunc(p_threshold) then
    raise exception 'out_of_range';
  end if;
  if p_factor is null or p_factor < 0 or p_factor > 1 then
    raise exception 'out_of_range';
  end if;
  if p_factor <> round(p_factor, 2) then
    raise exception 'too_precise';
  end if;
  if v_name_fr is null or char_length(v_name_fr) < 1 or char_length(v_name_fr) > 40 then
    raise exception 'out_of_range';
  end if;
  if v_name_en is null or char_length(v_name_en) < 1 or char_length(v_name_en) > 40 then
    raise exception 'out_of_range';
  end if;

  select * into v_old
  from public.farm_paliers
  where id = p_id
  for update;

  if not found then
    raise exception 'unknown_palier';
  end if;

  -- Lock the table so two retunes cannot cross neighbor rules.
  perform 1 from public.farm_paliers order by id for update;

  update public.farm_paliers
  set
    threshold_coins_per_hour = p_threshold,
    factor = p_factor,
    name_fr = v_name_fr,
    name_en = v_name_en
  where id = p_id;

  if not private.farm_paliers_are_valid() then
    raise exception 'out_of_range';
  end if;

  if v_old.threshold_coins_per_hour is distinct from p_threshold then
    insert into public.admin_setting_changes
      (scope, target, field, old_value, new_value, author_id, restored_from)
    values (
      'farm_palier', p_id::text, 'threshold_coins_per_hour',
      to_jsonb(v_old.threshold_coins_per_hour), to_jsonb(p_threshold),
      p_author_id, p_restored_from
    );
    v_changes := v_changes + 1;
  end if;

  if v_old.factor is distinct from p_factor then
    insert into public.admin_setting_changes
      (scope, target, field, old_value, new_value, author_id, restored_from)
    values (
      'farm_palier', p_id::text, 'factor',
      to_jsonb(trim_scale(v_old.factor)), to_jsonb(trim_scale(p_factor)),
      p_author_id, p_restored_from
    );
    v_changes := v_changes + 1;
  end if;

  if v_old.name_fr is distinct from v_name_fr then
    insert into public.admin_setting_changes
      (scope, target, field, old_value, new_value, author_id, restored_from)
    values (
      'farm_palier', p_id::text, 'name_fr',
      to_jsonb(v_old.name_fr), to_jsonb(v_name_fr),
      p_author_id, p_restored_from
    );
    v_changes := v_changes + 1;
  end if;

  if v_old.name_en is distinct from v_name_en then
    insert into public.admin_setting_changes
      (scope, target, field, old_value, new_value, author_id, restored_from)
    values (
      'farm_palier', p_id::text, 'name_en',
      to_jsonb(v_old.name_en), to_jsonb(v_name_en),
      p_author_id, p_restored_from
    );
    v_changes := v_changes + 1;
  end if;

  perform private.clear_unheld_palier_tags();

  return v_changes;
end;
$$;

revoke execute on function public.admin_set_farm_palier(smallint, integer, numeric, text, text, uuid, bigint)
  from public, anon, authenticated;
grant execute on function public.admin_set_farm_palier(smallint, integer, numeric, text, text, uuid, bigint)
  to service_role;
