import { describe, expect, it, vi } from "vitest";
import type { TeamRole } from "@/lib/auth/staff-session";
import {
  comingSoonRedirectPath,
  runComingSoonGate,
  type ComingSoonGateDeps,
} from "@/lib/coming-soon/gate";

describe("comingSoonRedirectPath", () => {
  it.each([
    ["/fr/cards", undefined, "/fr/coming-soon"],
    ["/en/boosters", undefined, "/en/coming-soon"],
    ["/fr", undefined, "/fr/coming-soon"],
    ["/", undefined, "/fr/coming-soon"],
    ["/", "en", "/en/coming-soon"],
    ["/fr/cards", "en", "/fr/coming-soon"],
    ["/fr/signup", undefined, "/fr/coming-soon"],
    ["/fr/admin", undefined, "/fr/coming-soon"],
    // Only the login page itself is open, not what sits under it.
    ["/fr/login/x", undefined, "/fr/coming-soon"],
    // A path with no locale is judged as typed: next-intl redirects it, then it is judged again.
    ["/login", undefined, "/fr/coming-soon"],
  ])("redirects %j (cookie %j) to %j", (pathname, cookie, expected) => {
    expect(comingSoonRedirectPath(pathname, cookie)).toBe(expected);
  });

  it.each([
    "/fr/coming-soon",
    "/en/coming-soon",
    "/fr/coming-soon/",
    "/fr/legal/legal-notice",
    "/en/legal/cookies",
    "/fr/auth/callback",
    "/en/auth/confirm",
    "/fr/login",
    "/en/login/",
  ])("does not redirect %s", (pathname) => {
    expect(comingSoonRedirectPath(pathname, undefined)).toBeNull();
  });
});

function deps({ on = true, role = null }: { on?: boolean; role?: TeamRole | null | Error } = {}) {
  return {
    isComingSoon: vi.fn(async () => on),
    readTeamRole: vi.fn(async () => {
      if (role instanceof Error) throw role;
      return role;
    }),
    logError: vi.fn(),
  } satisfies ComingSoonGateDeps;
}

const request = (pathname: string, userId: string | null = null) => ({
  pathname,
  localeCookie: undefined,
  userId,
});

describe("runComingSoonGate", () => {
  it("lets everyone through while the mode is off, without reading any role", async () => {
    const d = deps({ on: false });

    expect(await runComingSoonGate(request("/fr/cards", "user-1"), d)).toBeNull();
    expect(d.readTeamRole).not.toHaveBeenCalled();
  });

  it("sends a visitor to coming-soon while the mode is on", async () => {
    const d = deps();

    expect(await runComingSoonGate(request("/en/boosters"), d)).toBe("/en/coming-soon");
    expect(d.readTeamRole).not.toHaveBeenCalled();
  });

  it("lets a super administrateur see the site while the mode is on", async () => {
    const d = deps({ role: "super_admin" });

    expect(await runComingSoonGate(request("/fr/cards", "boss"), d)).toBeNull();
    expect(d.readTeamRole).toHaveBeenCalledWith("boss");
  });

  it.each<TeamRole | null>(["moderator", "viewer", null])(
    "sends a signed-in %s to coming-soon like the public",
    async (role) => {
      expect(await runComingSoonGate(request("/fr/cards", "user-2"), deps({ role }))).toBe(
        "/fr/coming-soon",
      );
    },
  );

  it("keeps the site closed when the role cannot be read, and logs the failure", async () => {
    const failure = new Error("service key missing");
    const d = deps({ role: failure });

    expect(await runComingSoonGate(request("/fr/cards", "boss"), d)).toBe("/fr/coming-soon");
    expect(d.logError).toHaveBeenCalledWith(failure);
  });

  it("reads neither the mode nor the role for an exempt path", async () => {
    const d = deps();

    expect(await runComingSoonGate(request("/fr/login", "user-3"), d)).toBeNull();
    expect(d.isComingSoon).not.toHaveBeenCalled();
    expect(d.readTeamRole).not.toHaveBeenCalled();
  });
});
