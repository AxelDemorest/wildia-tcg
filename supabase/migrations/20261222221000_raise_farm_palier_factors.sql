-- Raise palier factors so the last palier stays at or above 0.50, and credit at each
-- threshold is at least the previous palier's threshold credit.

update public.farm_paliers as p
set factor = v.factor
from (
  values
    (4, 0.63::numeric),
    (5, 0.52::numeric),
    (6, 0.50::numeric)
) as v(id, factor)
where p.id = v.id;

select private.clear_unheld_palier_tags();
