"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { BoosterIcon, LeafIcon, UsersIcon } from "@/components/ui/icons";
import type { SiteStats } from "@/lib/stats/site-stats";

/** The counters, read by the browser from a route the CDN keeps for a minute: an unreadable one leaves the bar empty. */
export function SiteStatsBar() {
  const t = useTranslations("Layout");
  const locale = useLocale();
  const [stats, setStats] = useState<SiteStats | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/site-stats")
      .then((response) => (response.ok ? (response.json() as Promise<SiteStats | null>) : null))
      .catch(() => null)
      .then((read) => {
        if (active) setStats(read);
      });
    return () => {
      active = false;
    };
  }, []);

  if (!stats) return <SiteStatsBarShell />;

  const format = new Intl.NumberFormat(locale);
  const items = [
    {
      icon: <BoosterIcon className="size-3.5 text-secondary" />,
      value: stats.boostersOpenedToday,
      label: t("statsBoostersToday"),
    },
    {
      icon: <UsersIcon className="size-3.5 text-emerald-400" />,
      value: stats.players,
      label: t("statsPlayers"),
    },
    {
      icon: <LeafIcon className="size-3.5 text-violet-300" />,
      value: stats.species,
      label: t("statsSpecies"),
    },
  ];

  return (
    <SiteStatsBarShell>
      <ul aria-label={t("statsLabel")} className="flex items-center gap-6">
        {items.map((item) => (
          <li key={item.label} className="flex items-center gap-1.5 whitespace-nowrap">
            {item.icon}
            <span className="font-semibold tabular-nums text-white/90">{format.format(item.value)}</span>
            <span className="hidden sm:inline">{item.label}</span>
          </li>
        ))}
      </ul>
    </SiteStatsBarShell>
  );
}

function SiteStatsBarShell({ children }: { children?: React.ReactNode }) {
  return (
    <div
      data-site-stats
      className="flex h-8 shrink-0 items-center overflow-hidden border-b border-border bg-background px-4 text-[11px] text-muted sm:px-6"
    >
      {children}
    </div>
  );
}
