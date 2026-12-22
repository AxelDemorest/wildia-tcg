import { describe, expect, it } from "vitest";

/**
 * Mirrors `config.matcher` in `proxy.ts`. SEO crawlers must not hit next-intl on these paths.
 */
const MIDDLEWARE_PATH = /^\/((?!_next\/static|_next\/image|favicon\.ico|robots\.txt|sitemap\.xml|.*\.(?:svg|png|jpg|jpeg|gif|webp|xml|txt|[mM][pP]3)$).*)$/;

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