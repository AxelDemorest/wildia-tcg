import { decimalIn, emptyOrWholeNumberIn, wholeNumberIn, type Bounds } from "@/lib/admin/whole-number";
import { CARD_RARITIES, type CardRarity } from "@/lib/cards/types";

/** A booster card's values: `T` for each number, a string in the form or a number once read. */
export type BoosterCard<T> = {
  costCoins: T;
  slots: T;
  shopWeight: T;
  isActive: boolean;
  rarityWeights: Record<CardRarity, T>;
  /** Empty in the form, `null` once read: no ceiling for that rarity. */
  rarityMax: Record<CardRarity, T extends number ? number | null : T>;
};

/**
 * A booster définition as the Paramètres page shows and edits it: every rarity has a chance, 0
 * for one the définition does not list, and a max of `null` when it has no ceiling.
 */
export type BoosterSettings = { slug: string } & BoosterCard<number>;

/**
 * A value of a booster définition, as the historique des paramètres names it: its
 * booster_definitions column, or `rarity_weights.<rarity>` for one rarity's chance, or
 * `rarity_max.<rarity>` for one rarity's ceiling.
 */
export type BoosterField =
  | "cost_coins"
  | "slots"
  | "shop_weight"
  | "is_active"
  | `rarity_weights.${CardRarity}`
  | `rarity_max.${CardRarity}`;

/** The values of a booster définition that are numbers: all but whether it is active. */
export type NumericBoosterField = Exclude<BoosterField, "is_active">;

export const BOOSTER_FIELDS: readonly BoosterField[] = [
  "cost_coins",
  "slots",
  "shop_weight",
  "is_active",
  ...CARD_RARITIES.map((rarity) => `rarity_weights.${rarity}` as const),
  ...CARD_RARITIES.map((rarity) => `rarity_max.${rarity}` as const),
];

/** A value of a booster définition: a number, whether it is active, or null for an unlimited max. */
export type BoosterValue = number | boolean | null;

/** The changes to a booster définition, by booster_definitions column: only the values given. */
export type BoosterChanges = {
  cost_coins?: number;
  slots?: number;
  shop_weight?: number;
  is_active?: boolean;
  /** The chances of the rarities given; the others keep theirs. */
  rarity_weights?: Partial<Record<CardRarity, number>>;
  /** The ceilings of the rarities given; `null` clears a ceiling. */
  rarity_max?: Partial<Record<CardRarity, number | null>>;
};

export function isBoosterField(value: unknown): value is BoosterField {
  return BOOSTER_FIELDS.some((field) => field === value);
}

/** One value per rarity, from common to mythic. */
export function byRarity<T>(valueOf: (rarity: CardRarity) => T): Record<CardRarity, T> {
  return {
    common: valueOf("common"),
    uncommon: valueOf("uncommon"),
    rare: valueOf("rare"),
    epic: valueOf("epic"),
    legendary: valueOf("legendary"),
    mythic: valueOf("mythic"),
  };
}

/**
 * A booster_definitions row as the database sends it: a numeric column may come as a number or
 * as a string ("150.0000"), rarity_weights lists only the rarities the définition draws, and
 * rarity_max lists only the rarities that have a ceiling.
 */
export type BoosterRow = {
  slug: string;
  cost_coins: number | string;
  slots: number;
  shop_weight: number | string;
  is_active: boolean;
  rarity_weights: Partial<Record<CardRarity, number>>;
  rarity_max?: Partial<Record<CardRarity, number>> | null;
};

function maxFromRow(row: BoosterRow, rarity: CardRarity): number | null {
  const value = row.rarity_max?.[rarity];
  return typeof value === "number" ? value : null;
}

/** A booster définition as the page shows it; the seeded ones list no mythic chance: 0. */
export function boosterFromRow(row: BoosterRow): BoosterSettings {
  return {
    slug: row.slug,
    costCoins: Number(row.cost_coins),
    slots: row.slots,
    shopWeight: Number(row.shop_weight),
    isActive: row.is_active,
    rarityWeights: byRarity((rarity) => row.rarity_weights[rarity] ?? 0),
    rarityMax: byRarity((rarity) => maxFromRow(row, rarity)),
  };
}

