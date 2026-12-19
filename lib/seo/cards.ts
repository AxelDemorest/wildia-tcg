import type { CardRarity, CatalogCard } from "@/lib/cards/types";
import { clipMetaDescription, SITE_NAME } from "@/lib/seo/site";

const RARITY_LABEL: Record<"fr" | "en", Record<CardRarity, string>> = {
  fr: {
    common: "commune",
    uncommon: "peu commune",
    rare: "rare",
    epic: "épique",
    legendary: "légendaire",
    mythic: "mythique",
  },
  en: {
    common: "common",
    uncommon: "uncommon",
    rare: "rare",
    epic: "epic",
    legendary: "legendary",
    mythic: "mythic",
  },
};

export function cardSeoTitle(
  card: Pick<CatalogCard, "name" | "scientific_name" | "rarity">,
  locale: "fr" | "en",
): string {
  const rarity = RARITY_LABEL[locale][card.rarity];
  const species = card.scientific_name ? `${card.name} (${card.scientific_name})` : card.name;
  return locale === "fr"
    ? `${species} — carte ${rarity}`
    : `${species} — ${rarity} card`;
}

export function cardSeoDescription(
  card: Pick<CatalogCard, "name" | "description" | "scientific_name" | "rarity">,
  locale: "fr" | "en",
): string {
  const rarity = RARITY_LABEL[locale][card.rarity];
  const lead =
    locale === "fr"
      ? `Carte ${rarity} ${card.name} dans ${SITE_NAME}. `
      : `${rarity} ${card.name} card in ${SITE_NAME}. `;
  return clipMetaDescription(`${lead}${card.description}`);
}
