import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { CardReportDialog } from "@/components/cards/card-report-dialog";
import { IucnBadge } from "@/components/cards/iucn-badge";
import { RarityBadge } from "@/components/cards/rarity-badge";
import { CardPhotoCredit } from "@/components/cards/card-photo-credit";
import { TradingCard } from "@/components/cards/trading-card";
import { Badge } from "@/components/ui/badge";
import { Link } from "@/i18n/navigation";
import { getRequestUser } from "@/server/auth/require-user";
import { getCatalogCardBySlug } from "@/server/cards/queries";
import { playerHasOpenCardReport } from "@/server/cards/reports";
import { getUserCardQuantity } from "@/server/inventory/queries";
import { PIXABAY_HOME_URL, pixabayLicenseUrl } from "@/lib/cards/wikimedia-credit";
import { cardSeoDescription, cardSeoTitle } from "@/lib/seo/cards";
import { knownLocaleOrDefault } from "@/i18n/routing";
import { publicPageMetadata } from "@/server/seo/metadata";

type Props = {
  params: Promise<{ locale: string; slug: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const card = await getCatalogCardBySlug(locale, slug).catch(() => null);
  if (!card || card.obtainable === false) {
    const t = await getTranslations({ locale, namespace: "Seo" });
    return { title: t("cardNotFound"), robots: { index: false, follow: false } };
  }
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

  const card = await getCatalogCardBySlug(locale, slug).catch(() => null);
  if (!card || card.obtainable === false) notFound();

  const user = await getRequestUser();
  const quantity = user != null ? await getUserCardQuantity(user.id, card.id).catch(() => 0) : 0;
  const owns = quantity > 0;
  const hasOpenReport =
    user != null ? await playerHasOpenCardReport(user.id, card.id).catch(() => false) : false;

  return (
    <div className="flex w-full flex-col gap-5">
      <Link
        href="/cards"
        className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-muted transition hover:text-white"
      >
        <span aria-hidden>←</span> {t("backToCatalog")}
      </Link>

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
                {owns && (
                  <Badge className="bg-emerald-400/10 text-emerald-300">
                    {t("ownedBadge", { count: quantity })}
                  </Badge>
                )}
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
            {user ? (
              <CardReportDialog card={card} locale={locale} hasOpenReport={hasOpenReport} />
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3">
                <p className="text-sm text-white/75">{t("report.loginCta")}</p>
                <Link
                  href={{
                    pathname: "/login",
                    query: { returnTo: `/${locale}/cards/${card.slug}` },
                  }}
                  className="inline-flex min-h-11 items-center rounded-full bg-brand px-4 text-sm font-semibold text-white transition hover:bg-brand-strong"
                >
                  {t("report.loginAction")}
                </Link>
              </div>
            )}
            {!owns && (
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-md bg-white/[0.04] p-4">
                <p className="text-sm text-white/75">{t("notOwnedHint")}</p>
                <div className="flex flex-wrap gap-2">
                  <Link
                    href="/boosters"
                    className="rounded-md bg-brand px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-strong"
                  >
                    {t("ctaBoosters")}
                  </Link>
                  {user && (
                    <Link
                      href={`/players/${user.id}/collection`}
                      className="rounded-md border border-border bg-white/[0.03] px-4 py-2 text-sm font-medium transition hover:border-border-strong hover:bg-white/[0.06]"
                    >
                      {t("ctaCollection")}
                    </Link>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
