import { routing, type AppLocale } from "@/i18n/routing";

/** Public brand, as search engines and shares should show it. */
export const SITE_NAME = "Wildia TCG";

/** Alternate spellings people type, including the domain without a space. */
export const SITE_ALTERNATE_NAMES = ["WildiaTCG", "WILDIA TCG", "Wildia"] as const;

/** Canonical origin of production. Apex `wildiatcg.com` redirects here. */
export const PRODUCTION_SITE_URL = "https://www.wildiatcg.com";

export const NO_INDEX_ROBOTS = { index: false, follow: false } as const;

/**
 * Origin used in canonical URLs, Open Graph and the sitemap. Preview deployments keep
 * their own host so a share of a preview does not point at production by accident.
 */
export function siteUrl(
  env: Record<string, string | undefined> = process.env,
): string {
  const fromEnv = env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/$/, "");
  if (fromEnv) return fromEnv;
  if (env.VERCEL_ENV === "production") return PRODUCTION_SITE_URL;
  const vercelHost = env.VERCEL_URL?.trim().replace(/\/$/, "");
  if (vercelHost) return `https://${vercelHost}`;
  return "http://localhost:3000";
}

/** Path of a page in a locale: `/fr`, `/fr/cards`, `/en/cards/ailurus-fulgens`. */
export function localizedPath(locale: AppLocale, path: string): string {
  if (path === "/" || path === "") return `/${locale}`;
  return `/${locale}${path.startsWith("/") ? path : `/${path}`}`;
}

export function absoluteUrl(path: string, origin = siteUrl()): string {
  return `${origin}${path.startsWith("/") ? path : `/${path}`}`;
}

/** Canonical + hreflang map for a path without the locale prefix (`/` or `/cards`). */
export function languageAlternates(
  locale: AppLocale,
  path: string,
  origin = siteUrl(),
): { canonical: string; languages: Record<string, string> } {
  const languages: Record<string, string> = {};
  for (const item of routing.locales) {
    languages[item] = absoluteUrl(localizedPath(item, path), origin);
  }
  languages["x-default"] = absoluteUrl(localizedPath(routing.defaultLocale, path), origin);
  return {
    canonical: languages[locale]!,
    languages,
  };
}

/** Truncate a meta description on a word boundary, without an ellipsis Google would keep. */
export function clipMetaDescription(text: string, max = 160): string {
  const compact = text.replace(/\s+/g, " ").trim();
  if (compact.length <= max) return compact;
  const sliced = compact.slice(0, max - 1);
  const lastSpace = sliced.lastIndexOf(" ");
  return `${(lastSpace > 80 ? sliced.slice(0, lastSpace) : sliced).trimEnd()}…`;
}
