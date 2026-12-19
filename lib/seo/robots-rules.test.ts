import { describe, expect, it } from "vitest";
import { robotsDisallowPaths } from "@/lib/seo/robots-rules";

describe("robotsDisallowPaths", () => {
  const paths = robotsDisallowPaths();

  it("keeps crawlers out of admin, auth and player pages", () => {
    expect(paths).toEqual(
      expect.arrayContaining(["/fr/admin", "/en/login", "/fr/players", "/fr/boosters/opening"]),
    );
  });

  it("does not hide coming-soon, so Google can recrawl the noindex or the redirect", () => {
    expect(paths.some((path) => path.includes("coming-soon"))).toBe(false);
  });
});
