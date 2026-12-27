import { beforeEach, describe, expect, it, vi } from "vitest";

const calls: string[] = [];
vi.mock("next/cache", () => ({
  revalidatePath: (path: string) => calls.push(`revalidate ${path}`),
  refresh: () => calls.push("refresh"),
}));

import { refreshCardPages } from "@/server/cards/refresh-card-pages";

// An admin change to a card (rename, image, framing) shows on its page and in the catalogue grid,
// both served from cache: both are purged, then the admin page is refreshed.
describe("refreshCardPages", () => {
  beforeEach(() => {
    calls.length = 0;
  });

  it("purges the card page and the catalogue in every locale, then refreshes the admin page", () => {
    refreshCardPages("lynx");

    expect(calls.slice(0, -1).sort()).toEqual([
      "revalidate /en/cards",
      "revalidate /en/cards/lynx",
      "revalidate /fr/cards",
      "revalidate /fr/cards/lynx",
    ]);
    expect(calls.at(-1)).toBe("refresh");
  });
});
