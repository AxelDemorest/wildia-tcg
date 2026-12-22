import { getTranslations } from "next-intl/server";
import type { AppLocale } from "@/i18n/routing";
import { boosterName } from "@/lib/admin/booster-name";
import { rarityTotal, slotShares } from "@/lib/admin/booster-shares";
import { CARD_RARITIES } from "@/lib/cards/types";
import { formatChance } from "@/lib/legal/chance-format";
import { loadDrawTransparency } from "@/server/boosters/definitions";

type Props = { locale: AppLocale };

/**
 * The unversioned part of the "Transparence des tirages" page: the active définitions de booster
 * as they are now, read at each visit. A failed read shows a message instead, never an error.
 */
export async function DrawTransparencyBoosters({ locale }: Props) {
  const [t, tBoosters, tPack, tRarity, result] = await Promise.all([
    getTranslations("Legal.drawTransparency"),
    getTranslations("Boosters"),
    getTranslations("Boosters.pack"),
    getTranslations("Catalog.rarity"),
    loadDrawTransparency(),
  ]);

  const heading = <h2 className="text-xl font-bold text-foreground">{t("heading")}</h2>;
  if (result.kind === "failed") {
    return (
      <section className="mt-8">
        {heading}
        <p className="mt-3 leading-relaxed text-white/85">{t("failed")}</p>
      </section>
    );
  }

  const shares = slotShares(result.boosters, locale, formatChance);
  return (
    <section className="mt-8">
      {heading}
      <p className="mt-3 leading-relaxed text-white/85">{t("intro")}</p>
      {result.slotCount !== null && (
        <p className="mt-3 leading-relaxed text-white/85">
          {t("slotsPerOffer", { count: result.slotCount })}
        </p>
      )}
      <div className="mt-4 flex flex-col gap-4">
        {result.boosters.map((booster) => {
          const total = rarityTotal(booster.rarityWeights);
          const headingId = `draw-booster-${booster.slug}`;
          return (
            <article
              key={booster.slug}
              aria-labelledby={headingId}
              className="rounded-md bg-white/[0.04] p-4"
            >
              <h3 id={headingId} className="text-lg font-semibold text-foreground">
                {boosterName(booster.slug, tPack)}
              </h3>
              <p className="mt-1 text-sm text-muted">
                {tBoosters("cost", { amount: booster.costCoins })} ·{" "}
                {tBoosters("slots", { count: booster.slots })}
              </p>
              <p className="mt-1 text-sm text-muted">
                {t("slotShare", { share: shares[booster.slug] })}
              </p>
              <dl className="mt-3 grid grid-cols-[auto_auto] justify-start gap-x-6 gap-y-1">
                {CARD_RARITIES.map((rarity) => (
                  <div key={rarity} className="contents">
                    <dt className="text-white/85">{tRarity(rarity)}</dt>
                    <dd className="text-right font-medium tabular-nums text-foreground">
                      {formatChance(booster.rarityWeights[rarity], total, locale)}
                      {booster.rarityMax[rarity] !== null
                        ? ` · ${t("rarityMax", { count: booster.rarityMax[rarity] })}`
                        : ""}
                    </dd>
                  </div>
                ))}
              </dl>
            </article>
          );
        })}
      </div>
    </section>
  );
}
