import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// updateSession needs Supabase: hand back the response it receives.
vi.mock("@/lib/supabase/middleware", () => ({
  updateSession: vi.fn(async (_request: NextRequest, response: Response) => response),
}));

import proxy from "@/proxy";

beforeEach(() => {
  vi.stubEnv("COMING_SOON_MODE", "true");
  vi.stubEnv("MAINTENANCE_MODE", "false");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

function comingSoonRedirectLocation(response: Response): string | null {
  const location = response.headers.get("location");
  if (!location) return null;
  return new URL(location, "http://localhost:3000").pathname;
}

describe("proxy in coming-soon mode", () => {
  it.each([["/fr/legal/.%09./boosters"], ["/fr/auth/.%09./boosters"], ["/fr/legal/.%09."]])(
    "redirects the tab-obfuscated dot-segment path %s to coming-soon",
    async (path) => {
      const response = await proxy(new NextRequest(`http://localhost:3000${path}`));

      expect(response.headers.get("x-middleware-rewrite")).toBeNull();
      expect(comingSoonRedirectLocation(response)).toBe("/fr/coming-soon");
    },
  );

  it("keeps /fr/legal/terms reachable", async () => {
    const response = await proxy(new NextRequest("http://localhost:3000/fr/legal/terms"));

    expect(response.headers.get("location")).toBeNull();
    expect([301, 302, 303, 307, 308]).not.toContain(response.status);
  });

  // As on dev: a path with no locale goes to coming-soon at once, not through next-intl's redirect.
  it("sends the unprefixed /legal/terms straight to coming-soon, as before", async () => {
    const response = await proxy(new NextRequest("http://localhost:3000/legal/terms"));

    expect(comingSoonRedirectLocation(response)).toBe("/fr/coming-soon");
  });
});
