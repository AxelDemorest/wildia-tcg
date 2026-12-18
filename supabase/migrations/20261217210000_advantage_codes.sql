-- Code avantage: a code the super administrateur creates, which a player activates from
-- their profile or at sign-up. The advantage is either a number of Pièces or one or more
-- Cartes, never both. Usage is single (one activation in total) or per player (one activation
-- per Compte joueur). Distinct from the Code de parrainage.
--
-- The tables are server-only: RLS on, no policy, no grant to the API roles. Players learn the
-- outcome from the action, and a coin grant only as an advantage_code row of their own journal
-- (metadata empty: no author, no code). Cards land in the classeur through grant_card.

create table public.advantage_codes (
  id uuid primary key default gen_random_uuid(),
  -- Stored normalized: trimmed, upper case, 3 to 32 of A-Z, 0-9 and hyphen, not starting or
  -- ending with a hyphen. A later lookup is `code = upper(btrim(input))`.
  code text not null unique,
  usage text not null check (usage in ('single', 'per_player')),
  reward_kind text not null check (reward_kind in ('coins', 'cards')),
  coin_amount numeric(14, 4),
  active boolean not null default true,
  -- Set when a single-use code is activated, and kept when that account is later deleted, so
  -- deleting the account does not hand the code to someone else. Cleared only when the account
  -- that activated it had never confirmed its address (see the trigger below).
  consumed_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint advantage_codes_coins check (
    (reward_kind = 'coins' and coin_amount is not null
      and coin_amount = trunc(coin_amount)
      and coin_amount >= 1 and coin_amount <= 9999999999)
    or (reward_kind = 'cards' and coin_amount is null)
  ),
  constraint advantage_codes_code_shape check (
    code ~ '^[A-Z0-9][A-Z0-9-]{1,30}[A-Z0-9]$'
  )
);

create index advantage_codes_created_by_idx on public.advantage_codes (created_by);

create table public.advantage_code_cards (
  advantage_code_id uuid not null references public.advantage_codes (id) on delete cascade,
  card_id uuid not null references public.cards (id) on delete restrict,
  quantity integer not null check (quantity >= 1 and quantity <= 99),
  primary key (advantage_code_id, card_id)
);

create index advantage_code_cards_card_id_idx on public.advantage_code_cards (card_id);

