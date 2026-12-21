/**
 * The pg_cron job that starts the prod error alerts workflow (CYR-140): every 15 minutes it calls
 * GitHub's "workflow dispatch" API through pg_net, with a token read from Vault. Runs against the
 * local Supabase: npm run test:integration (see docs/testing.md).
 *
 * The calls are checked in a block the database rolls back itself (runRolledBack): pg_net sends a
 * request only once its transaction commits, so nothing ever reaches GitHub.
 */
import { describe, expect, it } from "vitest";
import { runRolledBack, sql } from "./supabase";

const DISPATCH_URL =
  "https://api.github.com/repos/AxelDemorest/wildia-tcg/actions/workflows/prod-error-alerts.yml/dispatches";

describe("the job that starts the prod error alerts", () => {
  it("runs private.dispatch_prod_error_alerts() on the quarter hours, as postgres", () => {
    const rows = sql<{ schedule: string; command: string; active: boolean; username: string }>(
      `select schedule, command, active, username from cron.job
       where jobname = 'dispatch-prod-error-alerts'`,
    );

    expect(rows).toEqual([
      {
        schedule: "0,15,30,45 * * * *",
        command: "select private.dispatch_prod_error_alerts()",
        active: true,
        username: "postgres",
      },
    ]);
  });

  it("calls nothing without the Vault secret, as in local and CI databases", () => {
    runRolledBack(
      "v_id bigint; v_before bigint; v_after bigint;",
      `delete from vault.secrets where name = 'github_prod_alerts_dispatch_token';
       select count(*) into v_before from net.http_request_queue;
       v_id := private.dispatch_prod_error_alerts();
       select count(*) into v_after from net.http_request_queue;
       if v_id is not null or v_after <> v_before then
         raise exception 'CHECK a request was queued without the secret';
       end if;`,
    );
  });

  it("with the secret, queues one POST to the workflow's dispatch endpoint, on main, from pg_cron", () => {
    runRolledBack(
      "v_id bigint; v_row record;",
      `delete from vault.secrets where name = 'github_prod_alerts_dispatch_token';
       perform vault.create_secret('test-token', 'github_prod_alerts_dispatch_token');
       v_id := private.dispatch_prod_error_alerts();
       select * into v_row from net.http_request_queue where id = v_id;
       if v_row.id is null then
         raise exception 'CHECK no request queued';
       end if;
       if v_row.method::text <> 'POST' then
         raise exception 'CHECK method %', v_row.method;
       end if;
       if v_row.url <> '${DISPATCH_URL}' then
         raise exception 'CHECK url %', v_row.url;
       end if;
       if v_row.headers->>'Authorization' <> 'Bearer test-token'
          or v_row.headers->>'Accept' <> 'application/vnd.github+json' then
         raise exception 'CHECK headers %', v_row.headers - 'Authorization';
       end if;
       if convert_from(v_row.body, 'UTF8')::jsonb
          <> '{"ref": "main", "inputs": {"source": "pg_cron"}}'::jsonb then
         raise exception 'CHECK body %', convert_from(v_row.body, 'UTF8');
       end if;`,
    );
  });

  it("is executable by no API role, the service role included", () => {
    const [row] = sql<{ anon: boolean; authenticated: boolean; service_role: boolean }>(
      `select has_function_privilege('anon', 'private.dispatch_prod_error_alerts()', 'EXECUTE') as anon,
              has_function_privilege('authenticated', 'private.dispatch_prod_error_alerts()', 'EXECUTE') as authenticated,
              has_function_privilege('service_role', 'private.dispatch_prod_error_alerts()', 'EXECUTE') as service_role`,
    );

    expect(row).toEqual({ anon: false, authenticated: false, service_role: false });
  });
});
