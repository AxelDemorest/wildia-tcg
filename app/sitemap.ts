import type { MetadataRoute } from "next";
import { listLegalDocuments } from "@/lib/legal/documents";
import { publicSitemapEntries } from "@/lib/seo/sitemap-entries";
import { siteUrl } from "@/lib/seo/site";
import { listCatalogCards } from "@/server/cards/queries";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = siteUrl();
  const legalSlugs = listLegalDocuments("fr").map((document) => document.slug);
  let cardSlugs: string[] = [];
  try {
    cardSlugs = (await listCatalogCards("fr")).map((card) => card.slug);
  } catch {
    cardSlugs = [];
  }

  return publicSitemapEntries({ cardSlugs, legalSlugs, origin });
}
