-- The Code avantage printed in the winner mail. Created with the draw, single use.

alter table public.contest_draws
  add column advantage_code text;

alter table public.contest_draws
  add constraint contest_draws_advantage_code_shape check (
    advantage_code is null
    or advantage_code ~ '^[A-Z0-9][A-Z0-9-]{1,30}[A-Z0-9]$'
  );

create unique index contest_draws_advantage_code_key
  on public.contest_draws (advantage_code)
  where advantage_code is not null;
