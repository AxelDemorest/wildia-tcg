-- Tag de palier (CYR-152, CYR-154): a binder change drops a tag whose palier is no longer
-- held, without waiting for farm sync. The player chooses a tag through the server only.

create function private.clear_unheld_palier_tag_of_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := coalesce(new.user_id, old.user_id);
begin
  update public.player_palier_tags t
  set palier_id = null
  where t.user_id = v_user_id
    and t.palier_id is not null
    and not exists (
      select 1
      from public.farm_paliers p
      where p.id = t.palier_id
        and private.collection_debit_per_hour(v_user_id) >= p.threshold_coins_per_hour
    );
  return coalesce(new, old);
end;
$$;

revoke all on function private.clear_unheld_palier_tag_of_user()
  from public, anon, authenticated, service_role;

drop trigger if exists user_cards_clear_unheld_palier_tag on public.user_cards;

create trigger user_cards_clear_unheld_palier_tag
  after insert or update or delete on public.user_cards
  for each row
  execute function private.clear_unheld_palier_tag_of_user();

-- Stores the chosen palier, or none. A palier that is not currently held is refused.
create function public.set_player_palier_tag(p_user_id uuid, p_palier_id smallint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_user_id is null then
    raise exception 'not authenticated';
  end if;

  if p_palier_id is not null and not exists (
    select 1
    from public.farm_paliers p
    where p.id = p_palier_id
      and private.collection_debit_per_hour(p_user_id) >= p.threshold_coins_per_hour
  ) then
    raise exception 'palier_not_held';
  end if;

  insert into public.player_palier_tags (user_id, palier_id)
  values (p_user_id, p_palier_id)
  on conflict (user_id) do update set palier_id = excluded.palier_id;
end;
$$;

revoke execute on function public.set_player_palier_tag(uuid, smallint)
  from public, anon, authenticated;
grant execute on function public.set_player_palier_tag(uuid, smallint)
  to service_role;
