import "server-only";

import { fetchLatestSalonEntries } from "@/lib/chat/feed";
import { attachPalierTags } from "@/lib/chat/palier-tags";
import type { SalonEntry, SalonLocale } from "@/lib/chat/salon";
import { createClient } from "@/lib/supabase/server";
import { salonPalierTags } from "@/server/paliers/queries";

/** The latest entries of the salon of a locale, oldest first, with each author's current palier tag. */
export async function listSalonEntries(locale: SalonLocale): Promise<SalonEntry[]> {
  const supabase = await createClient();
  const entries = await fetchLatestSalonEntries(supabase, locale);
  const tags = await salonPalierTags(
    entries.map((entry) => entry.authorId),
    locale,
  );
  return attachPalierTags(entries, tags);
}
