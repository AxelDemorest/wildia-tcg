import { routing, type AppLocale } from "@/i18n/routing";
import { absoluteUrl, languageAlternates, localizedPath } from "@/lib/seo/site";

export type SitemapEntry = {
  url: string;
  changeFrequency: "daily" | "weekly" | "monthly";
  priority: number;
  alternates: { languages: Record<string, string> };
};

const STATIC_PATHS: { path: string; changeFrequency: SitemapEntry["changeFrequency"]; priority: number }[] =
  [
    { path: "/", changeFrequency: "daily", priority: 1 },
    { path: "/cards", changeFrequency: "daily", priority: 0.9 },
    { path: "/boosters", changeFrequency: "weekly", priority: 0.8 },
  ];

function entry(
  locale: AppLocale,
  path: string,
  changeFrequency: SitemapEntry["changeFrequency"],
  priority: number,
  origin: string,
): SitemapEntry {
  return {
    url: absoluteUrl(localizedPath(locale, path), origin),
    changeFrequency,
    priority,
    alternates: { languages: languageAlternates(locale, path, origin).languages },
  };
}

/** Public URLs Google should recrawl: home, catalog, boosters, legal pages, every obtainable card. */
export function publicSitemapEntries(
  input: {
    cardSlugs: readonly string[];
    legalSlugs: readonly string[];
    origin: string;
  },
): SitemapEntry[] {
  const entries: SitemapEntry[] = [];

  for (const locale of routing.locales) {
    for (const page of STATIC_PATHS) {
      entries.push(entry(locale, page.path, page.changeFrequency, page.priority, input.origin));
    }
    for (const slug of input.legalSlugs) {
      entries.push(entry(locale, `/legal/${slug}`, "monthly", 0.4, input.origin));
    }
    for (const slug of input.cardSlugs) {
      entries.push(entry(locale, `/cards/${slug}`, "weekly", 0.7, input.origin));
    }
  }

  return entries;
}
