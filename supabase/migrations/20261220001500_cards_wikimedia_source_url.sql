-- Link to the Wikimedia Commons file page; the author name in the credit line points here.

alter table public.cards
  add column image_source_url text;

alter table public.cards
  drop constraint cards_wikimedia_author_check;

-- Rows credited before source URLs existed must be re-entered in admin.
update public.cards
set
  image_from_wikimedia = false,
  image_author = null
where image_from_wikimedia;

alter table public.cards
  add constraint cards_wikimedia_credit_check
  check (
    (
      not image_from_wikimedia
      and image_author is null
      and image_source_url is null
    )
    or (
      image_from_wikimedia
      and image_author is not null
      and char_length(btrim(image_author)) between 1 and 120
      and image_source_url is not null
      and char_length(btrim(image_source_url)) between 1 and 2048
      and btrim(image_source_url) ~ '^https://'
    )
  );