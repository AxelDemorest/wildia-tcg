-- Palier tag frozen on the salon entry (CYR-142, docs/adr/0009): the salon feed is read by the
-- browser straight from the table, so the tag of an author is stored with the entry, in the
-- salon's language, when the entry is written. Later changes of the palier, the profile or the
-- binder do not touch it. No writer passes the tag: a trigger computes it for every insert.

alter table public.salon_messages add column if not exists author_palier_tag text null;

-- The tag lib/economy/farm-paliers.ts visiblePalierTag shows: the chosen palier when it is still
-- held (collection debit at or above its threshold), named in the language of the salon. None
-- for a profile that is not public, a super administrateur, or a player who chose no palier.
create or replace function private.salon_palier_tag(p_user_id uuid, p_locale text)
returns text
language sql
stable
set search_path = ''
as $$
  select case when p_locale = 'en' then fp.name_en else fp.name_fr end
  from public.player_palier_tags t
  inner join public.farm_paliers fp on fp.id = t.palier_id
  inner join public.profiles pr on pr.id = t.user_id
  where t.user_id = p_user_id
    and pr.is_public
    and not exists (
      select 1
      from public.team_members tm
      where tm.user_id = p_user_id
        and tm.role = 'super_admin'
    )
    and private.collection_debit_per_hour(p_user_id) >= fp.threshold_coins_per_hour;
$$;

revoke execute on function private.salon_palier_tag(uuid, text)
  from public, anon, authenticated;

-- Sets the tag of every new entry (text and mythic_pull, whoever writes it). It overwrites any
-- value the insert carries: a client cannot choose its tag.
create or replace function private.set_salon_message_palier_tag()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.author_palier_tag := private.salon_palier_tag(new.author_id, new.salon_locale);
  return new;
end;
$$;

revoke all on function private.set_salon_message_palier_tag()
  from public, anon, authenticated;

drop trigger if exists salon_messages_set_palier_tag on public.salon_messages;

create trigger salon_messages_set_palier_tag
  before insert on public.salon_messages
  for each row
  execute function private.set_salon_message_palier_tag();
