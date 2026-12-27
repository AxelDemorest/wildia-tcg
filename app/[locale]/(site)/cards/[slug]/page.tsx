import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { CardPlayerZone } from "@/components/cards/card-player-zone";
import { IucnBadge } from "@/components/cards/iucn-badge";
import { OwnedCardBadge } from "@/components/cards/owned-card-badge";
import { RarityBadge } from "@/components/cards/rarity-badge";
import { CardPhotoCredit } from "@/components/cards/card-photo-credit";
import { TradingCard } from "@/components/cards/trading-card";
import { PlayerCardProvider } from "@/components/layout/player-session";
import { Link } from "@/i18n/navigation";
import { getPublicCatalogCardBySlug } from "@/server/cards/queries";
import { PIXABAY_HOME_URL, pixabayLicenseUrl } from "@/lib/cards/wikimedia-credit";
import { cardSeoDescription, cardSeoTitle } from "@/lib/seo/cards";
import { knownLocaleOrDefault } from "@/i18n/routing";
import { publicPageMetadata } from "@/server/seo/metadata";

/** The page holds no player data: it is rendered once, then served from cache for an hour. */
export const revalidate = 3600;

/** No card is prerendered; each is rendered on first visit, so a card added later appears. */
export function generateStaticParams() {
  return [];
}

type Props = {
  params: Promise<{ locale: string; slug: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const card = await getPublicCatalogCardBySlug(locale, slug).catch(() => null);
  if (!card || card.obtainable === false) notFound();
  const appLocale = knownLocaleOrDefault(locale);
  return publicPageMetadata({
    locale,
    path: `/cards/${card.slug}`,
    title: cardSeoTitle(card, appLocale),
    description: cardSeoDescription(card, appLocale),
  });
}

export default async function CardDetailPage({ params }: Props) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Catalog");

  const card = await getPublicCatalogCardBySlug(locale, slug).catch(() => null);
  if (!card || card.obtainable === false) notFound();

  return (
    <div className="flex w-full flex-col gap-5">
      <Link
        href="/cards"
        className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-muted transition hover:text-white"
      >
        <span aria-hidden>←</span> {t("backToCatalog")}
      </Link>

      <PlayerCardProvider cardId={card.id}>
        <section className="rounded-lg bg-white/[0.04] p-5 sm:p-8">
          <div className="grid gap-8 md:grid-cols-[minmax(0,280px)_1fr]">
            <div className="mx-auto w-full max-w-[280px] md:mx-0">
              <TradingCard card={card} priorityImage />
              <CardPhotoCredit
                card={card}
                labels={{
                  photo: t("photoCredit.photo"),
                  license: t("photoCredit.license"),
                  source: t("photoCredit.source"),
                  adaptedWebp: t("photoCredit.adaptedWebp"),
                  pixabay: t("photoCredit.pixabay"),
                  pixabayLicense: t("photoCredit.pixabayLicense"),
                  pixabayHomeUrl: PIXABAY_HOME_URL,
                  pixabayLicenseUrl: pixabayLicenseUrl(locale),
                }}
                className="mt-2 text-center text-[11px] leading-4 text-muted"
              />
            </div>
            <div className="space-y-5">
              <div>
                <div className="flex flex-wrap items-center gap-3">
                  <h1 className="text-3xl font-extrabold uppercase tracking-tight text-foreground">
                    {card.name}
                  </h1>
                  <RarityBadge rarity={card.rarity} />
                  <OwnedCardBadge />
                </div>
                {card.scientific_name && (
                  <p className="mt-1 text-lg italic text-muted">{card.scientific_name}</p>
                )}
              </div>
              {card.iucn_status && (
                <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
                  <span>{t("iucn.title")}</span>
                  <IucnBadge status={card.iucn_status} />
                </div>
              )}
              <p className="leading-relaxed text-white/85">{card.description}</p>
              <CardPlayerZone card={card} locale={locale} />
            </div>
          </div>
        </section>
      </PlayerCardProvider>
    </div>
  );
}
