"use client";

import { useTranslations } from "next-intl";
import { HeaderCurrencyOrbSkeleton } from "@/components/layout/header-currency-orb-skeleton";
import { usePlayerSession } from "@/components/layout/player-session";
import { CoinIcon } from "@/components/ui/icons";

function formatCompact(value: number): string {
  const n = Math.floor(value);
  if (n >= 100_000) return `${Math.round(n / 1000)}k`;
  if (n >= 10_000) return `${(n / 1000).toFixed(1).replace(/\.0$/, "")}k`;
  return n.toLocaleString();
}

const pillClass =
  "inline-flex h-9 items-center gap-2 rounded-md bg-white/[0.04] py-1.5 pl-2 pr-3 text-sm font-bold tabular-nums";

/** The signed-in player's balance, read by the browser. */
export function HeaderCurrencyOrb() {
  const session = usePlayerSession();
  const t = useTranslations("Economy");

  if (session.status !== "player" || session.balance === undefined) {
    return <HeaderCurrencyOrbSkeleton />;
  }

  if (session.balance === null) {
    return (
      <div
        data-tour="coins"
        className={`${pillClass} text-muted`}
        title={t("balanceError")}
        aria-label={t("balanceUnavailable")}
      >
        <CoinIcon className="size-5 opacity-50" />—
      </div>
    );
  }

  const { balance } = session.balance;
  return (
    <div
      data-tour="coins"
      className={pillClass}
      title={`${Math.floor(balance).toLocaleString()} ${t("currencyShort")}`}
    >
      <CoinIcon className="size-5" />
      {formatCompact(balance)}
      <span className="hidden text-xs font-medium text-muted sm:inline">{t("currencyShort")}</span>
    </div>
  );
}
