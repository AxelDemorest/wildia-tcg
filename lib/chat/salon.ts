import { z } from "zod";
import type { AppLocale } from "@/i18n/routing";
import { pickTranslation } from "@/lib/cards/translation";

/** The entries kept in the feed: the page loads that many, and the live feed never keeps more. */
export const SALON_FEED_LIMIT = 50;

/** The columns read from salon_messages to build a SalonEntry; the card of a pull is embedded. */
export const SALON_ENTRY_COLUMNS =
  "id, salon_locale, kind, author_id, author_display_name, author_avatar_url, body, card_id, card_slug, draw_id, pull_count, created_at, " +
  "cards(slug, image_path, image_focus_x, image_focus_y, farm_rate_base, card_translations(locale, name))";

/** The salon of an interface locale: one thread per locale of the site. */
export type SalonLocale = AppLocale;

/** Validates a locale received from a client: only the locales of the site have a salon. */
export const salonLocaleSchema = z.enum(["fr", "en"]);

type SalonEntryBase = {
  id: string;
  authorId: string;
  authorName: string | null;
  authorAvatarUrl: string | null;
  createdAt: string;
  /** Current palier tag of the author, re-read at feed load; absent until the server attaches it. */
  authorPalierTag?: string | null;
};

export type SalonTextEntry = SalonEntryBase & { kind: "text"; body: string };

/** The announcement of a mythic card drawn, once per species of a draw: `quantity` is how many came out. */
export type SalonMythicEntry = SalonEntryBase & {
  kind: "mythic_pull";
  drawId: string;
  quantity: number;
  card: {
    id: string;
    slug: string;
    name: string;
    imagePath: string | null;
    focusX: number;
    focusY: number;
    /** The farm of one card per hour, as stored (farm_rate_base × 3600): the display rounds it. */
    farmPerHour: number;
  };
};

export type SalonEntry = SalonTextEntry | SalonMythicEntry;

const authorColumns = {
  id: z.string().min(1),
  author_id: z.string().min(1),
  author_display_name: z.string().nullable(),
  author_avatar_url: z.string().nullable(),
  created_at: z.string(),
};

const rowSchema = z.discriminatedUnion("kind", [
  z.object({ ...authorColumns, kind: z.literal("text"), body: z.string() }),
  z.object({
    ...authorColumns,
    kind: z.literal("mythic_pull"),
    card_id: z.string().min(1),
    card_slug: z.string().min(1),
    draw_id: z.string().min(1),
    pull_count: z.number().int().min(1),
    cards: z.object({
      slug: z.string().min(1),
      image_path: z.string().nullable(),
      image_focus_x: z.number(),
      image_focus_y: z.number(),
      farm_rate_base: z.number(),
      card_translations: z.array(z.object({ locale: z.string(), name: z.string() })),
    }),
  }),
]);

const SECONDS_PER_HOUR = 3600;

/**
 * An entry from a salon_messages row of this locale; null for any other row, a mythic_pull row
 * without its embedded card included (the raw row of a Realtime insert: the feed reads it again).
 */
export function parseSalonEntry(row: unknown, locale: SalonLocale): SalonEntry | null {
  if (typeof row !== "object" || row === null || !("salon_locale" in row)) return null;
  if (row.salon_locale !== locale) return null;

  const parsed = rowSchema.safeParse(row);
  if (!parsed.success) return null;

  const data = parsed.data;
  const author = {
    id: data.id,
    authorId: data.author_id,
    authorName: data.author_display_name,
    authorAvatarUrl: data.author_avatar_url,
    createdAt: data.created_at,
  };

  if (data.kind === "text") return { ...author, kind: "text", body: data.body };

  const card = data.cards;
  return {
    ...author,
    kind: "mythic_pull",
    drawId: data.draw_id,
    quantity: data.pull_count,
    card: {
      id: data.card_id,
      slug: data.card_slug,
      name: pickTranslation(card.card_translations, locale)?.name ?? data.card_slug,
      imagePath: card.image_path,
      focusX: card.image_focus_x,
      focusY: card.image_focus_y,
      farmPerHour: card.farm_rate_base * SECONDS_PER_HOUR,
    },
  };
}

/** The two lists as one feed, oldest first: an id once, the SALON_FEED_LIMIT most recent entries. */
export function mergeSalonEntries(current: SalonEntry[], incoming: SalonEntry[]): SalonEntry[] {
  const byId = new Map<string, SalonEntry>();
  for (const entry of current) byId.set(entry.id, entry);
  for (const entry of incoming) {
    const previous = byId.get(entry.id);
    // A Realtime row has no palier tag: keep the one already attached until a tagged read arrives.
    if (previous && entry.authorPalierTag === undefined && previous.authorPalierTag !== undefined) {
      byId.set(entry.id, { ...entry, authorPalierTag: previous.authorPalierTag });
    } else {
      byId.set(entry.id, entry);
    }
  }

  return [...byId.values()]
    .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt))
    .slice(-SALON_FEED_LIMIT);
}
