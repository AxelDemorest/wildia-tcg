import type { SalonEntry } from "@/lib/chat/salon";

/** Puts each author's current palier tag on the feed entries. */
export function attachPalierTags(
  entries: SalonEntry[],
  tagsByAuthor: Map<string, string | null>,
): SalonEntry[] {
  return entries.map((entry) => ({
    ...entry,
    authorPalierTag: tagsByAuthor.get(entry.authorId) ?? null,
  }));
}
