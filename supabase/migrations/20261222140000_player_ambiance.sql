-- Ambiance track preference of a Compte joueur: one row per account, created with the account.
-- mute_by_default starts false (the track plays on launch). Not a column of profiles, which is
-- public: only the holder reads and updates their row.

create table public.player_ambiance (
  user_id uuid primary key references auth.users (id) on delete cascade,
  mute_by_default boolean not null default false
);

alter table public.player_ambiance enable row level security;

create policy "player_ambiance_select_own"
  on public.player_ambiance for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "player_ambiance_update_own"
  on public.player_ambiance for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.player_ambiance from anon;
revoke insert, delete, truncate on public.player_ambiance from authenticated;
revoke update on public.player_ambiance from authenticated;
grant update (mute_by_default) on public.player_ambiance to authenticated;

create or replace function private.start_player_ambiance()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.player_ambiance (user_id) values (new.id);
  return new;
end;
$$;

revoke all on function private.start_player_ambiance()
  from public, anon, authenticated, service_role;

drop trigger if exists on_auth_user_created_ambiance on auth.users;

create trigger on_auth_user_created_ambiance
  after insert on auth.users
  for each row
  execute function private.start_player_ambiance();

insert into public.player_ambiance (user_id)
select id from auth.users
on conflict (user_id) do nothing;
