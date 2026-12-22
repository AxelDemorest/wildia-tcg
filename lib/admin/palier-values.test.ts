import { describe, expect, it } from "vitest";
import { DEFAULT_FARM_PALIERS } from "@/lib/economy/farm-paliers";
import { parsePalierCard, palierTableIsValid } from "@/lib/admin/palier-values";

const first = DEFAULT_FARM_PALIERS[0];

describe("parsePalierCard", () => {
  it("reads threshold, factor and both names", () => {
    expect(
      parsePalierCard({
        threshold: "250",
        factor: "0.95",
        nameFr: "Naturaliste",
        nameEn: "Naturalist",
      }),
    ).toEqual({
      ok: true,
      value: {
        thresholdCoinsPerHour: 250,
        factor: 0.95,
        nameFr: "Naturaliste",
        nameEn: "Naturalist",
      },
    });
  });

  it("refuses a non-integer, zero or negative threshold", () => {
    expect(parsePalierCard({ ...card(), threshold: "250.5" })).toEqual({
      ok: false,
      error: "out_of_range",
      field: "threshold_coins_per_hour",
    });
    expect(parsePalierCard({ ...card(), threshold: "0" }).ok).toBe(false);
    expect(parsePalierCard({ ...card(), threshold: "-1" }).ok).toBe(false);
  });

  it("refuses a factor outside 0–1 or with more than two decimals", () => {
    expect(parsePalierCard({ ...card(), factor: "1.01" })).toEqual({
      ok: false,
      error: "out_of_range",
      field: "factor",
    });
    expect(parsePalierCard({ ...card(), factor: "0.955" })).toEqual({
      ok: false,
      error: "too_precise",
      field: "factor",
    });
  });

  it("refuses an empty name on that language's field", () => {
    expect(parsePalierCard({ ...card(), nameFr: "  " })).toEqual({
      ok: false,
      error: "out_of_range",
      field: "name_fr",
    });
    expect(parsePalierCard({ ...card(), nameEn: "" })).toEqual({
      ok: false,
      error: "out_of_range",
      field: "name_en",
    });
  });
});

describe("palierTableIsValid", () => {
  it("accepts the seeded table", () => {
    expect(palierTableIsValid([...DEFAULT_FARM_PALIERS])).toBe(true);
  });

  it("refuses a threshold that is not strictly above the previous palier", () => {
    const table = DEFAULT_FARM_PALIERS.map((palier) =>
      palier.id === 2 ? { ...palier, thresholdCoinsPerHour: first.thresholdCoinsPerHour } : palier,
    );
    expect(palierTableIsValid(table)).toBe(false);
  });

  it("refuses a factor above the previous palier", () => {
    const table = DEFAULT_FARM_PALIERS.map((palier) =>
      palier.id === 2 ? { ...palier, factor: 0.96 } : palier,
    );
    expect(palierTableIsValid(table)).toBe(false);
  });
});

function card() {
  return {
    threshold: "250",
    factor: "0.95",
    nameFr: "Naturaliste",
    nameEn: "Naturalist",
  };
}
