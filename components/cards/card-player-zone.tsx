"use client";

import { useTranslations } from "next-intl";
import { CardReportDialog } from "@/components/cards/card-report-dialog";
import { usePlayerCard, usePlayerSession } from "@/components/layout/player-session";
import { Link } from "@/i18n/navigation";
import type { CatalogCard } from "@/lib/cards/types";

type Props = {
  card: CatalogCard;
  locale: string;
};

/**
 * What the card page shows of the player, read in the browser so the page itself stays cacheable.
 * While the session or the player's reads are unknown the zone is empty, its height reserved.
 */
export function CardPlayerZone({ card, locale }: Props) {
  const t = useTranslations("Catalog");
  const session = usePlayerSession();
  const { quantity, hasOpenReport, markReportOpen } = usePlayerCard();

  const isPlayer = session.status === "player";
  const ready =
    session.status === "visitor" ||
    (isPlayer && quantity !== undefined && hasOpenReport !== undefined);
  if (!ready) return <div className="min-h-32" aria-hidden />;

  return (
    <div className="min-h-32 space-y-5">
      {isPlayer ? (
        <CardReportDialog
          card={card}
          locale={locale}
          hasOpenReport={hasOpenReport === true}
          onReported={markReportOpen}
        />
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3">
          <p className="text-sm text-white/75">{t("report.loginCta")}</p>
          <Link
            href={{ pathname: "/login", query: { returnTo: `/${locale}/cards/${card.slug}` } }}
            className="inline-flex min-h-11 items-center rounded-full bg-brand px-4 text-sm font-semibold text-white transition hover:bg-brand-strong"
          >
            {t("report.loginAction")}
          </Link>
        </div>
      )}
      {!quantity && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-md bg-white/[0.04] p-4">
          <p className="text-sm text-white/75">{t("notOwnedHint")}</p>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/boosters"
              className="rounded-md bg-brand px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-strong"
            >
              {t("ctaBoosters")}
            </Link>
            {isPlayer && (
              <Link
                href={`/players/${session.userId}/collection`}
                className="rounded-md border border-border bg-white/[0.03] px-4 py-2 text-sm font-medium transition hover:border-border-strong hover:bg-white/[0.06]"
              >
                {t("ctaCollection")}
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
