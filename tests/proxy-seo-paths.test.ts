import { describe, expect, it, vi } from "vitest";
import { config } from "@/proxy";

// Only the matcher is read: the session refresh (server-only code) is not loaded.
vi.mock("@/lib/supabase/middleware", () => ({ updateSession: vi.fn() }));

/**
 * Mirrors `config.matcher` in `proxy.ts`. SEO crawlers must not hit next-intl on these paths.
 */
const MIDDLEWARE_PATH =
  /^\/((?!_next\/static|_next\/image|favicon\.ico|robots\.txt|sitemap\.xml|.*\.(?:svg|png|jpg|jpeg|gif|webp|xml|txt|[mM][pP]3)$).*)$/;

function proxyRunsFor(pathname: string): boolean {
  return MIDDLEWARE_PATH.test(pathname);
}

describe("proxy matcher and SEO paths", () => {
  it("does not run on robots.txt or sitemap.xml", () => {
    expect(proxyRunsFor("/robots.txt")).toBe(false);
    expect(proxyRunsFor("/sitemap.xml")).toBe(false);
  });

  it("does not run on the ambiance mp3", () => {
    expect(proxyRunsFor("/audio/background_ambiance_wildia.MP3")).toBe(false);
    expect(proxyRunsFor("/audio/background_ambiance_wildia.mp3")).toBe(false);
  });

  it("still runs on localized site routes", () => {
    expect(proxyRunsFor("/fr")).toBe(true);
    expect(proxyRunsFor("/fr/cards")).toBe(true);
    expect(proxyRunsFor("/boosters")).toBe(true);
  });
});

describe("proxy matcher and the site stats route", () => {
  // The real matcher of proxy.ts: a request the proxy runs for goes through the session refresh
  // and gets a Set-Cookie, which keeps the CDN from caching the response.
  const [matcher] = config.matcher;
  const runsFor = (pathname: string) => new RegExp(`^${matcher}$`).test(pathname);

  it("does not run on /api/site-stats, so its response stays cacheable by the CDN", () => {
    expect(runsFor("/api/site-stats")).toBe(false);
  });

  it("still runs on pages that merely start with the same letters", () => {
    expect(runsFor("/fr/cards")).toBe(true);
    expect(runsFor("/api/other")).toBe(true);
    expect(runsFor("/api/site-stats-x")).toBe(true);
  });
});
