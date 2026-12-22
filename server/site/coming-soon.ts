import "server-only";

import { isComingSoon } from "@/lib/supabase/site-settings";

/**
 * Whether coming-soon mode is on, as the proxy reads it (kept 10 s per instance). The waiting
 * page is served only while this is true; otherwise it is a 404.
 */
export async function isComingSoonMode(): Promise<boolean> {
  return isComingSoon();
}
