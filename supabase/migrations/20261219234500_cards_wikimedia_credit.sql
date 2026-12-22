-- Photo credit when a card illustration comes from Wikimedia Commons (CC BY-SA 4.0).
-- Unchecked cards keep a null author; a checked card must name the photographer.

alter table public.cards
  add column image_from_wikimedia boolean not null default false,
  add column image_author text;

alter table public.cards
  add constraint cards_wikimedia_author_check
  check (
    (
      not image_from_wikimedia
      and image_author is null
    )
    or (
      image_from_wikimedia
      and image_author is not null
      and char_length(btrim(image_author)) between 1 and 120
    )
  );
