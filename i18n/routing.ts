import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  locales: ["fr", "en"],
  defaultLocale: "fr",
  localePrefix: "always",
});

export type AppLocale = (typeof routing.locales)[number];

/**
 * `raw` when it is exactly one of the site's locales, else the default one. Anything that comes
 * from the browser goes through here before it is used as a locale.
 */
export function knownLocaleOrDefault(raw: string | null | undefined): AppLocale {
  return routing.locales.find((locale) => locale === raw) ?? routing.defaultLocale;
}
