/**
 * Alertes d'erreurs de prod (CYR-138): which errors of the Supabase logs are worth a Discord
 * message, and the message itself. Pure logic, no import: scripts/ops/prod-error-alerts.mts runs it
 * with Node alone (type stripping), in a GitHub Actions job that holds secrets and installs no package.
 */

/**
 * One Postgres error message of the window, with how many times it was logged and when last.
 * `last_seen` is the logs API's timestamp, UTC without a zone: `2026-12-20T00:19:47.858000`.
 */
export type PostgresErrorRow = {
  sqlstate: string;
  message: string;
  count: number;
  last_seen: string;
};

/** One API (edge) answer of status 400 or more, by method and path, with its count and last time. */
export type ApiErrorRow = {
  status: number;
  method: string;
  path: string;
  count: number;
  last_seen: string;
};

/** A window of logs, half-open: start included, end excluded. ISO strings on whole minutes, UTC. */
export type LogWindow = { start: string; end: string };

/** How often the job runs; also the first window when no earlier window is known. */
export const WINDOW_MINUTES = 15;
/** Logs reach the API a little after the event: a window only ends this long before now. */
export const INGESTION_LAG_MINUTES = 3;
/** The logs API refuses a range over 24 hours. */
export const MAX_WINDOW_MINUTES = 24 * 60;

const MINUTE_MS = 60_000;

/**
 * The next window to read: from the end of the last one read (none: the last WINDOW_MINUTES),
 * to INGESTION_LAG_MINUTES before now, on whole minutes. Null when there is nothing new yet.
 * A window older than 24 hours is cut to its last 24 hours.
 */
export function nextWindow(lastEnd: string | null, now: Date): LogWindow | null {
  const end =
    Math.floor((now.getTime() - INGESTION_LAG_MINUTES * MINUTE_MS) / MINUTE_MS) * MINUTE_MS;
  const last = lastEnd === null ? Number.NaN : Date.parse(lastEnd);
  let start = Number.isNaN(last) ? end - WINDOW_MINUTES * MINUTE_MS : last;
  start = Math.max(start, end - MAX_WINDOW_MINUTES * MINUTE_MS);
  if (start >= end) return null;
  return { start: new Date(start).toISOString(), end: new Date(end).toISOString() };
}

/** `2026-12-19T15:00:00.000Z` as a ClickHouse DateTime64 literal, UTC. */
function clickhouseTime(iso: string): string {
  const time = new Date(iso);
  if (Number.isNaN(time.getTime())) throw new Error(`invalid window bound: ${iso}`);
  const text = time.toISOString().slice(0, 19).replace("T", " ");
  return `toDateTime64('${text}', 6, 'UTC')`;
}

function windowFilter(window: LogWindow): string {
  return `timestamp >= ${clickhouseTime(window.start)} and timestamp < ${clickhouseTime(window.end)}`;
}

/** Postgres errors of the window, one row per state and message (ClickHouse SQL of the logs API). */
export function postgresErrorsSql(window: LogWindow): string {
  return `select log_attributes['parsed.sql_state_code'] as sqlstate,
  substring(event_message, 1, 300) as message,
  count() as count,
  max(timestamp) as last_seen
from logs
where source = 'postgres_logs'
  and log_attributes['parsed.error_severity'] in ('ERROR', 'FATAL', 'PANIC')
  and ${windowFilter(window)}
group by sqlstate, message
order by count desc
limit 200`;
}

/** API answers of status 400 or more in the window, one row per status, method and path. */
export function apiErrorsSql(window: LogWindow): string {
  return `select toInt32OrZero(log_attributes['response.status_code']) as status,
  log_attributes['request.method'] as method,
  log_attributes['request.path'] as path,
  count() as count,
  max(timestamp) as last_seen
from logs
where source = 'edge_logs'
  and toInt32OrZero(log_attributes['response.status_code']) >= 400
  and ${windowFilter(window)}
group by status, method, path
order by count desc
limit 200`;
}

