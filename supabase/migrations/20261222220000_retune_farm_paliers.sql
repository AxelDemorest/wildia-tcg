-- Retune farm paliers so credit stays nearer 650–800 coins/hour once collection debit
-- reaches 1 000. Names stay; thresholds and factors change. Tags whose palier is no longer
-- held are cleared, as after an admin palier write.

update public.farm_paliers as p
set
  threshold_coins_per_hour = v.threshold_coins_per_hour,
  factor = v.factor
from (
  values
    (1, 250, 0.92::numeric),
    (2, 550, 0.85::numeric),
    (3, 1000, 0.75::numeric),
    (4, 1200, 0.62::numeric),
    (5, 1600, 0.48::numeric),
    (6, 2400, 0.33::numeric)
) as v(id, threshold_coins_per_hour, factor)
where p.id = v.id;

select private.clear_unheld_palier_tags();
