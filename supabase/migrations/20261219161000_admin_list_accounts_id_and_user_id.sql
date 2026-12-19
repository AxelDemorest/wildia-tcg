-- Hotfix of 20261219140000_admin_list_accounts_user_id (already applied in prod: not edited).
-- That migration renamed the account key `id` to `user_id`, but lib/admin/list-accounts.ts reads
-- `id`: every registry row had no id, so « Créditer des pièces » sent an empty userId and was
-- refused. The function now gives the account id under both keys, so code reading either works.
-- Same signature and rights. Applied in prod by hand on 2026-12-19 (about 16:00 UTC).

create or replace function public.admin_list_accounts(
  p_search text default null,
  p_search_email boolean default false,
  p_limit integer default 50,
  p_offset integer default 0
)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with term as (
    select '%'
      || replace(replace(replace(nullif(p_search, ''), '\', '\\'), '%', '\%'), '_', '\_')
      || '%' as pattern
  ),
  matches as (
    select p.id, p.display_name, u.email, p.created_at, u.last_sign_in_at, p.locale, p.is_public
    from public.profiles p
    join auth.users u on u.id = p.id
    cross join term
    where term.pattern is null
      or p.display_name ilike term.pattern escape '\'
      or (p_search_email and u.email ilike term.pattern escape '\')
  ),
  page as (
    select *
    from matches
    order by created_at desc, id desc
    limit p_limit
    offset p_offset
  ),
  balances as (
    select l.user_id, sum(l.amount) as balance
    from public.currency_ledger l
    where l.user_id in (select id from page)
    group by l.user_id
  )
  select jsonb_build_object(
    'total', (select count(*) from matches),
    'accounts', coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'id', page.id,
            'user_id', page.id,
            'display_name', page.display_name,
            'email', page.email,
            'signed_up_at', page.created_at,
            'last_sign_in_at', page.last_sign_in_at,
            'locale', page.locale,
            'is_public', page.is_public,
            'balance', coalesce(balances.balance, 0)
          )
          order by page.created_at desc, page.id desc
        )
        from page
        left join balances on balances.user_id = page.id
      ),
      '[]'::jsonb
    )
  );
$$;

revoke execute on function public.admin_list_accounts(text, boolean, integer, integer)
  from public, anon, authenticated;

grant execute on function public.admin_list_accounts(text, boolean, integer, integer)
  to service_role;
