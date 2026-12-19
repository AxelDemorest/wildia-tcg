import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { noIndexMetadata } from "@/server/seo/metadata";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { OpeningCeremony } from "@/components/boosters/opening-ceremony";
import { loginHref } from "@/lib/auth/return-to";
import { drawPackSlug } from "@/lib/boosters/booster-pack";
import { openingPageAction } from "@/lib/boosters/opening-page-action";
import { shopNoticeHref } from "@/lib/boosters/shop-notice";
import { loadDrawForReveal } from "@/server/boosters/load-draw";

type Props = { params: Promise<{ locale: string; drawId: string }> };

export const metadata: Metadata = noIndexMetadata();

export default async function OpeningPage({ params }: Props) {
  const { locale, drawId } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Boosters");

  const outcome = await loadDrawForReveal(locale, drawId);
  // Decided on the server, before the ceremony looks for the shop's marker.
  if (!outcome.ok) {
    const leave = openingPageAction(outcome);
    if (leave.kind === "not-found") notFound();
    if (leave.kind === "login")
      redirect(loginHref(locale, `/${locale}/boosters/opening/${drawId}`));
    redirect(shopNoticeHref(locale, leave.notice));
  }

  return (
    <div data-opening-screen className="opening-screen">
      <h1 className="sr-only">{t("openingTitle")}</h1>
      <OpeningCeremony
        drawId={outcome.draw.drawId}
        boosterSlug={drawPackSlug(outcome.draw.booster)}
        cards={outcome.draw.cards}
      />
    </div>
  );
}
