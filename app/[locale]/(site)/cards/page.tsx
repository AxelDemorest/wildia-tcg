import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { publicPageMetadata } from "@/server/seo/metadata";
import { CatalogFilters } from "@/components/cards/catalog-filters";
import { CatalogPagination } from "@/components/cards/catalog-pagination";
import { CatalogSearch } from "@/components/cards/catalog-search";
import { TradingCard } from "@/components/cards/trading-card";
import { PageHeader } from "@/components/ui/page-header";
import { Surface } from "@/components/ui/surface";
import {
  catalogPageCount,
  filterCatalogCards,
  paginateCatalog,
  parseCatalogPage,
  parseCatalogSearchTerm,
} from "@/lib/cards/catalog-browse";
import { countByRarity } from "@/lib/cards/rarity";
import { CARD_RARITIES, type CardRarity } from "@/lib/cards/types";
import { listCatalogCards } from "@/server/cards/queries";

const CARD_GRID =
  "grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{
    rarity?: string | string[];
    q?: string | string[];
    page?: string | string[];
  }>;
};

function firstParam(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function parseRarity(value: string | undefined): CardRarity | null {
  if (!value) return null;
  return CARD_RARITIES.includes(value as CardRarity) ? (value as CardRarity) : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Seo" });
  return publicPageMetadata({
    locale,
    path: "/cards",
    title: t("catalogTitle"),
    description: t("catalogDescription"),
  });
}

export default async function CardsPage({ params, searchParams }: Props) {
  const { locale } = await params;
  const { rarity: rarityParam, q: queryParam, page: pageParam } = await searchParams;
  setRequestLocale(locale);
  const t = await getTranslations("Catalog");
  const rarity = parseRarity(firstParam(rarityParam));
  const term = parseCatalogSearchTerm(queryParam);

  let cards: Awaited<ReturnType<typeof listCatalogCards>> = [];
  let loadError: string | null = null;

  try {
    cards = await listCatalogCards(locale);
  } catch (e) {
    loadError = e instanceof Error ? e.message : t("errorLoad");
  }

  const matchingSearch = filterCatalogCards(cards, { term, rarity: null });
  const visible = rarity ? matchingSearch.filter((card) => card.rarity === rarity) : matchingSearch;
  const pageCount = catalogPageCount(visible.length);
  const page = parseCatalogPage(firstParam(pageParam), pageCount);
  const { items: pageItems } = paginateCatalog(visible, page);

  return (
    <div className="flex w-full flex-col gap-5">
      <div data-tour="catalog">
        <PageHeader title={t("title")} subtitle={t("subtitle")} />
      </div>

      {loadError ? (
        <Surface className="p-6 text-center text-sm text-red-300">{loadError}</Surface>
      ) : (
        <>
          <Suspense
            fallback={<div className="mx-auto h-11 w-full max-w-xl rounded-lg bg-white/[0.04]" />}
          >
            <CatalogSearch
              term={term}
              label={t("searchLabel")}
              placeholder={t("searchPlaceholder")}
            />
          </Suspense>
          <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
            <aside className="w-full shrink-0 lg:w-52">
              <Suspense fallback={<p className="text-sm text-muted">{t("loadingFilters")}</p>}>
                <CatalogFilters counts={countByRarity(matchingSearch)} />
              </Suspense>
            </aside>
            {visible.length === 0 ? (
              <Surface className="min-w-0 flex-1 p-10 text-center">
                <p className="font-medium text-foreground">{t("emptyTitle")}</p>
                <p className="mt-2 text-sm text-muted">{t("emptyBody")}</p>
              </Surface>
            ) : (
              <div className="flex min-w-0 flex-1 flex-col gap-5">
                <ul className={CARD_GRID}>
                  {pageItems.map((card, index) => (
                    <li key={card.id} className="min-w-0">
                      <TradingCard
                        card={card}
                        href={`/cards/${card.slug}`}
                        priorityImage={index < 4}
                      />
                    </li>
                  ))}
                </ul>
                <Suspense fallback={null}>
                  <CatalogPagination page={page} pageCount={pageCount} />
                </Suspense>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