/** A booster définition's values, by the field the historique des paramètres names each with. */
export function boosterFieldValues(booster: BoosterSettings): Record<BoosterField, BoosterValue> {
  const { rarityWeights, rarityMax } = booster;
  return {
    cost_coins: booster.costCoins,
    slots: booster.slots,
    shop_weight: booster.shopWeight,
    is_active: booster.isActive,
    "rarity_weights.common": rarityWeights.common,
    "rarity_weights.uncommon": rarityWeights.uncommon,
    "rarity_weights.rare": rarityWeights.rare,
    "rarity_weights.epic": rarityWeights.epic,
    "rarity_weights.legendary": rarityWeights.legendary,
    "rarity_weights.mythic": rarityWeights.mythic,
    "rarity_max.common": rarityMax.common,
    "rarity_max.uncommon": rarityMax.uncommon,
    "rarity_max.rare": rarityMax.rare,
    "rarity_max.epic": rarityMax.epic,
    "rarity_max.legendary": rarityMax.legendary,
    "rarity_max.mythic": rarityMax.mythic,
  };
}

function rarityOfPrefix(field: BoosterField, prefix: "rarity_weights" | "rarity_max"): CardRarity | null {
  return CARD_RARITIES.find((candidate) => field === `${prefix}.${candidate}`) ?? null;
}

/** The change that sets `field` to `value`; null when the value is not of the field's kind. */
export function boosterChange(field: BoosterField, value: BoosterValue): BoosterChanges | null {
  if (typeof value === "boolean") return field === "is_active" ? { is_active: value } : null;
  const maxRarity = rarityOfPrefix(field, "rarity_max");
  if (maxRarity !== null) {
    if (value !== null && typeof value !== "number") return null;
    return { rarity_max: { [maxRarity]: value } };
  }
  if (value === null) return null;
  if (field === "cost_coins") return { cost_coins: value };
  if (field === "slots") return { slots: value };
  if (field === "shop_weight") return { shop_weight: value };
  const rarity = rarityOfPrefix(field, "rarity_weights");
  return rarity === null ? null : { rarity_weights: { [rarity]: value } };
}

/** The bounds of a booster's price, in coins. */
export const BOOSTER_PRICE: Bounds = { min: 1, max: 100_000 };
/** The bounds of the number of cards a booster holds. */
export const BOOSTER_SLOTS: Bounds = { min: 1, max: 10 };
/** The bounds of a booster's weight in the boutique's draw: at 0, it is never offered. */
export const BOOSTER_SHOP_WEIGHT: Bounds = { min: 0, max: 1_000 };
/** The bounds of each rarity's chance; a booster also needs one above 0. */
export const RARITY_CHANCE: Bounds = { min: 0, max: 1_000 };
/** The bounds of each rarity's ceiling; empty means no ceiling. */
export const RARITY_MAX: Bounds = { min: 0, max: BOOSTER_SLOTS.max };

function boundsOf(field: NumericBoosterField): Bounds {
  if (field === "cost_coins") return BOOSTER_PRICE;
  if (field === "slots") return BOOSTER_SLOTS;
  if (field === "shop_weight") return BOOSTER_SHOP_WEIGHT;
  if (field.startsWith("rarity_max.")) return RARITY_MAX;
  return RARITY_CHANCE;
}

/** Why a value is refused; anything that is not a whole number is out of range. */
export type BoosterValueError = "out_of_range";

export type ParsedBoosterValue =
  { ok: true; value: number | null } | { ok: false; error: BoosterValueError };

function parseNumericBoosterField(field: NumericBoosterField, raw: unknown): number | null | undefined {
  if (field.startsWith("rarity_max.")) {
    const parsed = emptyOrWholeNumberIn(raw, RARITY_MAX);
    return parsed.ok ? parsed.value : undefined;
  }
  if (field.startsWith("rarity_weights.")) return decimalIn(raw, RARITY_CHANCE);
  return wholeNumberIn(raw, boundsOf(field));
}

/** A number of a booster définition as a form sends it, within its field's bounds. */
export function parseBoosterValue(field: NumericBoosterField, raw: unknown): ParsedBoosterValue {
  if (field.startsWith("rarity_max.")) {
    const parsed = emptyOrWholeNumberIn(raw, RARITY_MAX);
    return parsed.ok ? { ok: true, value: parsed.value } : { ok: false, error: "out_of_range" };
  }
  const value = parseNumericBoosterField(field, raw);
  return value === null || value === undefined
    ? { ok: false, error: "out_of_range" }
    : { ok: true, value };
}

