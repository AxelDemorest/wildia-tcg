-- One winner per contest, chosen by a super administrator. The row keeps the
-- entry even if that person's account does not exist: contest entries have no
-- player account. Deleting the entry is refused while the draw points at it.

create table public.contest_draws (
  contest_key text primary key,
  entry_id uuid not null references public.contest_entries (id) on delete restrict,
  drawn_at timestamptz not null default now(),
  drawn_by uuid references auth.users (id) on delete set null,
  email_sent_at timestamptz,
  constraint contest_draws_key_present check (char_length(btrim(contest_key)) between 1 and 80)
);

create index contest_draws_entry_id_idx on public.contest_draws (entry_id);

alter table public.contest_draws enable row level security;

-- No policy on purpose: the draw is written by the server (service role) only
-- and is never readable from the browser.
revoke all on public.contest_draws from anon, authenticated;
