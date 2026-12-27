"use client";

import { useTranslations } from "next-intl";
import { usePlayerSession } from "@/components/layout/player-session";
import { BoosterIcon } from "@/components/ui/icons";
import { Link } from "@/i18n/navigation";

/**
 * The hero's main button, chosen by the browser once it has read the session: open a booster for
 * a player, create an account for a visitor. A placeholder of the same size until then.
 */
export function HomeHeroAction() {
  const t = useTranslations("Home");
  const session = usePlayerSession();

  if (session.status === "loading") {
    return (
      <span aria-hidden className="inline-block h-11 w-44 animate-pulse rounded-full bg-white/10" />
    );
  }

  const player = session.status === "player";
  return (
    <Link
      href={player ? "/boosters" : "/signup"}
      className="inline-flex items-center gap-2 rounded-full bg-brand px-5 py-3 text-sm font-semibold text-white shadow-[inset_0_1px_0_rgb(255_255_255_/_0.18),0_10px_24px_-10px_rgb(0_0_0_/_0.6)] transition hover:bg-brand-strong"
    >
      <BoosterIcon />
      {player ? t("heroCtaBooster") : t("heroCtaJoin")}
    </Link>
  );
}
