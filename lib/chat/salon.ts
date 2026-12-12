import { z } from "zod";
import type { AppLocale } from "@/i18n/routing";

/** The entries kept in the feed: the page loads that many, and the live feed never keeps more. */
export const SALON_FEED_LIMIT = 50;

/** The columns read from salon_messages to build a SalonEntry. */
export const SALON_ENTRY_COLUMNS =
  "id, salon_locale, kind, author_id, author_display_name, author_avatar_url, body, created_at";

/** The salon of an interface locale: one thread per locale of the site. */
export type SalonLocale = AppLocale;

export type SalonEntry = {
  id: string;
  kind: "text";
  authorId: string;
  authorName: string | null;
  authorAvatarUrl: string | null;
  body: string;
  createdAt: string;
};

const textRowSchema = z.object({
  id: z.string().min(1),
  kind: z.literal("text"),
  author_id: z.string().min(1),
  author_display_name: z.string().nullable(),
  author_avatar_url: z.string().nullable(),
  body: z.string(),
  created_at: z.string(),
});

/** A text entry from a salon_messages row of this locale; null for any other row (mythic pulls wait for CYR-109). */
export function parseSalonEntry(row: unknown, locale: SalonLocale): SalonEntry | null {
  if (typeof row !== "object" || row === null || !("salon_locale" in row)) return null;
  if (row.salon_locale !== locale) return null;

  const parsed = textRowSchema.safeParse(row);
  if (!parsed.success) return null;

  const data = parsed.data;
  return {
    id: data.id,
    kind: data.kind,
    authorId: data.author_id,
    authorName: data.author_display_name,
    authorAvatarUrl: data.author_avatar_url,
    body: data.body,
    createdAt: data.created_at,
  };
}

/** The two lists as one feed, oldest first: an id once, the SALON_FEED_LIMIT most recent entries. */
export function mergeSalonEntries(current: SalonEntry[], incoming: SalonEntry[]): SalonEntry[] {
  const byId = new Map<string, SalonEntry>();
  for (const entry of [...current, ...incoming]) byId.set(entry.id, entry);

  return [...byId.values()]
    .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt))
    .slice(-SALON_FEED_LIMIT);
}
