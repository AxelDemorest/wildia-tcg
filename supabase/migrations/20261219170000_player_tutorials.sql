-- Tutorial of a Compte joueur: one row per account, created with the account.
-- completed_at stays null until the player finishes or skips the tutorial, which is what
-- starts it automatically after Inscription. Accounts created before this table have no row
-- and are treated as already done. Not a column of profiles, which is public: only the
-- holder reads their row, and only the server (service role) writes completed_at.

create table public.player_tutorials (
  user_id uuid primary key references auth.users (id) on delete cascade,
  completed_at timestamptz
);

alter table public.player_tutorials enable row level security;

create policy "player_tutorials_select_own"
  on public.player_tutorials for select to authenticated
  using (auth.uid() = user_id);

revoke all on public.player_tutorials from anon;
revoke insert, update, delete, truncate on public.player_tutorials from authenticated;

create or replace function private.start_player_tutorial()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.player_tutorials (user_id) values (new.id);
  return new;
end;
$$;

revoke all on function private.start_player_tutorial()
  from public, anon, authenticated, service_role;

drop trigger if exists on_auth_user_created_tutorial on auth.users;

create trigger on_auth_user_created_tutorial
  after insert on auth.users
  for each row
  execute function private.start_player_tutorial();
