import { describe, expect, it } from "vitest";
import { rarityTotal } from "@/lib/admin/booster-shares";
import { CARD_RARITIES } from "@/lib/cards/types";
import { PRODUCT_BOOSTER_SLUGS, PRODUCT_RARITY_WEIGHTS } from "@/lib/boosters/product-rarity-weights";

describe("PRODUCT_RARITY_WEIGHTS", () => {
  it.each(PRODUCT_BOOSTER_SLUGS)("weights for %s sum to 100", (slug) => {
    expect(rarityTotal(PRODUCT_RARITY_WEIGHTS[slug])).toBe(100);
  });

  it("relic never draws below epic", () => {
    const relic = PRODUCT_RARITY_WEIGHTS.relic;
    expect(relic.common + relic.uncommon + relic.rare).toBe(0);
    expect(relic.epic + relic.legendary + relic.mythic).toBe(100);
  });

  it("lists every rarity on each booster", () => {
    for (const slug of PRODUCT_BOOSTER_SLUGS) {
      for (const rarity of CARD_RARITIES) {
        expect(typeof PRODUCT_RARITY_WEIGHTS[slug][rarity]).toBe("number");
      }
    }
  });
});