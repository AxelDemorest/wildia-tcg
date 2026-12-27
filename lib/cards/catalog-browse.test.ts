import { describe, expect, it } from "vitest";
import {
  CATALOG_PAGE_SIZE,
  browseCatalog,
  catalogGridCard,
  catalogPageCount,
  catalogSearchNames,
  filterCatalogCards,
  paginateCatalog,
  parseCatalogPage,
  parseCatalogSearchTerm,
} from "@/lib/cards/catalog-browse";
import type { CardRarity, CatalogCard } from "@/lib/cards/types";

type BrowseCard = {
  name: string;
  nameFr?: string;
  nameEn?: string;
  scientific_name: string | null;
  slug: string;
  rarity: CardRarity;
};

function card(name: string, rarity: CardRarity, extra: Partial<BrowseCard> = {}): BrowseCard {
  return {
    name,
    scientific_name: extra.scientific_name ?? null,
    slug: extra.slug ?? name.toLowerCase().replace(/\s+/g, "-"),
    rarity,
    nameFr: extra.nameFr,
    nameEn: extra.nameEn,
  };
}

const lynx = card("Lynx boréal", "rare", {
  nameFr: "Lynx boréal",
  nameEn: "Eurasian lynx",
  scientific_name: "Lynx lynx",
  slug: "lynx-lynx",
});
const wolf = card("Loup", "uncommon", {
  nameFr: "Loup",
  nameEn: "Wolf",
  scientific_name: "Canis lupus",
  slug: "canis-lupus",
});
const panther = card("Panthère", "epic", {
  nameFr: "Panthère",
  nameEn: "Panther",
  scientific_name: "Panthera pardus",
  slug: "panthera-pardus",
});

describe("parseCatalogSearchTerm", () => {
  it("trims the term", () => {
    expect(parseCatalogSearchTerm("  Lynx  ")).toBe("Lynx");
  });

  it("gives an empty term when the param is absent or repeated", () => {
    expect(parseCatalogSearchTerm(undefined)).toBe("");
    expect(parseCatalogSearchTerm(["lynx", "loup"])).toBe("");
  });

  it("cuts a long term at 100 characters without splitting an emoji", () => {
    const term = "a".repeat(99) + "🦊";
    expect(parseCatalogSearchTerm(term)).toBe(term);
    expect(parseCatalogSearchTerm(term + "b")).toBe(term);
  });
});

describe("parseCatalogPage", () => {
  it("clamps invalid or high page numbers", () => {
    expect(parseCatalogPage(undefined, 3)).toBe(1);
    expect(parseCatalogPage("0", 3)).toBe(1);
    expect(parseCatalogPage("99", 3)).toBe(3);
    expect(parseCatalogPage("2", 3)).toBe(2);
  });
});

describe("catalogSearchNames", () => {
  it("lists the displayed name and both locale names, without duplicates", () => {
    expect(catalogSearchNames(lynx)).toEqual(["Lynx boréal", "Eurasian lynx"]);
  });
});

describe("filterCatalogCards", () => {
  const cards = [lynx, wolf, panther];

  it("lists every card when the search is empty", () => {
    expect(filterCatalogCards(cards, { term: "", rarity: null })).toEqual(cards);
  });

  it("finds a card by French name, English name, scientific name or slug, ignoring case and accents", () => {
    expect(filterCatalogCards(cards, { term: "boreal", rarity: null })).toEqual([lynx]);
    expect(filterCatalogCards(cards, { term: "EURASIAN", rarity: null })).toEqual([lynx]);
    expect(filterCatalogCards(cards, { term: "canis lupus", rarity: null })).toEqual([wolf]);
    expect(filterCatalogCards(cards, { term: "panthere", rarity: null })).toEqual([panther]);
    expect(filterCatalogCards(cards, { term: "lynx-lynx", rarity: null })).toEqual([lynx]);
  });

  it("keeps only the chosen rarity, after the search", () => {
    expect(filterCatalogCards(cards, { term: "l", rarity: "uncommon" })).toEqual([wolf]);
    expect(filterCatalogCards(cards, { term: "loup", rarity: "rare" })).toEqual([]);
  });

  it("lists none when nothing matches", () => {
    expect(filterCatalogCards(cards, { term: "dragon", rarity: null })).toEqual([]);
  });
});

describe("paginateCatalog", () => {
  const many = Array.from({ length: CATALOG_PAGE_SIZE + 2 }, (_, index) =>
    card(`C${index}`, "common"),
  );

  it("returns the first page of the catalogue size by default", () => {
    const { items, page, pageCount, total } = paginateCatalog(many, 1);
    expect(items).toHaveLength(CATALOG_PAGE_SIZE);
    expect(page).toBe(1);
    expect(pageCount).toBe(2);
    expect(total).toBe(CATALOG_PAGE_SIZE + 2);
  });

  it("returns the remainder on the last page", () => {
    const { items, page } = paginateCatalog(many, 2);
    expect(items).toHaveLength(2);
    expect(page).toBe(2);
  });

  it("clamps a page past the last one", () => {
    const { items, page } = paginateCatalog(many, 9);
    expect(page).toBe(2);
    expect(items).toHaveLength(2);
  });
});

