import { isLocaleSegmentPath, resolveAppLocale } from "@/lib/i18n/path-locale";

/**
 * Path to rewrite to while maintenance mode is on.
 * Null when the request is already the maintenance page, so the proxy does not loop.
 */
export function maintenanceRewritePath(
  pathname: string,
  localeCookie: string | undefined,
): string | null {
  if (isLocaleSegmentPath(pathname, "maintenance")) return null;
  return `/${resolveAppLocale(pathname, localeCookie)}/maintenance`;
}
