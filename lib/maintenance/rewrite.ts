import { routing, type AppLocale } from "@/i18n/routing";

const locales = new Set<string>(routing.locales);

function segments(pathname: string): string[] {
  return pathname.split("/").filter(Boolean);
}

export function isMaintenancePath(pathname: string): boolean {
  const parts = segments(pathname);
  return parts.length === 2 && locales.has(parts[0]!) && parts[1] === "maintenance";
}

/** Locale from the first path segment, else the next-intl cookie, else the default. */
export function maintenanceLocale(pathname: string, localeCookie: string | undefined): AppLocale {
  const first = segments(pathname)[0];
  if (first && locales.has(first)) return first as AppLocale;
  if (localeCookie && locales.has(localeCookie)) return localeCookie as AppLocale;
  return routing.defaultLocale;
}

/**
 * Path to rewrite to while maintenance mode is on.
 * Null when the request is already the maintenance page, so the proxy does not loop.
 */
export function maintenanceRewritePath(
  pathname: string,
  localeCookie: string | undefined,
): string | null {
  if (isMaintenancePath(pathname)) return null;
  return `/${maintenanceLocale(pathname, localeCookie)}/maintenance`;
}
