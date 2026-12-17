import { CardCarouselWall } from "@/components/coming-soon/card-carousel-wall";
import type { CatalogCard } from "@/lib/cards/types";
import {
  buildCarouselColumns,
  catalogWallSeed,
  COMING_SOON_COLUMN_COUNT,
  COMING_SOON_COLUMN_MIN_ITEMS,
  seededRandom,
} from "@/lib/coming-soon/column-deck";
import { listCatalogCards } from "@/server/cards/queries";

type Props = { locale: string };

/**
 * Right rail of the coming-soon page.
 *
 * On `md` and up it is a wall of four catalogue columns, on the page background.
 * Below `md` the rail is hidden: a short strip of the same background would only
 * eat height from the copy. An empty or unreachable catalogue renders no cards.
 */
export async function CardCarouselWallSection({ locale }: Props) {
  const cards = await loadCatalog(locale);
  const columns = buildCarouselColumns(
    cards,
    COMING_SOON_COLUMN_COUNT,
    COMING_SOON_COLUMN_MIN_ITEMS,
    seededRandom(catalogWallSeed(cards)),
  );

  return (
    <section aria-hidden className="relative min-h-0 min-w-0 flex-1 overflow-hidden max-md:hidden">
      {columns.length > 0 ? <CardCarouselWall columns={columns} /> : null}
    </section>
  );
}

async function loadCatalog(locale: string): Promise<CatalogCard[]> {
  try {
    return await listCatalogCards(locale);
  } catch {
    return [];
  }
}
