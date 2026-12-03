import type { CardRarity, IucnStatus } from "@/lib/cards/types";
import { cleanDisplayTitle } from "@/lib/cards/import/text";

export const CARD_LOCALES = ["fr", "en"] as const;

export type CardLocale = (typeof CARD_LOCALES)[number];

export type TaxonData = {
  qid: string;
  scientificName: string;
  iucnStatus: IucnStatus | null;
  /** Wikidata item of the P141 value, kept to trace unmapped statuses. */
  iucnStatusQid: string | null;
  iucnAssessedAt: string | null;
  iucnTaxonId: string | null;
  sitelinks: Partial<Record<CardLocale, string>>;
};

export type TranslationDraft = {
  wikipediaTitle: string;
  name: string;
  extract: string;
  description: string;
};

export type SelectedImage = {
  pixabayId: number;
  pageUrl: string;
  user: string;
  tags: string;
  source: "auto" | "manual";
  /** Relative to the repo root once downloaded. */
  localPath: string | null;
  contentType: string | null;
};

export type EntryStatus = "pending" | "ready" | "needs_review" | "rejected" | "published";

export type WorkEntry = {
  slug: string;
  scientificName: string;
  /** Wikidata item forced from the seed file when the name is ambiguous. */
  pinnedQid: string | null;
  fetchedAt: string | null;
  taxon: TaxonData | null;
  rarity: CardRarity | null;
  translations: Partial<Record<CardLocale, TranslationDraft>>;
  /** Card names set during review; they survive a refetch. */
  nameOverrides: Partial<Record<CardLocale, string>>;
  imageSearchedAt: string | null;
  image: SelectedImage | null;
  approved: boolean;
  flags: string[];
  status: EntryStatus;
  /** Reset to null whenever card content changes, so the card is published again. */
  publishedAt: string | null;
};

export type WorkFile = {
  version: 1;
  entries: Record<string, WorkEntry>;
};

/**
 * Flags from fetching that make the card impossible to build. Fixed by editing the
 * seed (pin a QID, change species), never by approval.
 */
const BLOCKING_FLAG_PREFIXES = ["taxon_", "iucn_", "wiki_"];

/** Flags a human can accept with `--approve`. */
const APPROVABLE_FLAGS = new Set(["name_is_scientific"]);

export function isBlockingFlag(flag: string): boolean {
  return BLOCKING_FLAG_PREFIXES.some((prefix) => flag.startsWith(prefix));
}

export function createWorkEntry(slug: string, scientificName: string, pinnedQid: string | null): WorkEntry {
  return {
    slug,
    scientificName,
    pinnedQid,
    fetchedAt: null,
    taxon: null,
    rarity: null,
    translations: {},
    nameOverrides: {},
    imageSearchedAt: null,
    image: null,
    approved: false,
    flags: [],
    status: "pending",
    publishedAt: null,
  };
}

/** Image flags are derived from the current selection, so they never go stale. */
function imageFlags(entry: WorkEntry): string[] {
  if (!entry.imageSearchedAt && !entry.image) return [];
  if (!entry.image) return ["image_missing"];
  if (!entry.image.localPath) return ["image_not_downloaded"];
  return [];
}

/** Wikipedia sometimes titles the article with the binomial (common on frwiki). */
function nameFlags(entry: WorkEntry): string[] {
  const scientific = entry.scientificName.toLowerCase();
  return CARD_LOCALES.some((locale) => entry.translations[locale]?.name.toLowerCase() === scientific)
    ? ["name_is_scientific"]
    : [];
}

export function applyNameOverrides(entry: WorkEntry): void {
  for (const locale of CARD_LOCALES) {
    const name = entry.nameOverrides[locale];
    const translation = entry.translations[locale];
    if (name && translation) translation.name = name;
  }
}

function nameIsScientific(name: string, scientificName: string): boolean {
  return cleanDisplayTitle(name).toLowerCase() === scientificName.trim().toLowerCase();
}

