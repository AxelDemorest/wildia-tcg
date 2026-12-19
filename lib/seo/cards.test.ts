import { describe, expect, it } from "vitest";
import { cardSeoDescription, cardSeoTitle } from "@/lib/seo/cards";

const panda = {
  name: "Panda roux",
  scientific_name: "Ailurus fulgens",
  rarity: "rare" as const,
  description: "Petit mammifère des forêts d'Asie, reconnaissable à sa fourrure rousse.",
};

describe("cardSeoTitle", () => {
  it("names the species, the scientific name and the rarity in French", () => {
    expect(cardSeoTitle(panda, "fr")).toBe("Panda roux (Ailurus fulgens) — carte rare");
  });

  it("names the species in English", () => {
    expect(cardSeoTitle(panda, "en")).toBe("Panda roux (Ailurus fulgens) — rare card");
  });
});

describe("cardSeoDescription", () => {
  it("starts with the game and the species so the snippet can match animal searches", () => {
    expect(cardSeoDescription(panda, "fr")).toContain("Carte rare Panda roux dans Wildia TCG.");
    expect(cardSeoDescription(panda, "fr")).toContain("fourrure rousse");
  });
});
