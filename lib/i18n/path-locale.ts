import { routing, type AppLocale } from "@/i18n/routing";

const locales = new Set<string>(routing.locales);

export function pathSegments(pathname: string): string[] {
  return pathname.split("/").filter(Boolean);
}

/** Locale from the first path segment, else the next-intl cookie, else the default. */
export function resolveAppLocale(pathname: string, localeCookie: string | undefined): AppLocale {
  const first = pathSegments(pathname)[0];
  if (first && locales.has(first)) return first as AppLocale;
  if (localeCookie && locales.has(localeCookie)) return localeCookie as AppLocale;
  return routing.defaultLocale;
}

/** True for `/{locale}/{segment}` (optional trailing slash). */
export function isLocaleSegmentPath(pathname: string, segment: string): boolean {
  const parts = pathSegments(pathname);
  return parts.length === 2 && locales.has(parts[0]!) && parts[1] === segment;
}

/** True for `/{locale}/{prefix}/…` (legal, auth, …). */
export function isLocalePrefixedPath(pathname: string, prefix: string): boolean {
  const parts = pathSegments(pathname);
  return parts.length >= 2 && locales.has(parts[0]!) && parts[1] === prefix;
}
