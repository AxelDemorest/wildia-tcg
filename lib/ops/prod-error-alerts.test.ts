import { describe, expect, it } from "vitest";
import {
  alertingApiErrors,
  apiErrorsSql,
  buildAlert,
  isAlertingApiError,
  isExpectedPostgresError,
  nextWindow,
  postgresErrorsSql,
  type ApiErrorRow,
  type PostgresErrorRow,
} from "./prod-error-alerts";

// As the logs API gives it: UTC, no zone, microseconds. 15:10 UTC is 16:10 in Paris in December.
const LAST_SEEN = "2026-12-19T15:10:42.123456";

const pg = (
  sqlstate: string,
  message: string,
  count = 1,
  last_seen = LAST_SEEN,
): PostgresErrorRow => ({ sqlstate, message, count, last_seen });
const api = (
  status: number,
  method: string,
  path: string,
  count = 1,
  last_seen = LAST_SEEN,
): ApiErrorRow => ({ status, method, path, count, last_seen });

describe("nextWindow", () => {
  const now = new Date("2026-12-19T15:17:42.123Z");

  it("reads the last 15 minutes up to 3 minutes ago, on whole minutes, the first time", () => {
    expect(nextWindow(null, now)).toEqual({
      start: "2026-12-19T14:59:00.000Z",
      end: "2026-12-19T15:14:00.000Z",
    });
  });

  it("starts where the last window ended, so a late or skipped run leaves no gap", () => {
    expect(nextWindow("2026-12-19T14:30:00.000Z", now)).toEqual({
      start: "2026-12-19T14:30:00.000Z",
      end: "2026-12-19T15:14:00.000Z",
    });
  });

  it("has nothing to read when the last window already ends there", () => {
    expect(nextWindow("2026-12-19T15:14:00.000Z", now)).toBeNull();
    expect(nextWindow("2026-12-19T15:20:00.000Z", now)).toBeNull();
  });

  it("keeps only the last 24 hours, the most the logs API reads", () => {
    expect(nextWindow("2026-12-10T00:00:00.000Z", now)).toEqual({
      start: "2026-12-18T15:14:00.000Z",
      end: "2026-12-19T15:14:00.000Z",
    });
  });

  it("starts over from the last 15 minutes when the saved end is not a date", () => {
    expect(nextWindow("not a date", now)?.start).toBe("2026-12-19T14:59:00.000Z");
  });
});

describe("log queries", () => {
  const window = { start: "2026-12-19T15:00:00.000Z", end: "2026-12-19T15:15:00.000Z" };

  it("read exactly the window, start included and end excluded", () => {
    for (const sql of [postgresErrorsSql(window), apiErrorsSql(window)]) {
      expect(sql).toContain("timestamp >= toDateTime64('2026-12-19 15:00:00', 6, 'UTC')");
      expect(sql).toContain("timestamp < toDateTime64('2026-12-19 15:15:00', 6, 'UTC')");
      expect(sql).toContain("limit 200");
      expect(sql).toContain("max(timestamp) as last_seen");
      expect(sql).not.toMatch(/select \*|count\(\*\)|unnest/);
    }
  });

  it("read the Postgres errors and the API answers of 400 or more", () => {
    expect(postgresErrorsSql(window)).toContain("source = 'postgres_logs'");
    expect(postgresErrorsSql(window)).toContain("('ERROR', 'FATAL', 'PANIC')");
    expect(apiErrorsSql(window)).toContain("source = 'edge_logs'");
    expect(apiErrorsSql(window)).toContain(
      "toInt32OrZero(log_attributes['response.status_code']) >= 400",
    );
  });

  it("refuse a bound that is not a date, so nothing else reaches the SQL", () => {
    expect(() => postgresErrorsSql({ start: "x' or 1=1 --", end: window.end })).toThrow(
      "invalid window bound",
    );
  });
});

