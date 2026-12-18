import "server-only";

import { fetchLatestSalonEntries } from "@/lib/chat/feed";
import type { SalonEntry, SalonLocale } from "@/lib/chat/salon";
import { createClient } from "@/lib/supabase/server";

/** The latest entries of the salon of a locale, oldest first (the thread is public in lecture). */
export async function listSalonEntries(locale: SalonLocale): Promise<SalonEntry[]> {
  const supabase = await createClient();
  return fetchLatestSalonEntries(supabase, locale);
}
