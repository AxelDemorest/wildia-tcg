-- Local databases only: `supabase start` on an empty database and `supabase db reset` run this
-- file after the migrations; `npm run db:migrate` (supabase db push) never does.

-- The site_settings migration closes the site (coming-soon mode on) so production stays closed
-- when it is pushed. Locally, the site is open: dev and the e2e journeys see the game.
update public.site_settings set coming_soon = false;