/**
 * Refusals our SQL functions raise on purpose (P0001) when a player does something the game does
 * not allow: the app shows them as a message, nothing is broken.
 */
const EXPECTED_REFUSALS = new Set([
  // open_booster_shop_slot: not enough coins, the window or the slot is over, booster turned off.
  "insufficient_balance",
  "window_closed",
  "slot_exhausted",
  "booster_unavailable",
  "daily_open_limit",
  // send_salon_message: the message typed is refused, or too many messages in a minute.
  "empty",
  "too_long",
  "invalid_chars",
  "rate_limited",
  // redeem_advantage_code: a mistyped code avantage.
  "unknown_code",
]);

/** Unique (23505) and check (23514) constraints a player's input may break on purpose. */
const EXPECTED_CONSTRAINTS = [
  // Concours: one entry per e-mail and per IP.
  "contest_entries_unique_email",
  "contest_entries_unique_ip",
  // Pseudo already taken, empty, reserved or too long.
  "profiles_display_name_unique_idx",
  "display_name_required",
  "profiles_display_name_not_reserved",
  "profiles_display_name_length",
  // Signalement: one open report per player and card, one per reason.
  "card_reports_one_open_per_player_card",
  "duplicate card report reason",
];

/** True for a Postgres error the game produces on purpose, which needs no alert. */
export function isExpectedPostgresError({ sqlstate, message }: PostgresErrorRow): boolean {
  switch (sqlstate) {
    case "P0001":
      // The identity guard of auth.identities refuses unverified Discord e-mails (CYR-72).
      return EXPECTED_REFUSALS.has(message) || message.startsWith("identity refused:");
    case "23505":
    case "23514":
      return EXPECTED_CONSTRAINTS.some((name) => message.includes(name));
    case "25P02":
      // "current transaction is aborted": always follows another error, which is reported itself.
      return true;
    case "57014":
      // The client gave up on its request; a statement timeout (same state) still alerts.
      return message.includes("due to user request");
    default:
      return false;
  }
}

/**
 * True for an API answer worth an alert: any 5xx; on the Data API (/rest/v1), 401, 403 and 404
 * (a refused key, a policy that fails, a function or table missing after a deploy); on Storage, 403.
 * Other 4xx are a player's mistake (wrong password, e-mail sending limit, file too big), or their
 * cause is a Postgres error already read above (400 and 409 of the Data API).
 */
export function isAlertingApiError({ status, path }: ApiErrorRow): boolean {
  if (status >= 500) return true;
  if (path.startsWith("/rest/v1/")) return status === 401 || status === 403 || status === 404;
  if (path.startsWith("/storage/v1/")) return status === 403;
  return false;
}

/** The websocket of the salon's live feed. */
const WEBSOCKET_PATH = "/realtime/v1/websocket";
/** Failed websocket openings (5xx) in a window from which they alert. */
const MIN_WEBSOCKET_FAILURES = 3;

/**
 * The API answers of the window worth an alert. A websocket opening that fails once or twice is
 * left out: the client reconnects by itself, and the feed then catches up on what it missed.
 */
export function alertingApiErrors(rows: ApiErrorRow[]): ApiErrorRow[] {
  const alerting = rows.filter(isAlertingApiError);
  const websocketFailures = alerting
    .filter((row) => row.path === WEBSOCKET_PATH)
    .reduce((total, row) => total + row.count, 0);
  if (websocketFailures >= MIN_WEBSOCKET_FAILURES) return alerting;
  return alerting.filter((row) => row.path !== WEBSOCKET_PATH);
}

/** What Discord receives: an embed, and the owners' role mention when a numeric role ID is set. */
export type DiscordPayload = {
  content?: string;
  allowed_mentions: { parse: never[]; roles: string[] };
  embeds: {
    author: { name: string };
    title: string;
    url: string;
    description: string;
    color: number;
  }[];
};

/** Lines shown per section; the rest is counted in one last line. */
const MAX_LINES = 10;
/** Discord's limit for an embed description. */
const MAX_DESCRIPTION = 4096;
const RED = 15158332;

