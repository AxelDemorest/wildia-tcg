// Alertes d'erreurs de prod (CYR-138), run by .github/workflows/prod-error-alerts.yml every 15
// minutes: reads the Postgres errors and the API errors of the prod logs since the last window read,
// posts the unexpected ones on Discord, then saves the end of the window.
//
// Runs with Node alone (`node scripts/ops/prod-error-alerts.mts`, types stripped): no package to
// install in the job that holds the secrets.
//
// Environment:
//   SUPABASE_LOGS_TOKEN    Supabase access token that may only read logs (analytics_logs_read).
//                          Without it the script does nothing.
//   SUPABASE_PROJECT_REF   The prod project (FaunaTCG).
//   DISCORD_WEBHOOK_URL    Where alerts go. Without it, the alert is printed instead (dry run).
//   DISCORD_OWNERS_ROLE_ID Role mentioned by an alert (numeric Discord ID), optional.
//   STATE_FILE             Holds the end of the last window read (default .prod-error-alerts/last-end).
//   WINDOW_START / WINDOW_END  Read this window instead (ISO dates), print the alert and save
//                          nothing: to replay a past incident, e.g. 2026-12-19T15:00:00Z.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import {
  apiErrorsSql,
  buildAlert,
  nextWindow,
  postgresErrorsSql,
  type ApiErrorRow,
  type LogWindow,
  type PostgresErrorRow,
} from "../../lib/ops/prod-error-alerts.ts";

const token = process.env.SUPABASE_LOGS_TOKEN ?? "";
const projectRef = process.env.SUPABASE_PROJECT_REF ?? "";
const webhookUrl = process.env.DISCORD_WEBHOOK_URL ?? "";
const stateFile = process.env.STATE_FILE || ".prod-error-alerts/last-end";
const replay =
  process.env.WINDOW_START && process.env.WINDOW_END
    ? { start: process.env.WINDOW_START, end: process.env.WINDOW_END }
    : null;

/** Rows of one ClickHouse query on the prod logs; throws on any refusal, so the window is retried. */
async function queryLogs<Row>(sql: string, window: LogWindow): Promise<Row[]> {
  const url = new URL(
    `https://api.supabase.com/v1/projects/${projectRef}/analytics/endpoints/logs`,
  );
  url.searchParams.set("sql", sql);
  url.searchParams.set("iso_timestamp_start", window.start);
  url.searchParams.set("iso_timestamp_end", window.end);
  const response = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  const body = await response.text();
  if (!response.ok) throw new Error(`logs API ${response.status}: ${body.slice(0, 300)}`);
  const { result, error } = JSON.parse(body) as { result?: Row[]; error?: unknown };
  if (error) throw new Error(`logs API error: ${JSON.stringify(error).slice(0, 300)}`);
  return result ?? [];
}

function readLastEnd(): string | null {
  try {
    return readFileSync(stateFile, "utf8").trim() || null;
  } catch {
    return null;
  }
}

async function main(): Promise<void> {
  if (token === "" || projectRef === "") {
    console.log("SUPABASE_LOGS_TOKEN or SUPABASE_PROJECT_REF missing: nothing to do.");
    return;
  }

  const window = replay ?? nextWindow(readLastEnd(), new Date());
  if (window === null) {
    console.log("No new minute of logs since the last window.");
    return;
  }
  console.log(`Window ${window.start} → ${window.end}`);

  // One after the other: the logs API throttles bursts.
  const postgres = await queryLogs<PostgresErrorRow>(postgresErrorsSql(window), window);
  const api = await queryLogs<ApiErrorRow>(apiErrorsSql(window), window);
  console.log(`${postgres.length} Postgres error kinds, ${api.length} API error kinds.`);

  const alert = buildAlert({
    window,
    postgres: postgres.map((row) => ({ ...row, count: Number(row.count) })),
    api: api.map((row) => ({ ...row, status: Number(row.status), count: Number(row.count) })),
    logsUrl: `https://supabase.com/dashboard/project/${projectRef}/logs/explorer`,
    roleId: process.env.DISCORD_OWNERS_ROLE_ID,
  });

  if (alert !== null && webhookUrl !== "" && replay === null) {
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(alert),
    });
    // Not saved: the window is read and posted again by the next run.
    if (!response.ok)
      throw new Error(`Discord ${response.status}: ${(await response.text()).slice(0, 300)}`);
    console.log("Alert posted on Discord.");
  } else if (alert !== null) {
    console.log(JSON.stringify(alert, null, 2));
  } else {
    console.log("No unexpected error.");
  }

  if (replay === null) {
    mkdirSync(dirname(stateFile), { recursive: true });
    writeFileSync(stateFile, `${window.end}\n`);
  }
}

await main();
