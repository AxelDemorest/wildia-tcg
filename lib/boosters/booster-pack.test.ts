import { describe, expect, it } from "vitest";
import { boosterGallery, boosterPackLook, drawPackSlug } from "./booster-pack";

describe("boosterPackLook(slug)", () => {
  it.each(["standard", "premium", "elite", "prestige", "apex", "relic"] as const)(
    "gives the %s booster its own look",
    (slug) => {
      expect(boosterPackLook(slug)).toBe(slug);
    },
  );

  it("falls back to the standard look for an unknown slug", () => {
    expect(boosterPackLook("some-future-booster")).toBe("standard");
  });
});

describe("boosterGallery(boosters)", () => {
  it("lists the known looks in ladder order, then any other active définition", () => {
    expect(
      boosterGallery([
        { slug: "relic", slots: 5, costCoins: 25000 },
        { slug: "standard", slots: 5, costCoins: 150 },
        { slug: "seasonal", slots: 6, costCoins: 800 },
      ]),
    ).toEqual([
      { slug: "standard", slots: 5, costCoins: 150 },
      { slug: "premium", slots: 5, costCoins: null },
      { slug: "elite", slots: 5, costCoins: null },
      { slug: "prestige", slots: 5, costCoins: null },
      { slug: "apex", slots: 5, costCoins: null },
      { slug: "relic", slots: 5, costCoins: 25000 },
      { slug: "seasonal", slots: 6, costCoins: 800 },
    ]);
  });
});

describe("drawPackSlug(booster)", () => {
  it.each([
    [{ slug: "premium" }, "premium"],
    [null, "standard"],
  ])("gives the pack of a draw whose booster is %j the slug %s", (booster, slug) => {
    expect(drawPackSlug(booster)).toBe(slug);
  });
});