function section(title: string, lines: string[]): string {
  const shown = lines.slice(0, MAX_LINES);
  const rest = lines.length - shown.length;
  if (rest > 0) shown.push(`… et ${rest} autre${rest > 1 ? "s" : ""}`);
  return [`**${title}**`, ...shown].join("\n");
}

function clip(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max - 1)}…`;
}

const PARIS_TIME = new Intl.DateTimeFormat("fr-FR", {
  timeZone: "Europe/Paris",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/**
 * An instant of the logs API or of a window, as a Date. The logs API gives UTC without a zone and
 * with microseconds (`2026-12-20T00:19:47.858000`): read as UTC, to the millisecond.
 */
function instant(text: string): Date {
  const iso = text.replace(/(\.\d{3})\d+/, "$1");
  return new Date(/(Z|[+-]\d{2}:?\d{2})$/.test(iso) ? iso : `${iso}Z`);
}

/** The day ("19/12/2026") and the time ("16:00") of an instant in Paris, summer time included. */
function parisTime(text: string): { day: string; time: string } {
  const parts = PARIS_TIME.formatToParts(instant(text));
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? "";
  return {
    day: `${part("day")}/${part("month")}/${part("year")}`,
    time: `${part("hour")}:${part("minute")}`,
  };
}

/**
 * "19/12/2026 · 16:00 → 16:15 (heure de Paris)", with the end's day too when the window crosses
 * midnight in Paris.
 */
function windowTitle({ start, end }: LogWindow): string {
  const from = parisTime(start);
  const to = parisTime(end);
  const toText = to.day === from.day ? to.time : `${to.day} ${to.time}`;
  return `${from.day} · ${from.time} → ${toText} (heure de Paris)`;
}

/**
 * When an error was last logged, in Paris: "dernière 01:19", or "dernière 19/12/2026 23:50" when
 * not on the day the window ends. Tells an error still going on from one that has stopped.
 */
function lastSeenText(lastSeen: string, window: LogWindow): string {
  const seen = parisTime(lastSeen);
  const time = seen.day === parisTime(window.end).day ? seen.time : `${seen.day} ${seen.time}`;
  return `dernière ${time}`;
}

/**
 * The Discord message for the window's unexpected errors, most frequent first; null when the
 * window has none. `roleId` is mentioned only when it is a numeric Discord ID.
 */
export function buildAlert({
  window,
  postgres,
  api,
  logsUrl,
  roleId,
}: {
  window: LogWindow;
  postgres: PostgresErrorRow[];
  api: ApiErrorRow[];
  logsUrl: string;
  roleId: string | undefined;
}): DiscordPayload | null {
  const byCount = <T extends { count: number }>(rows: T[]) =>
    [...rows].sort((a, b) => b.count - a.count);
  const postgresLines = byCount(postgres.filter((row) => !isExpectedPostgresError(row))).map(
    (row) =>
      `\`${row.count} ×\` ${row.sqlstate} · ${clip(row.message.replaceAll("\n", " "), 160)} · ${lastSeenText(row.last_seen, window)}`,
  );
  const apiLines = byCount(alertingApiErrors(api)).map(
    (row) =>
      `\`${row.count} ×\` ${row.status} ${row.method} ${clip(row.path, 120)} · ${lastSeenText(row.last_seen, window)}`,
  );
  if (postgresLines.length === 0 && apiLines.length === 0) return null;

  const sections: string[] = [];
  if (postgresLines.length > 0) sections.push(section("Postgres", postgresLines));
  if (apiLines.length > 0) sections.push(section("API", apiLines));
  const role = roleId !== undefined && /^\d+$/.test(roleId) ? roleId : null;

  return {
    ...(role === null ? {} : { content: `<@&${role}>` }),
    allowed_mentions: { parse: [], roles: role === null ? [] : [role] },
    embeds: [
      {
        author: { name: "🚨 Erreurs anormales en prod" },
        title: windowTitle(window),
        url: logsUrl,
        description: clip(sections.join("\n\n"), MAX_DESCRIPTION),
        color: RED,
      },
    ],
  };
}
