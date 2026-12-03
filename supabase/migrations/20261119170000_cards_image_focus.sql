-- Focal point of the card art, in percent of the photo (CSS object-position).
-- 50/50 is the previous behaviour: centred.

alter table public.cards
  add column image_focus_x numeric(5, 2) not null default 50
    check (image_focus_x between 0 and 100),
  add column image_focus_y numeric(5, 2) not null default 50
    check (image_focus_y between 0 and 100);
