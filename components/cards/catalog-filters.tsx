"use client";

import { usePathname, useRouter } from "@/i18n/navigation";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { FilterGroup, FilterRow } from "@/components/cards/filter-sidebar";
import { CARD_RARITIES, type CardRarity } from "@/lib/cards/types";

/** Rarest first, as the sidebar reads from the top. */
const RARITIES_DESC = [...CARD_RARITIES].reverse();

const DIAMOND: Record<CardRarity, string> = {
  mythic: "bg-fuchsia-300",
  legendary: "bg-amber-300",
  epic: "bg-violet-400",
  rare: "bg-sky-400",
  uncommon: "bg-emerald-400",
  common: "bg-zinc-400",
};

type Props = {
  counts: Record<CardRarity, number>;
};

/** The rarity filter of a card list: one row per rarity, with how many cards it holds. */
export function CatalogFilters({ counts }: Props) {
  const t = useTranslations("Catalog");
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const current = searchParams.get("rarity") as CardRarity | null;

  function setRarity(value: CardRarity) {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("page");
    if (current === value) params.delete("rarity");
    else params.set("rarity", value);
    const query = params.toString();
    router.push(query ? `${pathname}?${query}` : pathname);
  }

  return (
    <FilterGroup title={t("filterLabel")}>
      {RARITIES_DESC.map((rarity) => (
        <FilterRow
          key={rarity}
          active={current === rarity}
          onClick={() => setRarity(rarity)}
          label={t(`rarity.${rarity}`)}
          count={counts[rarity]}
          marker={
            <span aria-hidden className={`size-2 shrink-0 rotate-45 rounded-[1px] ${DIAMOND[rarity]}`} />
          }
        />
      ))}
    </FilterGroup>
  );
}
