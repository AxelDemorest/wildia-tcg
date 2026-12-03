import { describe, expect, it } from "vitest";
import { maintenanceRewritePath } from "@/lib/maintenance/rewrite";

describe("maintenanceRewritePath", () => {
  it.each([
    ["/fr/cards", undefined, "/fr/maintenance"],
    ["/en/boosters", undefined, "/en/maintenance"],
    ["/fr", undefined, "/fr/maintenance"],
    ["/", undefined, "/fr/maintenance"],
    ["/players", undefined, "/fr/maintenance"],
    ["/", "en", "/en/maintenance"],
    ["/fr/cards", "en", "/fr/maintenance"],
    ["/unknown/page", "de", "/fr/maintenance"],
  ])("rewrites %j (cookie %j) to %j", (pathname, cookie, expected) => {
    expect(maintenanceRewritePath(pathname, cookie)).toBe(expected);
  });

  it.each(["/fr/maintenance", "/en/maintenance", "/fr/maintenance/"])(
    "does not rewrite %s",
    (pathname) => {
      expect(maintenanceRewritePath(pathname, undefined)).toBeNull();
    },
  );
});
