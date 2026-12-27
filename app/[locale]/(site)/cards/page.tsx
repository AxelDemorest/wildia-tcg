import { Suspense } from "react";
import type { Metadata } from "next";
import { PHASE_PRODUCTION_BUILD } from "next/constants";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { publicPageMetadata } from "@/server/seo/metadata";
import { CatalogBrowser } from "@/components/cards/catalog-browser";
import { CatalogSkeleton } from "@/components/cards/catalog-skeleton";
import { PageHeader } from "@/components/ui/page-header";
import { Surface } from "@/components/ui/surface";
import { catalogGridCard } from "@/lib/cards/catalog-browse";
import type { CatalogGridCard } from "@/lib/cards/types";
import { listPublicCatalogCards } from "@/server/cards/queries";

/**
 * The catalogue holds no player data and reads no address: built once, then served from cache.
 * An admin change to a card purges it at once (`refreshCardPages`); a card added or removed by the
 * `cards:*` scripts shows up within the hour.
 */
export const revalidate = 3600;

type Props = {
  params: Promise<{ locale: string }>;
};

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

/**
 * Every playable card, or null when `next build` cannot read them (CI builds without a database).
 * Once deployed, a failed read throws: Next keeps serving the last catalogue it built, instead of
 * keeping an error page for an hour.
 */
async function readCatalogCards(locale: string): Promise<CatalogGridCard[] | null> {
  try {
    return (await listPublicCatalogCards(locale)).map(catalogGridCard);
  } catch (error) {
    if (process.env.NEXT_PHASE === PHASE_PRODUCTION_BUILD) return null;
    throw error;
  }
}

export default async function CardsPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Catalog");
  const cards = await readCatalogCards(locale);

  return (
    <div className="flex w-full flex-col gap-5">
      <div data-tour="catalog">
        <PageHeader title={t("title")} subtitle={t("subtitle")} />
      </div>

      {cards === null ? (
        <Surface className="p-6 text-center text-sm text-red-300">{t("errorLoad")}</Surface>
      ) : (
        <Suspense fallback={<CatalogSkeleton />}>
          <CatalogBrowser cards={cards} />
        </Suspense>
      )}
    </div>
  );
}
