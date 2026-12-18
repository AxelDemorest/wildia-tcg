-- Recalibrate rarity_weights for all product boosters (decimals allowed in admin).
-- Mirrors lib/boosters/product-rarity-weights.ts.

update public.booster_definitions
set
  rarity_weights = '{"common": 63, "uncommon": 27.5, "rare": 9, "epic": 0.4, "legendary": 0.08, "mythic": 0.02}'::jsonb,
  updated_at = now()
where slug = 'standard';

update public.booster_definitions
set
  rarity_weights = '{"common": 49, "uncommon": 31, "rare": 17, "epic": 2.5, "legendary": 0.4, "mythic": 0.1}'::jsonb,
  updated_at = now()
where slug = 'premium';

update public.booster_definitions
set
  rarity_weights = '{"common": 38, "uncommon": 29, "rare": 23, "epic": 7.5, "legendary": 1.8, "mythic": 0.7}'::jsonb,
  updated_at = now()
where slug = 'elite';

update public.booster_definitions
set
  rarity_weights = '{"common": 26, "uncommon": 23, "rare": 27, "epic": 16, "legendary": 6, "mythic": 2}'::jsonb,
  updated_at = now()
where slug = 'prestige';

update public.booster_definitions
set
  rarity_weights = '{"common": 12, "uncommon": 16, "rare": 26, "epic": 30, "legendary": 12, "mythic": 4}'::jsonb,
  updated_at = now()
where slug = 'apex';

update public.booster_definitions
set
  rarity_weights = '{"common": 0, "uncommon": 0, "rare": 0, "epic": 52, "legendary": 33, "mythic": 15}'::jsonb,
  updated_at = now()
where slug = 'relic';