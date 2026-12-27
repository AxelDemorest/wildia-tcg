import "server-only";

import { publicClient } from "@/lib/supabase/public";
import { listCatalogCards } from "@/server/cards/queries";

/** The slugs of the public catalogue, read without a session so the sitemap can be cached. */
export async function listSitemapCardSlugs(): Promise<string[]> {
  const cards = await listCatalogCards("fr", { client: publicClient() });
  return cards.map((card) => card.slug);
}
