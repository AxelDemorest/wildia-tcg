-- CYR-140 — Alertes d'erreurs de prod: every 15 minutes, start the GitHub workflow that reads the
-- prod logs (.github/workflows/prod-error-alerts.yml) through GitHub's "workflow dispatch" API, as
-- its "Run workflow" button does. GitHub's own schedule ran it only 3 times in its first 12 hours;
-- it stays as a fallback, once an hour.
--
-- The GitHub token lives in Vault, never in a migration. In the prod project only:
--   select vault.create_secret('<token>', 'github_prod_alerts_dispatch_token');
-- with a fine-grained token limited to the repository, "Actions: Read and write" only. Without it,
-- as in local and CI databases, the job calls nothing.

-- 1. pg_net, to call a URL from the database. A request leaves only once its transaction commits.
create extension if not exists pg_net with schema extensions;

-- 2. The call, as the owner: it reads Vault, which the API roles never reach. Returns the pg_net
-- request id, or null when no token is stored.
create or replace function private.dispatch_prod_error_alerts()
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_token text;
begin
  select decrypted_secret into v_token
  from vault.decrypted_secrets
  where name = 'github_prod_alerts_dispatch_token';

  if v_token is null or v_token = '' then
    return null;
  end if;

  return net.http_post(
    url := 'https://api.github.com/repos/AxelDemorest/wildia-tcg/actions/workflows/prod-error-alerts.yml/dispatches',
    body := jsonb_build_object('ref', 'main', 'inputs', jsonb_build_object('source', 'pg_cron')),
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || v_token,
      'Accept', 'application/vnd.github+json',
      'Content-Type', 'application/json',
      'User-Agent', 'wildia-prod-error-alerts'
    ),
    timeout_milliseconds := 10000
  );
end;
$$;

revoke all on function private.dispatch_prod_error_alerts()
  from public, anon, authenticated, service_role;

-- 3. On the quarter hours. pg_cron runs the job as postgres, the function's owner.
select cron.schedule(
  'dispatch-prod-error-alerts',
  '0,15,30,45 * * * *',
  'select private.dispatch_prod_error_alerts()'
);
