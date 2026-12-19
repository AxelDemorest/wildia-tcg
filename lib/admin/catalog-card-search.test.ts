import { describe, expect, it } from "vitest";
import {
  cardMatchesSearch,
  filterCatalogCards,
  foldSearchText,
  parseCardSearchTerm,
  parseSelectedCardId,
} from "@/lib/admin/catalog-card-search";

const lynx = {
  name: "Lynx boréal",
  nameFr: "Lynx boréal",
  nameEn: "Eurasian lynx",
  scientific_name: "Lynx lynx",
  slug: "lynx-lynx",
};

describe("parseCardSearchTerm", () => {
  it("trims the term", () => {
    expect(parseCardSearchTerm("  Lynx  ")).toBe("Lynx");
  });

  it("gives an empty term when the param is absent or repeated", () => {
    expect(parseCardSearchTerm(undefined)).toBe("");
    expect(parseCardSearchTerm(["lynx", "loup"])).toBe("");
  });

  it("cuts a long term at 100 characters without splitting an emoji", () => {
    const term = "a".repeat(99) + "🦊";
    expect(parseCardSearchTerm(term)).toBe(term);
    expect(parseCardSearchTerm(term + "b")).toBe(term);
  });
});

describe("parseSelectedCardId", () => {
  it("keeps a UUID", () => {
    expect(parseSelectedCardId("3f1c2b7e-8a4d-4e6f-9b1a-5c7d9e0f2a31")).toBe(
      "3f1c2b7e-8a4d-4e6f-9b1a-5c7d9e0f2a31",
    );
  });

  it("drops anything that is not a UUID", () => {
    expect(parseSelectedCardId("lynx")).toBeNull();
    expect(parseSelectedCardId(undefined)).toBeNull();
    expect(parseSelectedCardId(["3f1c2b7e-8a4d-4e6f-9b1a-5c7d9e0f2a31"])).toBeNull();
  });
});

describe("cardMatchesSearch", () => {
  it("finds a card by French name, English name, scientific name or slug, ignoring case and accents", () => {
    expect(cardMatchesSearch(lynx, "boreal")).toBe(true);
    expect(cardMatchesSearch(lynx, "EURASIAN")).toBe(true);
    expect(cardMatchesSearch(lynx, "lynx lynx")).toBe(true);
    expect(cardMatchesSearch(lynx, "lynx-lynx")).toBe(true);
  });

  it("does not match an empty term or an unrelated word", () => {
    expect(cardMatchesSearch(lynx, "")).toBe(false);
    expect(cardMatchesSearch(lynx, "loup")).toBe(false);
  });
});

describe("filterCatalogCards", () => {
  it("lists matching cards and none when the search is empty", () => {
    const wolf = {
      ...lynx,
      name: "Loup",
      nameFr: "Loup",
      nameEn: "Wolf",
      scientific_name: "Canis lupus",
      slug: "canis-lupus",
    };
    expect(filterCatalogCards([lynx, wolf], "lynx")).toEqual([lynx]);
    expect(filterCatalogCards([lynx, wolf], "  ")).toEqual([]);
  });
});

describe("foldSearchText", () => {
  it("strips accents and lowercases", () => {
    expect(foldSearchText("Panthère")).toBe("panthere");
  });
});
