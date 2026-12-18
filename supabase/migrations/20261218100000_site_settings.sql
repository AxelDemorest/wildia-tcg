-- Réglages du site (CYR-133): whether the site is in coming-soon mode. It replaces the
-- COMING_SOON_MODE env var: the proxy reads it on each request (kept 10 s in memory) and lets a
-- super administrateur through; a super administrateur changes it from the Paramètres page.

-- 1. The site's single row (id is always true). The mode is not a secret: visitors read it, so
--    the proxy reads it with the anon key. Nobody writes it but the service role, through
--    admin_set_coming_soon below.
create table public.site_settings (
  id boolean primary key default true check (id),
  coming_soon boolean not null,
  updated_at timestamptz not null default now()
);

alter table public.site_settings enable row level security;

create policy "site_settings_select_public"
  on public.site_settings
  for select
  to anon, authenticated
  using (true);

revoke insert, update, delete, truncate, references, trigger
  on public.site_settings from anon, authenticated;

-- On: production stays behind the coming-soon page when this migration is pushed, as it was with
-- COMING_SOON_MODE=true. supabase/seed.sql turns it off on local databases (dev, CI), never pushed.
insert into public.site_settings (coming_soon) values (true);

-- 2. The historique des paramètres records the mode too: ('site_settings', 'coming_soon', null).
alter table public.admin_setting_changes
  drop constraint admin_setting_changes_scope_check;
alter table public.admin_setting_changes
  add constraint admin_setting_changes_scope_check
  check (scope in ('economy_config', 'booster_definition', 'site_settings'));

-- 3. Sets the mode to p_value for the author p_author_id and adds its history row, in one
--    transaction, as admin_set_economy_config does: the old value is read here under a row lock,
--    the current value changes nothing and returns null, otherwise the new row's id.
--    p_restored_from: on a restore, the row whose old value is put back. Security invoker: only
--    the service role may call it.
create function public.admin_set_coming_soon(
  p_value boolean,
  p_author_id uuid,
  p_restored_from bigint default null
)
returns bigint
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_old boolean;
  v_change_id bigint;
begin
  if p_value is null then
    raise exception 'invalid_value';
  end if;

  select s.coming_soon into v_old
  from public.site_settings s
  for update;

  if not found then
    raise exception 'unknown_setting';
  end if;

  if v_old = p_value then
    return null;
  end if;

  update public.site_settings s
  set coming_soon = p_value, updated_at = now()
  where s.id;

  insert into public.admin_setting_changes
    (scope, target, old_value, new_value, author_id, restored_from)
  values (
    'site_settings',
    'coming_soon',
    to_jsonb(v_old),
    to_jsonb(p_value),
    p_author_id,
    p_restored_from
  )
  returning id into v_change_id;

  return v_change_id;
end;
$$;

-- Opens or closes the site to everyone: no grant to visitors nor players, not even to a super
-- administrateur's own session. The server calls it with the service role.
revoke execute on function public.admin_set_coming_soon(boolean, uuid, bigint)
  from public, anon, authenticated;
grant execute on function public.admin_set_coming_soon(boolean, uuid, bigint)
  to service_role;