/** Why a booster card is refused, by form field: only the fields refused. */
export type BoosterCardErrors = {
  costCoins?: BoosterValueError;
  slots?: BoosterValueError;
  shopWeight?: BoosterValueError;
  /** The rarities whose chance is refused. */
  rarityWeights?: Partial<Record<CardRarity, BoosterValueError>>;
  /** The rarities whose ceiling is refused. */
  rarityMax?: Partial<Record<CardRarity, BoosterValueError>>;
  /** Every chance read, and all at 0: the booster could not draw a single card. */
  chances?: "no_positive_chance";
  /** Every ceiling of a rarity with a chance is set, and they cannot fill the booster. */
  maxes?: "too_low";
};

export type ParsedBoosterCard =
  { ok: true; values: BoosterCard<number> } | { ok: false; fields: BoosterCardErrors };

function isEveryChanceRead(
  chances: Record<CardRarity, number | null>,
): chances is Record<CardRarity, number> {
  return CARD_RARITIES.every((rarity) => chances[rarity] !== null);
}

function isEveryMaxRead(
  maxes: Record<CardRarity, number | null | undefined>,
): maxes is Record<CardRarity, number | null> {
  return CARD_RARITIES.every((rarity) => maxes[rarity] !== undefined);
}

/** Whether the ceilings of rarities with a chance can fill `slots` cards. */
export function rarityMaxFillsSlots(
  rarityWeights: Record<CardRarity, number>,
  rarityMax: Record<CardRarity, number | null>,
  slots: number,
): boolean {
  let sum = 0;
  for (const rarity of CARD_RARITIES) {
    if (rarityWeights[rarity] <= 0) continue;
    const max = rarityMax[rarity];
    if (max === null) return true;
    sum += max;
  }
  return sum >= slots;
}

/** A booster card as a form sends it, every value within its bounds; every refusal is reported. */
export function parseBoosterCard(form: BoosterCard<unknown>): ParsedBoosterCard {
  const costCoins = wholeNumberIn(form.costCoins, BOOSTER_PRICE);
  const slots = wholeNumberIn(form.slots, BOOSTER_SLOTS);
  const shopWeight = wholeNumberIn(form.shopWeight, BOOSTER_SHOP_WEIGHT);
  const chances = byRarity((rarity) => decimalIn(form.rarityWeights[rarity], RARITY_CHANCE));
  const rarityWeights = isEveryChanceRead(chances) ? chances : null;
  const maxes = byRarity((rarity) => {
    const parsed = emptyOrWholeNumberIn(form.rarityMax[rarity], RARITY_MAX);
    return parsed.ok ? parsed.value : undefined;
  });
  const rarityMax = isEveryMaxRead(maxes) ? maxes : null;

  const fields: BoosterCardErrors = {};
  if (costCoins === null) fields.costCoins = "out_of_range";
  if (slots === null) fields.slots = "out_of_range";
  if (shopWeight === null) fields.shopWeight = "out_of_range";
  if (rarityWeights === null) {
    fields.rarityWeights = Object.fromEntries(
      CARD_RARITIES.filter((rarity) => chances[rarity] === null).map(
        (rarity) => [rarity, "out_of_range"] as const,
      ),
    );
  } else if (!CARD_RARITIES.some((rarity) => rarityWeights[rarity] > 0)) {
    fields.chances = "no_positive_chance";
  }
  if (rarityMax === null) {
    fields.rarityMax = Object.fromEntries(
      CARD_RARITIES.filter((rarity) => maxes[rarity] === undefined).map(
        (rarity) => [rarity, "out_of_range"] as const,
      ),
    );
  } else if (
    rarityWeights !== null &&
    slots !== null &&
    !fields.chances &&
    !rarityMaxFillsSlots(rarityWeights, rarityMax, slots)
  ) {
    fields.maxes = "too_low";
  }

  if (
    costCoins === null ||
    slots === null ||
    shopWeight === null ||
    rarityWeights === null ||
    rarityMax === null ||
    fields.chances ||
    fields.maxes
  ) {
    return { ok: false, fields };
  }
  return {
    ok: true,
    values: { costCoins, slots, shopWeight, isActive: form.isActive, rarityWeights, rarityMax },
  };
}
