import { getLocale, getTranslations } from "next-intl/server";
import { CoinIcon } from "@/components/ui/icons";
import { FARM_RATE_BY_RARITY } from "@/lib/cards/farm-rate";
import { CARD_RARITIES, type CardRarity } from "@/lib/cards/types";
import { formatFarmPerHour } from "@/lib/chat/farm-format";

const RARITIES_DESC = [...CARD_RARITIES].reverse();

const DIAMOND: Record<CardRarity, string> = {
  mythic: "bg-fuchsia-300",
  legendary: "bg-amber-300",
  epic: "bg-violet-400",
  rare: "bg-sky-400",
  uncommon: "bg-emerald-400",
  common: "bg-zinc-400",
};

/** How many coins one species of each rarity farms in an hour. */
export async function CollectionRarityFarm() {
  const t = await getTranslations("Collection");
  const tCatalog = await getTranslations("Catalog");
  const locale = await getLocale();

  return (
    <section aria-labelledby="collection-rarity-farm-title">
      <h3
        id="collection-rarity-farm-title"
        className="py-1.5 text-sm font-semibold text-white"
      >
        {t("rarityFarmTitle")}
      </h3>
      <ul className="mt-0.5 flex flex-col">
        {RARITIES_DESC.map((rarity) => {
          const perHour = formatFarmPerHour(FARM_RATE_BY_RARITY[rarity] * 3600, locale);
          return (
            <li
              key={rarity}
              className="flex items-center gap-2.5 px-1 py-1.5 text-sm text-white/75"
            >
              <span
                aria-hidden
                className={`size-2 shrink-0 rotate-45 rounded-[1px] ${DIAMOND[rarity]}`}
              />
              <span className="min-w-0 flex-1 truncate">{tCatalog(`rarity.${rarity}`)}</span>
              <span className="inline-flex shrink-0 items-center gap-1 tabular-nums text-muted">
                <CoinIcon className="size-3.5" />
                {t("rarityFarmRate", { rate: perHour })}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
