import { z } from "zod";

/** Longest search the illustrations page runs, in characters; the rest is dropped. */
const MAX_SEARCH_LENGTH = 100;

const cardIdSchema = z.guid();

/**
 * The illustrations page's search term, from the `q` search param as Next gives it: trimmed, cut
 * at 100 characters. Absent or repeated (an array), the term is empty: no card is listed.
 */
export function parseCardSearchTerm(value: string | string[] | undefined): string {
  if (typeof value !== "string") return "";
  return Array.from(value.trim()).slice(0, MAX_SEARCH_LENGTH).join("");
}

/**
 * The selected card, from the `card` search param: a UUID, else none. Absent, repeated or any
 * other shape is ignored so a forged id never reaches a lookup.
 */
export function parseSelectedCardId(value: string | string[] | undefined): string | null {
  if (typeof value !== "string") return null;
  const parsed = cardIdSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

/** Fold case and accents so « lynx » finds « Lynx » and « panthere » finds « Panthère ». */
export function foldSearchText(value: string): string {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

export type SearchableCatalogCard = {
  name: string;
  nameFr: string;
  nameEn: string;
  scientific_name: string | null;
  slug: string;
};

/** True when the folded term is empty, or when it appears in a name, the scientific name or the slug. */
export function cardMatchesSearch(card: SearchableCatalogCard, term: string): boolean {
  const needle = foldSearchText(term);
  if (needle === "") return false;
  const haystacks = [card.name, card.nameFr, card.nameEn, card.scientific_name ?? "", card.slug];
  return haystacks.some((value) => foldSearchText(value).includes(needle));
}

/** Cards whose names, scientific name or slug contain the term. An empty term lists none. */
export function filterCatalogCards<T extends SearchableCatalogCard>(
  cards: readonly T[],
  term: string,
): T[] {
  if (parseCardSearchTerm(term) === "") return [];
  return cards.filter((card) => cardMatchesSearch(card, term));
}
