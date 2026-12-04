import { describe, expect, it } from "vitest";
import { comingSoonRedirectPath } from "@/lib/coming-soon/gate";

describe("comingSoonRedirectPath", () => {
  it.each([
    ["/fr/cards", undefined, "/fr/coming-soon"],
    ["/en/boosters", undefined, "/en/coming-soon"],
    ["/fr", undefined, "/fr/coming-soon"],
    ["/", undefined, "/fr/coming-soon"],
    ["/", "en", "/en/coming-soon"],
    ["/fr/cards", "en", "/fr/coming-soon"],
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
  ])("does not redirect %s", (pathname) => {
    expect(comingSoonRedirectPath(pathname, undefined)).toBeNull();
  });
});
