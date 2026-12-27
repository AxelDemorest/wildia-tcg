import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { publicClient } from "@/lib/supabase/public";
import { createClient } from "@/lib/supabase/server";
import { pickTranslation } from "@/lib/cards/translation";
import type {
  AdminCatalogCard,
  CardRarity,
  CardStats,
  CatalogCard,
  IucnStatus,
} from "@/lib/cards/types";

type CardQueryRow = {
  id: string;
  slug: string;
  scientific_name: string | null;
  iucn_status: IucnStatus | null;
  rarity: CardRarity;
  image_path: string | null;
  image_focus_x: number;
  image_focus_y: number;
  image_from_wikimedia: boolean;
  image_author: string | null;
  image_source_url: string | null;
  farm_rate_base: number;
  stats: CardStats;
  obtainable: boolean;
  card_translations: {
    locale: string;
    name: string;
    description: string;
  }[];
};

const CARD_COLUMNS = `
  id,
  slug,
  scientific_name,
  iucn_status,
  rarity,
  image_path,
  image_focus_x,
  image_focus_y,
  image_from_wikimedia,
  image_author,
  image_source_url,
  farm_rate_base,
  stats,
  obtainable,
  card_translations ( locale, name, description )
`;

function mapCard(row: CardQueryRow, locale: string): CatalogCard | null {
  const translation = pickTranslation(row.card_translations, locale);
  if (!translation) return null;

  return {
    id: row.id,
    slug: row.slug,
    scientific_name: row.scientific_name,
    iucn_status: row.iucn_status,
    rarity: row.rarity,
    image_path: row.image_path,
    image_focus_x: Number(row.image_focus_x),
    image_focus_y: Number(row.image_focus_y),
    image_from_wikimedia: row.image_from_wikimedia === true,
    image_author: row.image_author,
    image_source_url: row.image_source_url,
    farm_rate_base: Number(row.farm_rate_base),
    stats: row.stats,
    obtainable: row.obtainable,
    name: translation.name,
    description: translation.description,
    nameFr: row.card_translations.find((t) => t.locale === "fr")?.name ?? translation.name,
    nameEn: row.card_translations.find((t) => t.locale === "en")?.name ?? translation.name,
  };
}

function mapAdminCard(row: CardQueryRow, locale: string): AdminCatalogCard | null {
  const card = mapCard(row, locale);
  if (!card) return null;
  const nameFr = row.card_translations.find((t) => t.locale === "fr")?.name ?? card.name;
  const nameEn = row.card_translations.find((t) => t.locale === "en")?.name ?? card.name;
  return { ...card, nameFr, nameEn };
}

export async function listCatalogCards(
  locale: string,
  options?: {
    rarity?: CardRarity | null;
    includeUnobtainable?: boolean;
    /** A client without session, for a read that must not depend on the request's cookies. */
    client?: SupabaseClient;
  },
): Promise<CatalogCard[]> {
  const supabase = options?.client ?? (await createClient());
  let query = supabase
    .from("cards")
    .select(CARD_COLUMNS)
    .order("rarity", { ascending: true })
    .order("slug", { ascending: true });

  if (!options?.includeUnobtainable) {
    query = query.eq("obtainable", true);
  }
  if (options?.rarity) {
    query = query.eq("rarity", options.rarity);
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(error.message);
  }

  return (data as CardQueryRow[])
    .map((row) => mapCard(row, locale))
    .filter((card): card is CatalogCard => card !== null);
}

export async function getCatalogCardBySlug(
  locale: string,
  slug: string,
  options?: {
    /** A client without session, for a read that must not depend on the request's cookies. */
    client?: SupabaseClient;
  },
): Promise<CatalogCard | null> {
  const supabase = options?.client ?? (await createClient());
  const { data, error } = await supabase
    .from("cards")
    .select(CARD_COLUMNS)
    .eq("slug", slug)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }
  if (!data) return null;

  return mapCard(data as CardQueryRow, locale);
}

/** The playable cards read without session, for the catalogue that is cached and so holds no player data. */
export function listPublicCatalogCards(locale: string): Promise<CatalogCard[]> {
  return listCatalogCards(locale, { client: publicClient() });
}

/** The card of a slug read without session, for pages that are cached and so hold no player data. */
export function getPublicCatalogCardBySlug(
  locale: string,
  slug: string,
): Promise<CatalogCard | null> {
  return getCatalogCardBySlug(locale, slug, { client: publicClient() });
}

/** Playable species in the public catalogue (`cards` with `obtainable`). */
export async function countCatalogSpecies(): Promise<number> {
  const supabase = await createClient();
  const { count, error } = await supabase
    .from("cards")
    .select("*", { count: "exact", head: true })
    .eq("obtainable", true);
  if (error) throw new Error(error.message);
  return count ?? 0;
}

export async function getCatalogCardById(
  locale: string,
  cardId: string,
): Promise<CatalogCard | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("cards")
    .select(CARD_COLUMNS)
    .eq("id", cardId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }
  if (!data) return null;

  return mapCard(data as CardQueryRow, locale);
}

/** Every catalogue card, unobtainable species included, with both locale names for admin search. */
export async function listAdminCatalogCards(locale: string): Promise<AdminCatalogCard[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("cards")
    .select(CARD_COLUMNS)
    .order("rarity", { ascending: true })
    .order("slug", { ascending: true });

  if (error) {
    throw new Error(error.message);
  }

  return (data as CardQueryRow[])
    .map((row) => mapAdminCard(row, locale))
    .filter((card): card is AdminCatalogCard => card !== null);
}

export async function getAdminCatalogCardById(
  locale: string,
  cardId: string,
): Promise<AdminCatalogCard | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("cards")
    .select(CARD_COLUMNS)
    .eq("id", cardId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }
  if (!data) return null;

  return mapAdminCard(data as CardQueryRow, locale);
}
