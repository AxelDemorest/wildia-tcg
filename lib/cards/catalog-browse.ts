import { countByRarity } from "@/lib/cards/rarity";
import {
  CARD_RARITIES,
  type CardRarity,
  type CatalogCard,
  type CatalogGridCard,
} from "@/lib/cards/types";

/** Cards shown on one page of the public catalogue. */
export const CATALOG_PAGE_SIZE = 24;

/** Longest catalogue search, in characters; the rest is dropped. */
const MAX_SEARCH_LENGTH = 100;

export type CatalogSearchCard = {
  name: string;
  nameFr?: string;
  nameEn?: string;
  scientific_name: string | null;
  slug: string;
};

export type CatalogBrowseCard = CatalogSearchCard & {
  rarity: CardRarity;
};

export type PaginatedCatalog<T> = {
  items: T[];
  page: number;
  pageCount: number;
  total: number;
};

/**
 * The catalogue search term, from the `q` search param as Next gives it: trimmed, cut at 100
 * characters. Absent or repeated (an array), the term is empty: the whole catalogue.
 */
export function parseCatalogSearchTerm(value: string | string[] | undefined): string {
  if (typeof value !== "string") return "";
  return Array.from(value.trim()).slice(0, MAX_SEARCH_LENGTH).join("");
}

/** Clamps to [1, pageCount] (or page 1 when empty). */
export function parseCatalogPage(value: string | undefined, pageCount: number): number {
  if (pageCount < 1) return 1;
  const parsed = Number.parseInt(value ?? "1", 10);
  if (!Number.isFinite(parsed) || parsed < 1) return 1;
  if (parsed > pageCount) return pageCount;
  return parsed;
}

export function catalogPageCount(total: number, pageSize = CATALOG_PAGE_SIZE): number {
  return Math.max(1, Math.ceil(total / pageSize));
}

/** Fold case and accents so « lynx » finds « Lynx » and « panthere » finds « Panthère ». */
export function foldCatalogSearchText(value: string): string {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

/** Names a catalogue search looks at: the displayed name, plus French and English when loaded. */
export function catalogSearchNames(card: CatalogSearchCard): string[] {
  const names = [card.name, card.nameFr, card.nameEn].filter(
    (value): value is string => typeof value === "string" && value !== "",
  );
  return [...new Set(names)];
}

/** True when the folded term is empty, or when it appears in a name, the scientific name or the slug. */
export function catalogCardMatchesSearch(card: CatalogSearchCard, term: string): boolean {
  const needle = foldCatalogSearchText(term);
  if (needle === "") return true;
  const haystacks = [...catalogSearchNames(card), card.scientific_name ?? "", card.slug];
  return haystacks.some((value) => foldCatalogSearchText(value).includes(needle));
}

/** Cards that match the search, then the rarity. An empty search keeps every card. */
export function filterCatalogCards<T extends CatalogBrowseCard>(
  cards: readonly T[],
  filters: { term: string; rarity: CardRarity | null },
): T[] {
  const term = parseCatalogSearchTerm(filters.term);
  return cards.filter((card) => {
    if (filters.rarity && card.rarity !== filters.rarity) return false;
    return catalogCardMatchesSearch(card, term);
  });
}

export function paginateCatalog<T>(
  items: readonly T[],
  page: number,
  pageSize = CATALOG_PAGE_SIZE,
): PaginatedCatalog<T> {
  const total = items.length;
  const pageCount = catalogPageCount(total, pageSize);
  const safePage = parseCatalogPage(String(page), pageCount);
  const start = (safePage - 1) * pageSize;
  return {
    items: items.slice(start, start + pageSize),
    page: safePage,
    pageCount,
    total,
  };
}

/** What the catalogue shows for the search params of its address. */
export type CatalogView<T> = PaginatedCatalog<T> & {
  term: string;
  rarity: CardRarity | null;
  /** Cards of each rarity among those matching the search, whatever the rarity filter. */
  counts: Record<CardRarity, number>;
};

/** The address's search params, as `URLSearchParams` or Next's `useSearchParams()` give them. */
type CatalogParams = { getAll(name: string): string[] };

/** The value of a param given once; absent or repeated, none. */
function singleParam(params: CatalogParams, name: string): string | undefined {
  const values = params.getAll(name);
  return values.length === 1 ? values[0] : undefined;
}

function parseCatalogRarity(value: string | undefined): CardRarity | null {
  return CARD_RARITIES.find((rarity) => rarity === value) ?? null;
}

/**
 * The catalogue for `?q=`, `?rarity=` and `?page=`: the cards matching the search, then the rarity,
 * one page of them. An unknown rarity or a repeated param is ignored, as the server did.
 */
export function browseCatalog<T extends CatalogBrowseCard>(
  cards: readonly T[],
  params: CatalogParams,
): CatalogView<T> {
  const term = parseCatalogSearchTerm(singleParam(params, "q"));
  const rarity = parseCatalogRarity(singleParam(params, "rarity"));
  const matchingSearch = filterCatalogCards(cards, { term, rarity: null });
  const visible = rarity ? matchingSearch.filter((card) => card.rarity === rarity) : matchingSearch;
  const page = parseCatalogPage(singleParam(params, "page"), catalogPageCount(visible.length));
  return {
    ...paginateCatalog(visible, page),
    term,
    rarity,
    counts: countByRarity(matchingSearch),
  };
}

/** The fields of a card the catalogue grid shows and searches: its description and stats stay out. */
export function catalogGridCard(card: CatalogCard): CatalogGridCard {
  return {
    slug: card.slug,
    name: card.name,
    nameFr: card.nameFr,
    nameEn: card.nameEn,
    scientific_name: card.scientific_name,
    rarity: card.rarity,
    iucn_status: card.iucn_status,
    image_path: card.image_path,
    image_focus_x: card.image_focus_x,
    image_focus_y: card.image_focus_y,
  };
}
