import { describe, expect, it } from "vitest";
import { aggregateFarmRate, computeFarmAccrual } from "@/lib/economy/compute-farm-accrual";
import {
  DEFAULT_FARM_PALIERS,
  collectionDebitPerHour,
  heldPaliers,
  palierFactor,
  palierName,
  visiblePalierTag,
} from "@/lib/economy/farm-paliers";

describe("collection debit", () => {
  it("is the hourly farm of owned species at factor 1, duplicates counted once", () => {
    const rate = aggregateFarmRate([
      { farmRateBase: 0.5, quantity: 3 },
      { farmRateBase: 0.25, quantity: 1 },
    ]);
    expect(collectionDebitPerHour(rate)).toBe(2700);
  });

  it("is 0 when the binder is empty", () => {
    expect(collectionDebitPerHour(0)).toBe(0);
  });
});

describe("held paliers", () => {
  it("holds none below the first threshold, with factor 1", () => {
    expect(heldPaliers(0, DEFAULT_FARM_PALIERS)).toEqual([]);
    expect(heldPaliers(249, DEFAULT_FARM_PALIERS)).toEqual([]);
    expect(palierFactor(249, DEFAULT_FARM_PALIERS)).toBe(1);
  });

  it("holds every palier whose threshold is reached, including skipped ones", () => {
    const held = heldPaliers(1000, DEFAULT_FARM_PALIERS);
    expect(held.map((palier) => palier.id)).toEqual([1, 2, 3]);
    expect(palierFactor(1000, DEFAULT_FARM_PALIERS)).toBe(0.75);
  });

  it("holds a palier at the exact threshold", () => {
    expect(heldPaliers(250, DEFAULT_FARM_PALIERS).map((palier) => palier.id)).toEqual([1]);
    expect(palierFactor(250, DEFAULT_FARM_PALIERS)).toBe(0.92);
  });

  it("drops a palier as soon as debit falls below its threshold", () => {
    expect(heldPaliers(549, DEFAULT_FARM_PALIERS).map((palier) => palier.id)).toEqual([1]);
    expect(palierFactor(549, DEFAULT_FARM_PALIERS)).toBe(0.92);
  });

  it("does not keep a palier just because it was once reached", () => {
    expect(heldPaliers(1000, DEFAULT_FARM_PALIERS).map((palier) => palier.id)).toEqual([1, 2, 3]);
    expect(heldPaliers(200, DEFAULT_FARM_PALIERS)).toEqual([]);
  });

  it("uses only the highest held palier's factor, without stacking", () => {
    expect(palierFactor(2400, DEFAULT_FARM_PALIERS)).toBe(0.5);
    expect(0.92 * 0.85 * 0.75 * 0.63 * 0.52 * 0.5).not.toBe(0.5);
  });

  it("does not move paliers when the global farm multiplier changes", () => {
    const debit = collectionDebitPerHour(0.1);
    expect(heldPaliers(debit, DEFAULT_FARM_PALIERS).map((palier) => palier.id)).toEqual([1]);
    expect(computeFarmAccrual(0.1, 3600, 2, palierFactor(debit, DEFAULT_FARM_PALIERS))).toBe(
      Math.floor(0.1 * 3600 * 2 * 0.92),
    );
  });
});

describe("farm credit with palier factor", () => {
  it("applies the global multiplier and the palier factor", () => {
    expect(computeFarmAccrual(1, 3600, 2, 0.95)).toBe(Math.floor(1 * 3600 * 2 * 0.95));
  });

  it("applies the current palier factor to the whole lazy interval, capped at 3 hours", () => {
    expect(computeFarmAccrual(1, 4 * 3600, 1, 0.56)).toBe(Math.floor(1 * 3 * 3600 * 0.56));
  });

  it("can lower hourly credit when a palier is crossed", () => {
    const before = computeFarmAccrual(249 / 3600, 3600, 1, palierFactor(249, DEFAULT_FARM_PALIERS));
    const after = computeFarmAccrual(250 / 3600, 3600, 1, palierFactor(250, DEFAULT_FARM_PALIERS));
    expect(before).toBe(249);
    expect(after).toBe(Math.floor(250 * 0.92));
    expect(after).toBeLessThan(before);
  });
});

