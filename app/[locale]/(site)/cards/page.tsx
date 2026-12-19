import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { publicPageMetadata } from "@/server/seo/metadata";
import { CatalogFilters } from "@/components/cards/catalog-filters";
import { TradingCard } from "@/components/cards/trading-card";
import { PageHeader } from "@/components/ui/page-header";
import { Surface } from "@/components/ui/surface";
import { countByRarity } from "@/lib/cards/rarity";
import { CARD_RARITIES, type CardRarity } from "@/lib/cards/types";
import { listCatalogCards } from "@/server/cards/queries";

const CARD_GRID =
  "grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ rarity?: string }>;
};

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
  const { rarity: rarityParam } = await searchParams;
  setRequestLocale(locale);
  const t = await getTranslations("Catalog");
  const rarity = parseRarity(rarityParam);

  let cards: Awaited<ReturnType<typeof listCatalogCards>> = [];
  let loadError: string | null = null;

  try {
    cards = await listCatalogCards(locale);
  } catch (e) {
    loadError = e instanceof Error ? e.message : t("errorLoad");
  }

  const visible = rarity ? cards.filter((card) => card.rarity === rarity) : cards;

  return (
    <div className="flex w-full flex-col gap-5">
      <div data-tour="catalog">
        <PageHeader title={t("title")} subtitle={t("subtitle")} />
      </div>

      {loadError ? (
        <Surface className="p-6 text-center text-sm text-red-300">{loadError}</Surface>
      ) : (
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
          <aside className="w-full shrink-0 lg:w-52">
            <Suspense fallback={<p className="text-sm text-muted">{t("loadingFilters")}</p>}>
              <CatalogFilters counts={countByRarity(cards)} />
            </Suspense>
          </aside>
          {visible.length === 0 ? (
            <Surface className="min-w-0 flex-1 p-10 text-center">
              <p className="font-medium text-foreground">{t("emptyTitle")}</p>
              <p className="mt-2 text-sm text-muted">{t("emptyBody")}</p>
            </Surface>
          ) : (
            <ul className={`min-w-0 flex-1 ${CARD_GRID}`}>
              {visible.map((card, index) => (
                <li key={card.id} className="min-w-0">
                  <TradingCard
                    card={card}
                    href={`/cards/${card.slug}`}
                    priorityImage={index < 4}
                  />
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