describe("isExpectedPostgresError", () => {
  it.each([
    ["P0001", "insufficient_balance"],
    ["P0001", "window_closed"],
    ["P0001", "slot_exhausted"],
    ["P0001", "booster_unavailable"],
    ["P0001", "daily_open_limit"],
    ["P0001", "rate_limited"],
    ["P0001", "too_long"],
    ["P0001", "unknown_code"],
    ["P0001", "identity refused: the e-mail of the discord account is not verified"],
    ["P0001", "identity refused: the account was confirmed without the link of the mail"],
    ["23505", 'duplicate key value violates unique constraint "contest_entries_unique_email"'],
    ["23505", 'duplicate key value violates unique constraint "profiles_display_name_unique_idx"'],
    ["23514", "display_name_required"],
    [
      "23514",
      'new row for relation "profiles" violates check constraint "profiles_display_name_not_reserved"',
    ],
    ["25P02", "current transaction is aborted, commands ignored until end of transaction block"],
    ["57014", "canceling statement due to user request"],
  ])("ignores %s %s, a refusal the game makes on purpose", (sqlstate, message) => {
    expect(isExpectedPostgresError(pg(sqlstate, message))).toBe(true);
  });

  it.each([
    // The 2026-12-19 outage: a policy read team_members as the player.
    ["42501", "permission denied for table team_members"],
    // A refusal no player action should reach.
    ["P0001", "not authenticated"],
    ["P0001", "no_available_booster"],
    // CYR-136: a showcase card in two slots.
    [
      "23505",
      'duplicate key value violates unique constraint "profile_showcase_slots_card_unique"',
    ],
    ["57014", "canceling statement due to statement timeout"],
    ["42P07", 'relation "site_settings" already exists'],
    ["XX000", "anything unknown"],
  ])("alerts on %s %s", (sqlstate, message) => {
    expect(isExpectedPostgresError(pg(sqlstate, message))).toBe(false);
  });
});

describe("isAlertingApiError", () => {
  it.each([
    [500, "/rest/v1/rpc/open_booster_shop_slot"],
    [502, "/auth/v1/token"],
    [503, "/storage/v1/object/card-art/x.webp"],
    [403, "/rest/v1/profiles"],
    [401, "/rest/v1/user_cards"],
    [404, "/rest/v1/rpc/get_booster_shop_offer"],
    [403, "/storage/v1/object/profile-banners/a/b.webp"],
  ])("alerts on %i %s", (status, path) => {
    expect(isAlertingApiError(api(status, "GET", path))).toBe(true);
  });

  it.each([
    // Their cause is a Postgres error, read and sorted on its own.
    [400, "/rest/v1/rpc/open_booster_shop_slot"],
    [409, "/rest/v1/contest_entries"],
    // A player's mistake or a known limit.
    [400, "/auth/v1/token"],
    [429, "/auth/v1/signup"],
    [403, "/auth/v1/logout"],
    [422, "/auth/v1/signup"],
    [413, "/storage/v1/upload/resumable"],
    [404, "/storage/v1/object/public/card-art/missing.webp"],
    [400, "/storage/v1/bucket/card-art/lifecycle"],
  ])("ignores %i %s", (status, path) => {
    expect(isAlertingApiError(api(status, "POST", path))).toBe(false);
  });
});

describe("alertingApiErrors", () => {
  const WEBSOCKET = "/realtime/v1/websocket";

  it("ignores one or two failed websocket openings: the client reconnects by itself", () => {
    // The 2026-12-22 alert: a single 502, connected again a second later.
    expect(alertingApiErrors([api(502, "GET", WEBSOCKET, 1)])).toEqual([]);
    expect(alertingApiErrors([api(502, "GET", WEBSOCKET, 2)])).toEqual([]);
  });

  it("alerts from three failed websocket openings in the window", () => {
    const rows = [api(502, "GET", WEBSOCKET, 3)];
    expect(alertingApiErrors(rows)).toEqual(rows);
  });

  it("counts the websocket's 5xx together, whatever their status, and not its 4xx", () => {
    const failures = [api(502, "GET", WEBSOCKET, 2), api(503, "GET", WEBSOCKET, 1)];
    expect(alertingApiErrors(failures)).toEqual(failures);
    expect(
      alertingApiErrors([api(502, "GET", WEBSOCKET, 2), api(401, "GET", WEBSOCKET, 9)]),
    ).toEqual([]);
  });

  it("still alerts on a single 5xx of any other path, with or without a websocket failure", () => {
    const failure = api(502, "POST", "/auth/v1/token", 1);
    const realtimeApi = api(500, "POST", "/realtime/v1/api/broadcast", 1);
    expect(alertingApiErrors([api(502, "GET", WEBSOCKET, 1), failure, realtimeApi])).toEqual([
      failure,
      realtimeApi,
    ]);
  });
});

