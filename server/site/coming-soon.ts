import "server-only";

import { COMING_SOON_BYPASS_ROLE } from "@/lib/coming-soon/gate";
import { isComingSoon } from "@/lib/supabase/site-settings";
import { getStaffSession } from "@/server/auth/require-staff";

/**
 * Whether coming-soon mode is on, as the proxy reads it (kept 10 s per instance). The waiting
 * page is served only while this is true; otherwise it is a 404.
 */
export async function isComingSoonMode(): Promise<boolean> {
  return isComingSoon();
}

/**
 * Whether a page of the site is seen past coming-soon mode: the mode is on (as the proxy reads it,
 * kept 10 s) and the reader is the super administrateur the proxy let through. The role is read
 * only while the mode is on.
 */
export async function isSeenPastComingSoon(locale: string): Promise<boolean> {
  if (!(await isComingSoon())) return false;
  return (await getStaffSession(locale, COMING_SOON_BYPASS_ROLE)) !== null;
}
