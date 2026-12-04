import {
  isLocalePrefixedPath,
  isLocaleSegmentPath,
  resolveAppLocale,
} from "@/lib/i18n/path-locale";

/** Legal docs and auth callbacks stay reachable from the coming-soon screen. */
function isComingSoonExempt(pathname: string): boolean {
  return isLocalePrefixedPath(pathname, "legal") || isLocalePrefixedPath(pathname, "auth");
}

/**
 * Path to redirect to while coming-soon mode is on.
 * Null when the request is already coming-soon or an exempt route.
 */
export function comingSoonRedirectPath(
  pathname: string,
  localeCookie: string | undefined,
): string | null {
  if (isLocaleSegmentPath(pathname, "coming-soon")) return null;
  if (isComingSoonExempt(pathname)) return null;
  return `/${resolveAppLocale(pathname, localeCookie)}/coming-soon`;
}
