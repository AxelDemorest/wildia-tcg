-- CYR-103: the version of the CGU and privacy policy each account accepted. One row per account:
-- accepting again refreshes the row, no history is kept. Not a column of `profiles`, which is
-- public: only the holder reads their row, and only the server (service role, which bypasses RLS)
-- writes it.
create table public.legal_acceptances (
  user_id uuid primary key references auth.users (id) on delete cascade,
  -- The later effective date of the terms and the privacy policy accepted.
  version date not null,
  accepted_at timestamptz not null default now()
);

alter table public.legal_acceptances enable row level security;

create policy "legal_acceptances_select_own"
  on public.legal_acceptances for select to authenticated
  using (auth.uid() = user_id);

revoke all on public.legal_acceptances from anon;
revoke insert, update, delete, truncate on public.legal_acceptances from authenticated;
