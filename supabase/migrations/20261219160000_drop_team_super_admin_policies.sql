-- Hotfix of 20261219150000_super_admin_profile_hidden (already applied in prod: not edited).
-- Its three *_select_team_super_admin policies read public.team_members as the querying role, but
-- anon and authenticated have no right on that table (20261122120000_team_members.sql). Postgres
-- checks every policy of a query, so any read of profiles, user_cards or profile_showcase_slots by a
-- signed-in player failed with 42501 (permission denied for table team_members): every profile
-- page broke for signed-in players. The user_cards one also compared team_members.user_id with
-- itself, which would have shown every player's cards to any team member.
--
-- Dropped in prod by hand on 2026-12-19 (about 15:50 UTC); `if exists` makes this a no-op there.
-- A super administrateur profile stays hidden from players by profile_is_player_discoverable; team
-- members no longer see it on the site either (the admin area reads accounts with the service
-- role). The owner still reads their own rows through the *_select_own policies.

drop policy if exists "profiles_select_team_super_admin" on public.profiles;

drop policy if exists "user_cards_select_team_super_admin" on public.user_cards;

drop policy if exists "profile_showcase_slots_select_team_super_admin" on public.profile_showcase_slots;