create table public.advantage_code_redemptions (
  id uuid primary key default gen_random_uuid(),
  advantage_code_id uuid not null references public.advantage_codes (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (advantage_code_id, user_id)
);

create index advantage_code_redemptions_user_id_idx
  on public.advantage_code_redemptions (user_id);

alter table public.advantage_codes enable row level security;
alter table public.advantage_code_cards enable row level security;
alter table public.advantage_code_redemptions enable row level security;

revoke all on public.advantage_codes from anon, authenticated;
revoke all on public.advantage_code_cards from anon, authenticated;
revoke all on public.advantage_code_redemptions from anon, authenticated;

-- Activates `p_code` for `p_user_id` and grants the advantage, in one transaction. Status:
-- granted (with `coins` or `cards`, the other null), unknown, inactive, exhausted (a single-use
-- code already activated), already_redeemed (this account already activated it). A missing
-- profile answers unknown: nothing is written. The code row is locked, so two activations of a
-- single-use code cannot both pass.
create function private.redeem_advantage_code(p_user_id uuid, p_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code text := upper(btrim(coalesce(p_code, '')));
  v_row record;
  v_redemption_id uuid;
  v_card record;
  v_copies integer := 0;
begin
  if v_code = '' then
    return jsonb_build_object('status', 'unknown');
  end if;

  select * into v_row
  from public.advantage_codes
  where code = v_code
  for update;

  if not found then
    return jsonb_build_object('status', 'unknown');
  end if;

  if not v_row.active then
    return jsonb_build_object('status', 'inactive');
  end if;

  if v_row.usage = 'single' and v_row.consumed_at is not null then
    return jsonb_build_object('status', 'exhausted');
  end if;

  if exists (
    select 1 from public.advantage_code_redemptions r
    where r.advantage_code_id = v_row.id and r.user_id = p_user_id
  ) then
    return jsonb_build_object('status', 'already_redeemed');
  end if;

  if not exists (select 1 from public.profiles p where p.id = p_user_id) then
    return jsonb_build_object('status', 'unknown');
  end if;

  if v_row.reward_kind = 'cards' and not exists (
    select 1 from public.advantage_code_cards c where c.advantage_code_id = v_row.id
  ) then
    return jsonb_build_object('status', 'unknown');
  end if;

  begin
    insert into public.advantage_code_redemptions (advantage_code_id, user_id)
    values (v_row.id, p_user_id)
    returning id into v_redemption_id;
  exception
    when unique_violation then
      return jsonb_build_object('status', 'already_redeemed');
  end;

  if v_row.usage = 'single' then
    update public.advantage_codes
    set consumed_at = now()
    where id = v_row.id;
  end if;

  if v_row.reward_kind = 'coins' then
    insert into public.currency_ledger (user_id, amount, type, reference_id)
    values (p_user_id, v_row.coin_amount, 'advantage_code', v_redemption_id);
    return jsonb_build_object('status', 'granted', 'coins', v_row.coin_amount::bigint, 'cards', null);
  end if;

  for v_card in
    select card_id, quantity
    from public.advantage_code_cards
    where advantage_code_id = v_row.id
  loop
    perform public.grant_card(p_user_id, v_card.card_id, v_card.quantity, 'advantage_code');
    v_copies := v_copies + v_card.quantity;
  end loop;

  return jsonb_build_object('status', 'granted', 'coins', null, 'cards', v_copies);
end;
$$;

-- True when a new account could activate the code now: it exists, it is active, and a single-use
-- code is not yet consumed. It does not activate anything. The sign-up uses it only to tell the
-- visitor the code will not be applied; the trigger still decides.
create function public.advantage_code_claimable(p_code text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.advantage_codes c
    where c.code = upper(btrim(coalesce(p_code, '')))
      and c.active
      and (c.usage <> 'single' or c.consumed_at is null)
  );
$$;

create function public.redeem_advantage_code(p_user_id uuid, p_code text)
returns jsonb
language sql
security definer
set search_path = ''
as $$
  select private.redeem_advantage_code(p_user_id, p_code);
$$;

-- The new-user trigger, named after on_auth_user_created so it fires once the profile exists.
-- The code travels in the sign-up metadata `advantage_code`, which a visitor chooses freely:
-- a value that is not a string, an unknown code, an inactive or exhausted one, is ignored.
-- A failure must never refuse the sign-up: the inner block rolls the grant back and the account
-- stays. The player can activate the code from their profile afterwards.
create function private.advantage_on_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb) -> 'advantage_code';
begin
  if jsonb_typeof(v_code) = 'string' then
    begin
      perform private.redeem_advantage_code(new.id, v_code #>> '{}');
    exception
      when others then
        null;
    end;
  end if;
  return new;
end;
$$;

create trigger on_auth_user_created_advantage
  after insert on auth.users
  for each row
  execute function private.advantage_on_new_user();

-- An address that was never confirmed may be deleted and signed up again (delete_unconfirmed_account).
-- The single-use code that sign-up consumed is released, or the next sign-up of the same address
-- would find it exhausted. A confirmed account keeps the code consumed.
create function private.release_unconfirmed_advantage_codes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.email_confirmed_at is not null then
    return old;
  end if;

  update public.advantage_codes c
  set consumed_at = null
  where c.usage = 'single'
    and c.consumed_at is not null
    and exists (
      select 1 from public.advantage_code_redemptions r
      where r.advantage_code_id = c.id and r.user_id = old.id
    );

  return old;
end;
$$;

create trigger release_unconfirmed_advantage_codes
  before delete on auth.users
  for each row
  execute function private.release_unconfirmed_advantage_codes();

-- Creates a code and, for a card advantage, its lines, in one transaction. Raises duplicate_code,
-- unknown_card or invalid. No bounds beyond the table: the server checks them before calling.
-- Security invoker: only the service role may call it, and it runs with that role's rights.
create function public.admin_create_advantage_code(
  p_code text,
  p_usage text,
  p_reward_kind text,
  p_coin_amount numeric,
  p_cards jsonb,
  p_author_id uuid
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_code text := upper(btrim(coalesce(p_code, '')));
  v_id uuid;
  v_item jsonb;
  v_card_id uuid;
  v_quantity integer;
  v_seen uuid[] := '{}';
begin
  if p_usage not in ('single', 'per_player')
    or p_reward_kind not in ('coins', 'cards')
    or v_code !~ '^[A-Z0-9][A-Z0-9-]{1,30}[A-Z0-9]$'
    or p_cards is null
    or jsonb_typeof(p_cards) <> 'array' then
    raise exception 'invalid';
  end if;

  if p_reward_kind = 'coins' then
    if p_coin_amount is null
      or p_coin_amount <> trunc(p_coin_amount)
      or p_coin_amount < 1
      or p_coin_amount > 9999999999
      or jsonb_array_length(p_cards) <> 0 then
      raise exception 'invalid';
    end if;
  elsif p_coin_amount is not null
    or jsonb_array_length(p_cards) < 1
    or jsonb_array_length(p_cards) > 10 then
    raise exception 'invalid';
  end if;

  insert into public.advantage_codes (code, usage, reward_kind, coin_amount, created_by)
  values (
    v_code,
    p_usage,
    p_reward_kind,
    case when p_reward_kind = 'coins' then p_coin_amount else null end,
    p_author_id
  )
  returning id into v_id;

  if p_reward_kind = 'cards' then
    for v_item in select value from jsonb_array_elements(p_cards)
    loop
      v_card_id := (v_item ->> 'card_id')::uuid;
      v_quantity := (v_item ->> 'quantity')::integer;
      if v_quantity is null or v_quantity < 1 or v_quantity > 99 or v_card_id = any (v_seen) then
        raise exception 'invalid';
      end if;
      if not exists (select 1 from public.cards c where c.id = v_card_id) then
        raise exception 'unknown_card';
      end if;
      v_seen := v_seen || v_card_id;
      insert into public.advantage_code_cards (advantage_code_id, card_id, quantity)
      values (v_id, v_card_id, v_quantity);
    end loop;
  end if;

  return v_id;
exception
  when unique_violation then
    raise exception 'duplicate_code';
  when invalid_text_representation then
    raise exception 'invalid';
end;
$$;

create function public.admin_set_advantage_code_active(p_id uuid, p_active boolean)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  update public.advantage_codes
  set active = p_active
  where id = p_id;
  if not found then
    raise exception 'unknown_code';
  end if;
end;
$$;

revoke execute on function private.redeem_advantage_code(uuid, text) from public, anon, authenticated;
revoke execute on function private.advantage_on_new_user() from public, anon, authenticated;
revoke execute on function private.release_unconfirmed_advantage_codes() from public, anon, authenticated;

revoke execute on function public.advantage_code_claimable(text) from public, anon, authenticated;
revoke execute on function public.redeem_advantage_code(uuid, text) from public, anon, authenticated;
revoke execute on function public.admin_create_advantage_code(text, text, text, numeric, jsonb, uuid)
  from public, anon, authenticated;
revoke execute on function public.admin_set_advantage_code_active(uuid, boolean)
  from public, anon, authenticated;

grant execute on function public.advantage_code_claimable(text) to service_role;
grant execute on function public.redeem_advantage_code(uuid, text) to service_role;
grant execute on function public.admin_create_advantage_code(text, text, text, numeric, jsonb, uuid)
  to service_role;
grant execute on function public.admin_set_advantage_code_active(uuid, boolean) to service_role;