describe("seeded paliers", () => {
  it("ships the six default paliers of the spec", () => {
    expect(DEFAULT_FARM_PALIERS).toEqual([
      {
        id: 1,
        thresholdCoinsPerHour: 250,
        factor: 0.92,
        nameFr: "Naturaliste",
        nameEn: "Naturalist",
      },
      { id: 2, thresholdCoinsPerHour: 550, factor: 0.85, nameFr: "Zoologiste", nameEn: "Zoologist" },
      { id: 3, thresholdCoinsPerHour: 1000, factor: 0.75, nameFr: "Écologue", nameEn: "Ecologist" },
      { id: 4, thresholdCoinsPerHour: 1200, factor: 0.63, nameFr: "Vigie", nameEn: "Lookout" },
      { id: 5, thresholdCoinsPerHour: 1600, factor: 0.52, nameFr: "Guide", nameEn: "Guide" },
      {
        id: 6,
        thresholdCoinsPerHour: 2400,
        factor: 0.5,
        nameFr: "Biologiste",
        nameEn: "Biologist",
      },
    ]);
  });

  it("keeps the last factor at least 0.50 and never lowers credit at a threshold", () => {
    expect(DEFAULT_FARM_PALIERS.at(-1)?.factor).toBeGreaterThanOrEqual(0.5);
    const credits = DEFAULT_FARM_PALIERS.map(
      (palier) => palier.thresholdCoinsPerHour * palier.factor,
    );
    for (let index = 1; index < credits.length; index += 1) {
      expect(credits[index]).toBeGreaterThanOrEqual(credits[index - 1]!);
    }
  });
});

describe("palier tag", () => {
  it("shows no tag until the owner chooses one", () => {
    expect(
      visiblePalierTag({
        chosenPalierId: null,
        debitPerHour: 1000,
        paliers: DEFAULT_FARM_PALIERS,
        locale: "fr",
        profileVisible: true,
        authorIsSuperAdmin: false,
      }),
    ).toBeNull();
  });

  it("shows the chosen held palier in the viewer's language", () => {
    expect(
      visiblePalierTag({
        chosenPalierId: 2,
        debitPerHour: 1000,
        paliers: DEFAULT_FARM_PALIERS,
        locale: "fr",
        profileVisible: true,
        authorIsSuperAdmin: false,
      }),
    ).toBe("Zoologiste");
    expect(palierName(DEFAULT_FARM_PALIERS[1], "en")).toBe("Zoologist");
  });

  it("hides a tag whose palier is no longer held, with no fallback", () => {
    expect(
      visiblePalierTag({
        chosenPalierId: 3,
        debitPerHour: 549,
        paliers: DEFAULT_FARM_PALIERS,
        locale: "fr",
        profileVisible: true,
        authorIsSuperAdmin: false,
      }),
    ).toBeNull();
  });

  it("keeps a lower chosen tag when a higher palier is gained", () => {
    expect(
      visiblePalierTag({
        chosenPalierId: 1,
        debitPerHour: 1000,
        paliers: DEFAULT_FARM_PALIERS,
        locale: "en",
        profileVisible: true,
        authorIsSuperAdmin: false,
      }),
    ).toBe("Naturalist");
  });

  it("hides the tag when the profile is private or the author is a super administrator", () => {
    const chosen = {
      chosenPalierId: 1,
      debitPerHour: 250,
      paliers: DEFAULT_FARM_PALIERS,
      locale: "fr" as const,
    };
    expect(
      visiblePalierTag({ ...chosen, profileVisible: false, authorIsSuperAdmin: false }),
    ).toBeNull();
    expect(
      visiblePalierTag({ ...chosen, profileVisible: true, authorIsSuperAdmin: true }),
    ).toBeNull();
  });
});
