"use client";

import { useMemo } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { CatalogFilters } from "@/components/cards/catalog-filters";
import { CATALOG_GRID_CLASS } from "@/components/cards/catalog-grid-class";
import { CatalogPagination } from "@/components/cards/catalog-pagination";
import { CatalogSearch } from "@/components/cards/catalog-search";
import { TradingCard } from "@/components/cards/trading-card";
import { Surface } from "@/components/ui/surface";
import { browseCatalog } from "@/lib/cards/catalog-browse";
import type { CatalogGridCard } from "@/lib/cards/types";

type Props = {
  /** Every playable card: the page is the same for every address, the browser picks the cards. */
  cards: CatalogGridCard[];
};

/**
 * The search, the rarity filter, the grid and the pagination of the catalogue, read from the
 * address (`?q=`, `?rarity=`, `?page=`) by the browser, since the page is served from cache. It
 * reads `useSearchParams`, so the page renders it under a `Suspense` with `CatalogSkeleton`.
 */
export function CatalogBrowser({ cards }: Props) {
  const t = useTranslations("Catalog");
  const searchParams = useSearchParams();
  const view = useMemo(() => browseCatalog(cards, searchParams), [cards, searchParams]);

  return (
    <>
      <CatalogSearch
        term={view.term}
        label={t("searchLabel")}
        placeholder={t("searchPlaceholder")}
      />
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        <aside className="w-full shrink-0 lg:w-52">
          <CatalogFilters counts={view.counts} />
        </aside>
        {view.total === 0 ? (
          <Surface className="min-w-0 flex-1 p-10 text-center">
            <p className="font-medium text-foreground">{t("emptyTitle")}</p>
            <p className="mt-2 text-sm text-muted">{t("emptyBody")}</p>
          </Surface>
        ) : (
          <div className="flex min-w-0 flex-1 flex-col gap-5">
            <ul className={CATALOG_GRID_CLASS}>
              {view.items.map((card, index) => (
                <li key={card.slug} className="min-w-0">
                  <TradingCard card={card} href={`/cards/${card.slug}`} priorityImage={index < 4} />
                </li>
              ))}
            </ul>
            <CatalogPagination page={view.page} pageCount={view.pageCount} />
          </div>
        )}
      </div>
    </>
  );
}
