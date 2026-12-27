import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// Reads what `next build` decided: a page without a session read is prerendered, so served from
// cache. Runs after the build in CI (the `quality` job); skipped when there is no build.
const manifestPath = path.join(process.cwd(), ".next", "prerender-manifest.json");
const built = existsSync(manifestPath);

describe("prerendered routes", () => {
  it.skipIf(!built && !process.env.CI)("prerenders the legal pages, in both languages", () => {
    // In CI a missing build is a failure, not a skip.
    expect(built, ".next/prerender-manifest.json is missing: run `next build` first").toBe(true);
    const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as {
      routes: Record<string, unknown>;
      dynamicRoutes: Record<string, unknown>;
    };
    const prerendered = Object.keys(manifest.routes);
    expect(prerendered).toContain("/fr/legal/cookies");
    expect(prerendered).toContain("/en/legal/cookies");
  });

  // The page reads the booster values on every visit (CYR-104): it cannot be prerendered.
  it.skipIf(!built && !process.env.CI)("does not prerender the draw transparency page", () => {
    expect(built, ".next/prerender-manifest.json is missing: run `next build` first").toBe(true);
    const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as {
      routes: Record<string, unknown>;
    };
    const prerendered = Object.keys(manifest.routes);
    expect(prerendered).not.toContain("/fr/legal/draw-transparency");
    expect(prerendered).not.toContain("/en/legal/draw-transparency");
  });

  // The sitemap is rebuilt at most once an hour (`revalidate = 3600` in app/sitemap.ts).
  it.skipIf(!built && !process.env.CI)("revalidates the sitemap every hour", () => {
    expect(built, ".next/prerender-manifest.json is missing: run `next build` first").toBe(true);
    const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as {
      routes: Record<string, { initialRevalidateSeconds: number | false }>;
    };
    expect(manifest.routes["/sitemap.xml"].initialRevalidateSeconds).toBe(3600);
  });

  // The card page is rendered once without session then served from cache (ISR, CYR-143): it is a
  // dynamic route of the manifest (rendered on demand, then kept), no longer a per-request page.
  it.skipIf(!built && !process.env.CI)("serves the card page as an ISR route", () => {
    expect(built, ".next/prerender-manifest.json is missing: run `next build` first").toBe(true);
    const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as {
      dynamicRoutes: Record<string, unknown>;
    };
    expect(Object.keys(manifest.dynamicRoutes)).toContain("/[locale]/cards/[slug]");
  });

  // The home page holds no player data and reads no data (CYR-144): built once, served from cache.
  it.skipIf(!built && !process.env.CI)("prerenders the home page, in both languages", () => {
    expect(built, ".next/prerender-manifest.json is missing: run `next build` first").toBe(true);
    const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as {
      routes: Record<string, unknown>;
    };
    const prerendered = Object.keys(manifest.routes);
    expect(prerendered).toContain("/fr");
    expect(prerendered).toContain("/en");
  });

  // The catalogue is read without session and filtered by the browser (CYR-144): built once, then
  // rebuilt at most once an hour for the cards changed outside the app.
  it.skipIf(!built && !process.env.CI)(
    "prerenders the catalogue and revalidates it every hour",
    () => {
      expect(built, ".next/prerender-manifest.json is missing: run `next build` first").toBe(true);
      const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as {
        routes: Record<string, { initialRevalidateSeconds: number | false }>;
      };
      expect(manifest.routes["/fr/cards"]?.initialRevalidateSeconds).toBe(3600);
      expect(manifest.routes["/en/cards"]?.initialRevalidateSeconds).toBe(3600);
    },
  );
});
