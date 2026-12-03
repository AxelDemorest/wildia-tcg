-- CYR-105: a player deletes their own account, at once and for good. Deleting the auth user
-- cascades to the identities and to every row of `public` that references the account (profile,
-- team role, ledger, openings, cards, showcase...). Banner files in Storage are removed by the
-- server afterwards: this function does not touch them.
--
-- auth.users is not exposed by the API: the function runs as its owner (security definer), and
-- only the server (service role) may call it, with the id of the signed-in player.
--
-- ADR 0004 requires at least one super_admin. The check and the delete must not interleave with
-- another deletion: the table lock makes two simultaneous deletions of the only two
-- super_admins wait for one another, and the second one then sees the first one's result.
-- Share row exclusive conflicts with itself and with the row writes of the cascade.
create or replace function public.delete_player_account(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  lock table public.team_members in share row exclusive mode;

  if exists (
    select 1 from public.team_members
    where user_id = p_user_id and role = 'super_admin'
  ) and not exists (
    select 1 from public.team_members
    where user_id <> p_user_id and role = 'super_admin'
  ) then
    raise exception 'last_super_admin';
  end if;

  delete from auth.users where id = p_user_id;
end;
$$;

revoke execute on function public.delete_player_account(uuid)
  from public, anon, authenticated;
grant execute on function public.delete_player_account(uuid)
  to service_role;
