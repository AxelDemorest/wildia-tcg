import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
// A plain function, not a vi.fn(): vitest 4 reports the rejected promise of a vi.fn() as the
// test's own error even when the code under test catches it.
let readStats: () => Promise<unknown> = async () => null;
vi.mock("@/server/stats/site-stats", () => ({ getSiteStats: () => readStats() }));

import { GET, revalidate } from "@/app/api/site-stats/route";

// The `s-maxage=60` header is set by Next from `revalidate` (checked on the real route in
// e2e/page-cache.spec.ts): the handler must keep that value and add no header that overrides it.
// The route is prerendered and cached for a minute: an unreadable database must not make it
// answer an error status (which would turn the route dynamic), but an empty body the bar ignores.
describe("GET /api/site-stats", () => {
  beforeEach(() => {
    readStats = async () => null;
  });

  it("revalidates every 60 seconds", () => {
    expect(revalidate).toBe(60);
  });

  it("answers the three counters", async () => {
    readStats = async () => ({ boostersOpenedToday: 3, players: 12, species: 150 });

    const response = await GET();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ boostersOpenedToday: 3, players: 12, species: 150 });
  });

  it("answers 200 with a null body when the stats are unavailable", async () => {
    readStats = async () => null;

    const response = await GET();

    expect(response.status).toBe(200);
    expect(await response.json()).toBeNull();
    expect(response.headers.get("Cache-Control")).toBeNull();
  });

  it("answers 200 with a null body when reading the stats throws", async () => {
    readStats = async () => {
      throw new Error("db unreachable");
    };

    const response = await GET();

    expect(response.status).toBe(200);
    expect(await response.json()).toBeNull();
    expect(response.headers.get("Cache-Control")).toBeNull();
  });
});
