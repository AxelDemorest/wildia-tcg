import type { MetadataRoute } from "next";
import { listLegalDocuments } from "@/lib/legal/documents";
import { publicSitemapEntries } from "@/lib/seo/sitemap-entries";
import { siteUrl } from "@/lib/seo/site";
import { listSitemapCardSlugs } from "@/server/seo/sitemap-cards";

/** Rebuilt at most once an hour: crawlers do not need the catalogue to the minute. */
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = siteUrl();
  const legalSlugs = listLegalDocuments("fr").map((document) => document.slug);
  let cardSlugs: string[] = [];
  try {
    cardSlugs = await listSitemapCardSlugs();
  } catch {
    cardSlugs = [];
  }

  return publicSitemapEntries({ cardSlugs, legalSlugs, origin });
}