/** Pulls a vernacular name from the lead sentence when the Wikipedia title is the binomial. */
function vernacularFromExtract(extract: string, locale: CardLocale): string | null {
  const text = extract.replace(/\s+/g, " ").trim();
  if (locale === "en") {
    const match = text.match(/^The\s+([^,]+),/i);
    return match?.[1]?.trim() ?? null;
  }
  const leadingOu = text.match(/^(?:Le|La)\s+([^,]+?)\s+ou\s+/i);
  if (leadingOu?.[1]) return leadingOu[1].trim();
  const leadingEst = text.match(/^(?:Le|La)\s+([^,]+?)\s+est\s/i);
  if (leadingEst?.[1]) return leadingEst[1].trim();
  const leadingComma = text.match(/^(?:Le|La)\s+([^,]+),/i);
  if (leadingComma?.[1]) return leadingComma[1].trim();
  const apostropheLead = text.match(/^L['\u2019]([^,]+?)(?:\s+ou\s+|,)/i);
  if (apostropheLead?.[1]) return apostropheLead[1].trim();
  const appositive = text.match(/,\s*l(?:e|['\u2019])\s+([^,]+),/i);
  if (appositive?.[1]) return appositive[1].trim();
  const apostropheOu = text.match(/,\s*l['\u2019]([^,]+?)(?:\s+ou\s+|,)/i);
  if (apostropheOu?.[1]) return apostropheOu[1].trim();
  const designated = text.match(/désigné[e]?\s+sous le nom de\s+([^,]+),/i);
  if (designated?.[1]) return designated[1].trim();
  const called = text.match(/\best appelé[e]?\s+([^,]+?)(?:\s+ou\s+|,|\.)/i);
  if (called?.[1]) return called[1].trim();
  const named = text.match(/\best nommé[e]?\s+([^,]+?)(?:\s+ou\s+|,|\.)/i);
  return named?.[1]?.trim() ?? null;
}

export function suggestVernacularName(entry: WorkEntry, locale: CardLocale): string | null {
  const translation = entry.translations[locale];
  if (!translation?.name) return null;
  if (!nameIsScientific(translation.name, entry.scientificName)) return null;

  const override = entry.nameOverrides[locale];
  if (override && !nameIsScientific(override, entry.scientificName)) return null;

  const fromTitle = cleanDisplayTitle(translation.wikipediaTitle);
  if (!nameIsScientific(fromTitle, entry.scientificName)) return fromTitle;

  const fromExtract = vernacularFromExtract(translation.extract, locale);
  if (fromExtract && !nameIsScientific(fromExtract, entry.scientificName)) return fromExtract;

  return null;
}

/** Fills `nameOverrides` when Wikipedia only provides the binomial as the article title. */
export function ensureVernacularNames(entry: WorkEntry): void {
  for (const locale of CARD_LOCALES) {
    const name = suggestVernacularName(entry, locale);
    if (name) entry.nameOverrides[locale] = name;
  }
  applyNameOverrides(entry);
}

export function evaluateEntry(entry: WorkEntry): Pick<WorkEntry, "flags" | "status"> {
  const dataFlags = entry.flags.filter((f) => !f.startsWith("image_") && f !== "name_is_scientific");
  const flags = [...dataFlags, ...nameFlags(entry), ...imageFlags(entry)];

  if (!entry.fetchedAt) return { flags, status: "pending" };
  if (flags.some(isBlockingFlag)) return { flags, status: "rejected" };
  if (entry.publishedAt) return { flags, status: "published" };

  const imageReady = entry.image?.localPath != null;
  const unresolved = flags.filter((f) => !(entry.approved && APPROVABLE_FLAGS.has(f)));
  const complete =
    entry.rarity !== null && CARD_LOCALES.every((locale) => entry.translations[locale]) && imageReady;

  if (!entry.imageSearchedAt && !entry.image) return { flags, status: "pending" };
  return { flags, status: complete && unresolved.length === 0 ? "ready" : "needs_review" };
}
