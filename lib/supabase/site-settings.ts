import type { SupabaseClient } from "@supabase/supabase-js";
import { cachedFlag } from "@/lib/coming-soon/cached-flag";
import { publicClient } from "@/lib/supabase/public";

/** How long a server instance keeps the mode it read: a change reaches every instance within it. */
export const COMING_SOON_TTL_MS = 10_000;

/** Whether coming-soon mode is on, read from site_settings (readable by anyone). Throws on failure. */
export async function readComingSoon(client: SupabaseClient): Promise<boolean> {
  const { data, error } = await client.from("site_settings").select("coming_soon").single();
  if (error) throw new Error(error.message);
  return (data as { coming_soon: boolean }).coming_soon;
}

/**
 * Whether coming-soon mode is on, for the proxy and the site's pages: read at most every
 * COMING_SOON_TTL_MS per server instance. While no read has succeeded the site stays closed; a
 * failed read later keeps the last mode read.
 */
export const isComingSoon = cachedFlag({
  read: () => readComingSoon(publicClient()),
  ttlMs: COMING_SOON_TTL_MS,
  fallback: true,
  logError: (error) =>
    console.error("Reading coming-soon mode failed; the last mode read is kept.", error),
});
