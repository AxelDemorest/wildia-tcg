"use client";

import { useTranslations } from "next-intl";
import { usePlayerCard } from "@/components/layout/player-session";
import { Badge } from "@/components/ui/badge";

/** The quantity of the card the signed-in player owns, read in the browser; nothing otherwise. */
export function OwnedCardBadge() {
  const t = useTranslations("Catalog");
  const { quantity } = usePlayerCard();

  if (!quantity) return null;
  return (
    <Badge className="bg-emerald-400/10 text-emerald-300">
      {t("ownedBadge", { count: quantity })}
    </Badge>
  );
}
