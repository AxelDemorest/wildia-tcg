-- Harder shop drops from prestige up (prices unchanged). Boutique window: 180 s → 600 s (10 min).
-- Integer weights (admin shop_weight is whole numbers): same curve as 55/25/10/2/0.5/0.1.

update public.booster_definitions
set shop_weight = 550, updated_at = now()
where slug = 'standard';

update public.booster_definitions
set shop_weight = 250, updated_at = now()
where slug = 'premium';

update public.booster_definitions
set shop_weight = 100, updated_at = now()
where slug = 'elite';

update public.booster_definitions
set shop_weight = 20, updated_at = now()
where slug = 'prestige';

update public.booster_definitions
set shop_weight = 5, updated_at = now()
where slug = 'apex';

update public.booster_definitions
set shop_weight = 1, updated_at = now()
where slug = 'relic';

-- Relative parts ≈ 59.4 % / 27.0 % / 10.8 % / 2.2 % / 0.54 % / 0.11 % (sum 926).

create or replace function private.booster_shop_window(
  out window_index bigint,
  out ends_at timestamptz
)
language sql
stable
set search_path = ''
as $$
  select w.idx, to_timestamp((w.idx + 1) * 600)
  from (select floor(extract(epoch from now()) / 600)::bigint as idx) w;
$$;
