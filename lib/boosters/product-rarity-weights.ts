import { CARD_RARITIES, type CardRarity } from "@/lib/cards/types";

/** Product booster slugs installed by migrations (`standard` … `relic`). */
export const PRODUCT_BOOSTER_SLUGS = [
  "standard",
  "premium",
  "elite",
  "prestige",
  "apex",
  "relic",
] as const;

export type ProductBoosterSlug = (typeof PRODUCT_BOOSTER_SLUGS)[number];

export type RarityWeightTable = Record<CardRarity, number>;

/**
 * Default `rarity_weights` per product booster (relative chances, total 100 each).
 * Early tiers: very low legendary / mythic; relic draws epic and above only.
 */
export const PRODUCT_RARITY_WEIGHTS: Record<ProductBoosterSlug, RarityWeightTable> = {
  standard: {
    common: 63,
    uncommon: 27.5,
    rare: 9,
    epic: 0.4,
    legendary: 0.08,
    mythic: 0.02,
  },
  premium: {
    common: 49,
    uncommon: 31,
    rare: 17,
    epic: 2.5,
    legendary: 0.4,
    mythic: 0.1,
  },
  elite: {
    common: 38,
    uncommon: 29,
    rare: 23,
    epic: 7.5,
    legendary: 1.8,
    mythic: 0.7,
  },
  prestige: {
    common: 26,
    uncommon: 23,
    rare: 27,
    epic: 16,
    legendary: 6,
    mythic: 2,
  },
  apex: {
    common: 12,
    uncommon: 16,
    rare: 26,
    epic: 30,
    legendary: 12,
    mythic: 4,
  },
  relic: {
    common: 0,
    uncommon: 0,
    rare: 0,
    epic: 52,
    legendary: 33,
    mythic: 15,
  },
};