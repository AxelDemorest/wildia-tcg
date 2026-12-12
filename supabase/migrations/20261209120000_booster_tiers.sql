-- Six définitions de booster in the boutique: keep standard / premium prices, recalibrate
-- shop weights (sum 100), add elite / prestige / apex / relic above premium.
-- rarity_weights on the new rows copy premium for now; card-drop tables are tuned later.

insert into public.booster_definitions (
  slug,
  cost_coins,
  slots,
  rarity_weights,
  shop_weight,
  is_active,
  sort_order
)
values
  (
    'elite',
    1500,
    5,
    '{"common": 35, "uncommon": 30, "rare": 20, "epic": 10, "legendary": 5}'::jsonb,
    10,
    true,
    3
  ),
  (
    'prestige',
    4000,
    5,
    '{"common": 35, "uncommon": 30, "rare": 20, "epic": 10, "legendary": 5}'::jsonb,
    6,
    true,
    4
  ),
  (
    'apex',
    10000,
    5,
    '{"common": 35, "uncommon": 30, "rare": 20, "epic": 10, "legendary": 5}'::jsonb,
    3,
    true,
    5
  ),
  (
    'relic',
    25000,
    5,
    '{"common": 35, "uncommon": 30, "rare": 20, "epic": 10, "legendary": 5}'::jsonb,
    1,
    true,
    6
  )
on conflict (slug) do update
set
  cost_coins = excluded.cost_coins,
  slots = excluded.slots,
  rarity_weights = excluded.rarity_weights,
  shop_weight = excluded.shop_weight,
  is_active = excluded.is_active,
  sort_order = excluded.sort_order,
  updated_at = now();

update public.booster_definitions
set shop_weight = 55, sort_order = 1, updated_at = now()
where slug = 'standard';

update public.booster_definitions
set shop_weight = 25, sort_order = 2, updated_at = now()
where slug = 'premium';
