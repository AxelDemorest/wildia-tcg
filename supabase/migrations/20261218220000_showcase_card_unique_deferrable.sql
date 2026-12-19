-- CYR-136 — a showcase reorder is written in one statement (one upsert of the six slots).
-- A partial unique index is checked row by row, so a card moving to a lower slot was briefly
-- in two slots and was refused (23505). A deferrable constraint is checked at the end of the
-- statement instead. Empty slots do not collide: null values are distinct.
-- No RLS change: the policies and triggers of profile_showcase_slots stay as they are.

drop index public.profile_showcase_slots_card_unique;

alter table public.profile_showcase_slots
  add constraint profile_showcase_slots_card_unique
  unique (profile_id, card_id) deferrable initially immediate;
