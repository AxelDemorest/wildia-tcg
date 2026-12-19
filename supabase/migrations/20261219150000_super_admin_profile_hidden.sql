-- Super administrateur profiles are not discoverable by other players (public vitrine off),
-- while the owner and any membre équipe can still read the row via existing or added policies.

create or replace function public.profile_is_player_discoverable(p_profile_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = p_profile_id
      and p.is_public = true
      and not exists (
        select 1
        from public.team_members tm
        where tm.user_id = p.id
          and tm.role = 'super_admin'
      )
  );
$$;

revoke all on function public.profile_is_player_discoverable(uuid) from public;

grant execute on function public.profile_is_player_discoverable(uuid) to anon, authenticated;

drop policy if exists "profiles_select_public" on public.profiles;

create policy "profiles_select_public"
  on public.profiles
  for select
  to anon, authenticated
  using (public.profile_is_player_discoverable(id));

create policy "profiles_select_team_super_admin"
  on public.profiles
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.team_members viewer
      where viewer.user_id = auth.uid()
    )
    and exists (
      select 1
      from public.team_members target
      where target.user_id = id
        and target.role = 'super_admin'
    )
  );

drop policy if exists "profile_showcase_slots_select_public" on public.profile_showcase_slots;

create policy "profile_showcase_slots_select_public"
  on public.profile_showcase_slots
  for select
  to anon, authenticated
  using (public.profile_is_player_discoverable(profile_id));

drop policy if exists "user_cards_select_public_profile" on public.user_cards;

create policy "user_cards_select_public_profile"
  on public.user_cards
  for select
  to anon, authenticated
  using (public.profile_is_player_discoverable(user_id));

create policy "profile_showcase_slots_select_team_super_admin"
  on public.profile_showcase_slots
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.team_members viewer
      where viewer.user_id = auth.uid()
    )
    and exists (
      select 1
      from public.team_members target
      where target.user_id = profile_id
        and target.role = 'super_admin'
    )
  );

create policy "user_cards_select_team_super_admin"
  on public.user_cards
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.team_members viewer
      where viewer.user_id = auth.uid()
    )
    and exists (
      select 1
      from public.team_members target
      where target.user_id = user_id
        and target.role = 'super_admin'
    )
  );