describe("catalogPageCount", () => {
  it("is 1 when the list is empty, so the catalogue still has a first page", () => {
    expect(catalogPageCount(0)).toBe(1);
  });
});

describe("browseCatalog", () => {
  const params = (query: string) => new URLSearchParams(query);

  it("shows the whole catalogue on its first page when the address has no filter", () => {
    const view = browseCatalog([lynx, wolf, panther], params(""));
    expect(view.term).toBe("");
    expect(view.rarity).toBeNull();
    expect(view.items).toEqual([lynx, wolf, panther]);
    expect(view.total).toBe(3);
    expect(view.page).toBe(1);
    expect(view.pageCount).toBe(1);
  });

  it("keeps only the rarity of `?rarity=`", () => {
    const view = browseCatalog([lynx, wolf, panther], params("rarity=epic"));
    expect(view.rarity).toBe("epic");
    expect(view.items).toEqual([panther]);
    expect(view.total).toBe(1);
  });

  it("ignores an unknown rarity, and shows every card", () => {
    const view = browseCatalog([lynx, wolf, panther], params("rarity=shiny"));
    expect(view.rarity).toBeNull();
    expect(view.items).toEqual([lynx, wolf, panther]);
  });

  it("counts each rarity among the cards matching the search, whatever the rarity filter", () => {
    const view = browseCatalog([lynx, wolf, panther], params("q=Pan&rarity=rare"));
    expect(view.items).toEqual([]);
    expect(view.counts.epic).toBe(1);
    expect(view.counts.rare).toBe(0);
    expect(view.counts.uncommon).toBe(0);
  });

  it("searches with the term of `?q=`, trimmed and cut at 100 characters", () => {
    expect(browseCatalog([lynx, wolf, panther], params("q=%20%20loup%20")).term).toBe("loup");
    expect(browseCatalog([lynx, wolf, panther], params("q=%20%20loup%20")).items).toEqual([wolf]);
    expect(browseCatalog([lynx], params(`q=${"a".repeat(120)}`)).term).toHaveLength(100);
  });

  it("shows the page of `?page=`, clamped to the last one", () => {
    const many = Array.from({ length: CATALOG_PAGE_SIZE + 2 }, (_, index) =>
      card(`Carte ${index}`, "common", { slug: `carte-${index}` }),
    );
    const second = browseCatalog(many, params("page=2"));
    expect(second.page).toBe(2);
    expect(second.pageCount).toBe(2);
    expect(second.items).toEqual(many.slice(CATALOG_PAGE_SIZE));
    expect(browseCatalog(many, params("page=9")).page).toBe(2);
    expect(browseCatalog(many, params("page=abc")).page).toBe(1);
  });

  it("ignores a repeated param, as the server did", () => {
    const view = browseCatalog(
      [lynx, wolf, panther],
      params("rarity=epic&rarity=rare&q=loup&q=lynx&page=2&page=3"),
    );
    expect(view.rarity).toBeNull();
    expect(view.term).toBe("");
    expect(view.page).toBe(1);
    expect(view.items).toEqual([lynx, wolf, panther]);
  });
});

describe("catalogGridCard", () => {
  it("keeps what the grid shows and the search reads, and leaves the description and stats out", () => {
    const full: CatalogCard = {
      id: "0b6c5c1e-0000-4000-8000-000000000000",
      slug: "lynx-lynx",
      scientific_name: "Lynx lynx",
      iucn_status: "LC",
      rarity: "rare",
      image_path: "lynx-lynx.webp",
      image_focus_x: 40,
      image_focus_y: 60,
      image_from_wikimedia: true,
      image_author: "Photographe",
      image_source_url: "https://commons.wikimedia.org/wiki/File:Lynx.jpg",
      farm_rate_base: 2,
      stats: {} as CatalogCard["stats"],
      obtainable: true,
      name: "Lynx boréal",
      description: "Un félin des forêts boréales.",
      nameFr: "Lynx boréal",
      nameEn: "Eurasian lynx",
    };

    expect(catalogGridCard(full)).toEqual({
      slug: "lynx-lynx",
      name: "Lynx boréal",
      nameFr: "Lynx boréal",
      nameEn: "Eurasian lynx",
      scientific_name: "Lynx lynx",
      rarity: "rare",
      iucn_status: "LC",
      image_path: "lynx-lynx.webp",
      image_focus_x: 40,
      image_focus_y: 60,
    });
  });
});
