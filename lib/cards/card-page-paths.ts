import { routing } from "@/i18n/routing";

/** The cached card page of a slug in every locale, stale after an admin changes the card. */
export function cardPagePaths(slug: string): string[] {
  return routing.locales.map((locale) => `/${locale}/cards/${slug}`);
}

/** The cached catalogue page in every locale: its grid shows each card's name and image. */
export function catalogPagePaths(): string[] {
  return routing.locales.map((locale) => `/${locale}/cards`);
}
