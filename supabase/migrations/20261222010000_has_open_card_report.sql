-- Report state of the card page (CYR-143): the page is cached and holds no player data, so the
-- browser asks the database whether the caller has an open report on the card. The answer is a
-- boolean and nothing else: card_reports stays closed to players (select), so it never reveals a
-- report, a reason or another player's reports.

create or replace function public.has_open_card_report(p_card_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.card_reports
    where user_id = auth.uid()
      and card_id = p_card_id
      and status = 'open'
  );
$$;

revoke all on function public.has_open_card_report(uuid) from public, anon;

grant execute on function public.has_open_card_report(uuid) to authenticated;
