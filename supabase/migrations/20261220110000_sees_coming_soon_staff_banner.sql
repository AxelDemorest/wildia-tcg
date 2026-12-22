-- Banner of coming-soon mode (CYR-142): the site layout no longer reads the session on the server,
-- so the browser asks the database whether the banner shows. The answer is a boolean and nothing
-- else: it never reveals the caller's role, nor anyone else's (team_members stays closed to
-- clients, see docs/adr/0004).

create or replace function public.sees_coming_soon_staff_banner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    coalesce((select coming_soon from public.site_settings where id), false)
    and exists (
      select 1
      from public.team_members
      where user_id = auth.uid()
        and role = 'super_admin'
    );
$$;

revoke all on function public.sees_coming_soon_staff_banner() from public, anon;

grant execute on function public.sees_coming_soon_staff_banner() to authenticated;
