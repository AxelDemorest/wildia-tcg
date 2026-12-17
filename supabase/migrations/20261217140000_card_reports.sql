-- CYR-68 / CYR-69: a signed-in player reports a catalogue card.
-- One open report per player and card. Players may insert their own row and nothing else:
-- no read of the detail (reasons, comment, status, internal note), no update, no delete.
-- The team reads and closes rows with the service role. See docs/card-reports.md.

create type public.card_report_status as enum ('open', 'resolved', 'rejected');

create table public.card_reports (
  id uuid primary key default gen_random_uuid(),
  card_id uuid not null references public.cards (id) on delete restrict,
  user_id uuid not null references auth.users (id) on delete cascade,
  reasons text[] not null,
  comment text,
  locale text not null,
  status public.card_report_status not null default 'open',
  internal_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint card_reports_locale_check check (locale in ('fr', 'en')),
  constraint card_reports_reasons_known check (
    cardinality(reasons) >= 1
    and reasons <@ array['image_framing', 'wrong_animal', 'false_description', 'other']::text[]
  ),
  constraint card_reports_comment_length check (
    comment is null or char_length(comment) <= 500
  ),
  constraint card_reports_other_needs_comment check (
    not ('other' = any (reasons))
    or (comment is not null and char_length(btrim(comment)) >= 1)
  )
);

-- At most one open report for a player on a card. Resolved and rejected rows do not count,
-- so the same player can report the card again after the team closes the previous one.
create unique index card_reports_one_open_per_player_card
  on public.card_reports (user_id, card_id)
  where status = 'open';

create index card_reports_open_created_idx
  on public.card_reports (created_at)
  where status = 'open';

-- Duplicate reason codes are not a CHECK (that would need a subquery). Reject them here,
-- and bump updated_at on every change so a closure is visible to the team.
create function private.card_reports_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.reasons is null
    or cardinality(new.reasons) is distinct from (
      select count(distinct reason) from unnest(new.reasons) as reason
    )
  then
    raise exception 'duplicate card report reason' using errcode = '23514';
  end if;

  if tg_op = 'UPDATE' then
    new.updated_at := now();
  end if;

  return new;
end;
$$;

revoke all on function private.card_reports_before_write() from public, anon, authenticated;

create trigger card_reports_before_write
  before insert or update on public.card_reports
  for each row
  execute function private.card_reports_before_write();

alter table public.card_reports enable row level security;

-- Insert of the player's own open row, with no internal note. Status stays the default
-- ('open') because authenticated may not write that column.
create policy card_reports_insert_own
  on public.card_reports
  for insert
  to authenticated
  with check (
    auth.uid() = user_id
    and status = 'open'
    and internal_note is null
  );

revoke all on public.card_reports from anon, authenticated;

grant insert (card_id, user_id, reasons, comment, locale)
  on public.card_reports
  to authenticated;

-- Open queue for the team (service role). security_invoker so a player session, even if the
-- grant were ever restored, would still be filtered by the table's RLS (no select policy).
create view public.card_reports_open_queue
with (security_invoker = true) as
select
  r.id,
  r.created_at,
  r.card_id,
  c.slug as card_slug,
  coalesce(fr.name, en.name) as card_name,
  r.user_id,
  p.display_name as player_name,
  r.reasons,
  r.comment,
  r.locale
from public.card_reports r
join public.cards c on c.id = r.card_id
left join public.card_translations fr on fr.card_id = c.id and fr.locale = 'fr'
left join public.card_translations en on en.card_id = c.id and en.locale = 'en'
left join public.profiles p on p.id = r.user_id
where r.status = 'open';

revoke all on public.card_reports_open_queue from anon, authenticated;
grant select on public.card_reports_open_queue to service_role;