describe("buildAlert", () => {
  const window = { start: "2026-12-19T15:00:00.000Z", end: "2026-12-19T15:15:00.000Z" };
  const logsUrl = "https://supabase.com/dashboard/project/ref/logs/explorer";

  it("sends nothing when every error of the window is expected", () => {
    expect(
      buildAlert({
        window,
        postgres: [pg("P0001", "insufficient_balance", 4)],
        api: [api(400, "POST", "/rest/v1/rpc/open_booster_shop_slot", 4)],
        logsUrl,
        roleId: "123",
      }),
    ).toBeNull();
  });

  it("sends nothing for a single failed websocket opening", () => {
    expect(
      buildAlert({
        window,
        postgres: [],
        api: [api(502, "GET", "/realtime/v1/websocket")],
        logsUrl,
        roleId: "123",
      }),
    ).toBeNull();
  });

  it("lists the unexpected errors, most frequent first, without the expected ones", () => {
    const alert = buildAlert({
      window,
      postgres: [
        pg("P0001", "insufficient_balance", 50),
        pg("42P07", 'relation "x" already exists', 1),
        pg("42501", "permission denied for table team_members", 57),
      ],
      api: [api(429, "POST", "/auth/v1/signup", 9), api(403, "GET", "/rest/v1/profiles", 50)],
      logsUrl,
      roleId: undefined,
    });

    expect(alert?.embeds[0].title).toBe("19/12/2026 · 16:00 → 16:15 (heure de Paris)");
    expect(alert?.embeds[0].url).toBe(logsUrl);
    expect(alert?.embeds[0].description).toBe(
      [
        "**Postgres**",
        "`57 ×` 42501 · permission denied for table team_members · dernière 16:10",
        '`1 ×` 42P07 · relation "x" already exists · dernière 16:10',
        "",
        "**API**",
        "`50 ×` 403 GET /rest/v1/profiles · dernière 16:10",
      ].join("\n"),
    );
  });

  it("gives each error's last time in Paris, so an error that has stopped shows it", () => {
    // The 2026-12-20 alert: a window of 00:47 → 03:24 in Paris, errors last seen at 01:19.
    const alert = buildAlert({
      window: { start: "2026-12-19T23:47:00.000Z", end: "2026-12-20T02:24:00.000Z" },
      postgres: [],
      api: [api(404, "GET", "/rest/v1/player_tutorials", 25, "2026-12-20T00:19:47.858000")],
      logsUrl,
      roleId: undefined,
    });
    expect(alert?.embeds[0].description).toContain(
      "`25 ×` 404 GET /rest/v1/player_tutorials · dernière 01:19",
    );
  });

  it("dates the last time when it is not on the day the window ends", () => {
    const alert = buildAlert({
      window: { start: "2026-12-19T22:50:00.000Z", end: "2026-12-19T23:05:00.000Z" },
      postgres: [pg("XX000", "boom", 1, "2026-12-19T22:58:00.000000")],
      api: [],
      logsUrl,
      roleId: undefined,
    });
    expect(alert?.embeds[0].description).toContain(
      "`1 ×` XX000 · boom · dernière 19/12/2026 23:58",
    );
  });

  it("mentions the owners' role only when its ID is numeric", () => {
    const rows = { window, postgres: [pg("XX000", "boom")], api: [], logsUrl };

    const withRole = buildAlert({ ...rows, roleId: "123456789" });
    expect(withRole?.content).toBe("<@&123456789>");
    expect(withRole?.allowed_mentions).toEqual({ parse: [], roles: ["123456789"] });

    for (const roleId of [undefined, "", "@everyone", "12 34"]) {
      const alert = buildAlert({ ...rows, roleId });
      expect(alert?.content).toBeUndefined();
      expect(alert?.allowed_mentions).toEqual({ parse: [], roles: [] });
    }
  });

  it("shows 10 lines per section and counts the rest, within Discord's limits", () => {
    const many = Array.from({ length: 25 }, (_, i) =>
      pg("XX000", `error ${i} ${"x".repeat(400)}`, 25 - i),
    );
    const alert = buildAlert({ window, postgres: many, api: [], logsUrl, roleId: undefined });
    const description = alert!.embeds[0].description;

    expect(description.split("\n").filter((line) => line.startsWith("`"))).toHaveLength(10);
    expect(description).toContain("… et 15 autres");
    expect(description.length).toBeLessThanOrEqual(4096);
  });

  const titleOf = (start: string, end: string) =>
    buildAlert({
      window: { start, end },
      postgres: [pg("XX000", "boom")],
      api: [],
      logsUrl,
      roleId: undefined,
    })?.embeds[0].title;

  it("names both days when the window crosses midnight in Paris", () => {
    expect(titleOf("2026-12-19T22:50:00.000Z", "2026-12-19T23:05:00.000Z")).toBe(
      "19/12/2026 · 23:50 → 20/12/2026 00:05 (heure de Paris)",
    );
  });

  it("gives the time in Paris in summer too (UTC+2)", () => {
    expect(titleOf("2026-07-01T12:00:00.000Z", "2026-07-01T12:15:00.000Z")).toBe(
      "01/07/2026 · 14:00 → 14:15 (heure de Paris)",
    );
  });
});
