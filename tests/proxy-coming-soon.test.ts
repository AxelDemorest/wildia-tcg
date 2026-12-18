import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TeamRole } from "@/lib/auth/staff-session";
import { CURRENT_LEGAL_VERSION } from "@/lib/legal/legal-version";

// The real proxy and updateSession, with Supabase replaced: the session, the mode
// (site_settings), the team role and the accepted CGU version are set by each test.
const state = vi.hoisted(() => ({
  user: null as { id: string } | null,
  comingSoon: true,
  role: null as TeamRole | null,
}));

vi.mock("@supabase/ssr", () => ({
  createServerClient: () => ({
    auth: { getUser: async () => ({ data: { user: state.user } }) },
  }),
}));
vi.mock("@/lib/supabase/site-settings", () => ({
  isComingSoon: async () => state.comingSoon,
}));
vi.mock("@/lib/supabase/admin", () => ({ createServiceClient: () => ({}) }));
vi.mock("@/lib/supabase/team-role", () => ({
  readTeamRole: vi.fn(async () => state.role),
}));
vi.mock("@/lib/supabase/accepted-version", () => ({
  readAcceptedVersion: async () => CURRENT_LEGAL_VERSION,
}));

import proxy from "@/proxy";
import { readTeamRole } from "@/lib/supabase/team-role";

beforeEach(() => {
  vi.stubEnv("MAINTENANCE_MODE", "false");
  state.user = null;
  state.comingSoon = true;
  state.role = null;
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

function comingSoonRedirectLocation(response: Response): string | null {
  const location = response.headers.get("location");
  if (!location) return null;
  return new URL(location, "http://localhost:3000").pathname;
}

const get = (path: string) => proxy(new NextRequest(`http://localhost:3000${path}`));

describe("proxy in coming-soon mode", () => {
  it.each([["/fr/legal/.%09./boosters"], ["/fr/auth/.%09./boosters"], ["/fr/legal/.%09."]])(
    "redirects the tab-obfuscated dot-segment path %s to coming-soon",
    async (path) => {
      const response = await get(path);

      expect(response.headers.get("x-middleware-rewrite")).toBeNull();
      expect(comingSoonRedirectLocation(response)).toBe("/fr/coming-soon");
    },
  );

  it("keeps /fr/legal/terms reachable", async () => {
    const response = await get("/fr/legal/terms");

    expect(response.headers.get("location")).toBeNull();
    expect([301, 302, 303, 307, 308]).not.toContain(response.status);
  });

  // As on dev: a path with no locale goes to coming-soon at once, not through next-intl's redirect.
  it("sends the unprefixed /legal/terms straight to coming-soon, as before", async () => {
    expect(comingSoonRedirectLocation(await get("/legal/terms"))).toBe("/fr/coming-soon");
  });

  it("keeps the login reachable, so a super administrateur can sign in", async () => {
    const response = await get("/fr/login");

    expect(response.headers.get("location")).toBeNull();
  });

  it("sends a visitor to coming-soon", async () => {
    expect(comingSoonRedirectLocation(await get("/en/boosters"))).toBe("/en/coming-soon");
  });

  it("lets a signed-in super administrateur see the site", async () => {
    state.user = { id: "boss" };
    state.role = "super_admin";

    const response = await get("/fr/boosters");

    expect(response.headers.get("location")).toBeNull();
    expect(readTeamRole).toHaveBeenCalledWith({}, "boss");
  });

  it.each<TeamRole | null>(["moderator", "viewer", null])(
    "sends a signed-in %s to coming-soon",
    async (role) => {
      state.user = { id: "member" };
      state.role = role;

      expect(comingSoonRedirectLocation(await get("/fr/boosters"))).toBe("/fr/coming-soon");
    },
  );

  it("redirects a Server Action POST too, not only page reads", async () => {
    const response = await proxy(
      new NextRequest("http://localhost:3000/fr/boosters", { method: "POST" }),
    );

    expect(comingSoonRedirectLocation(response)).toBe("/fr/coming-soon");
  });
});

describe("proxy with coming-soon mode off", () => {
  it("lets a visitor see the site without reading any role", async () => {
    state.comingSoon = false;
    state.user = { id: "player" };

    const response = await get("/fr/boosters");

    expect(response.headers.get("location")).toBeNull();
    expect(readTeamRole).not.toHaveBeenCalled();
  });
});
