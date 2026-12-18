import { wholeNumberIn, type Bounds } from "@/lib/admin/whole-number";

/** A Code avantage, as stored: upper case, 3 to 32 characters, no hyphen at either end. */
export const ADVANTAGE_CODE_MAX_LENGTH = 32;

export const ADVANTAGE_CODE_PATTERN = /^[A-Z0-9][A-Z0-9-]{1,30}[A-Z0-9]$/;

/** Whole coins a code may grant: the same ceiling as an ajout de pièces. */
export const ADVANTAGE_COIN_AMOUNT: Bounds = { min: 1, max: 9_999_999_999 };

/** Copies of one species a code may grant, and how many species one code may list. */
export const ADVANTAGE_CARD_QUANTITY: Bounds = { min: 1, max: 99 };
export const ADVANTAGE_CARD_LIMIT = 10;

export type AdvantageUsage = "single" | "per_player";
export type AdvantageRewardKind = "coins" | "cards";

export type AdvantageCardGrant = { cardId: string; quantity: number };

export type AdvantageCodeDraft = {
  code: string;
  usage: AdvantageUsage;
  rewardKind: AdvantageRewardKind;
  /** Set for a coin advantage, null for cards. */
  coinAmount: number | null;
  cards: AdvantageCardGrant[];
};

/** Why a field of the creation form is refused. */
export type AdvantageCodeFieldErrors = {
  code?: "invalid";
  usage?: "invalid";
  reward?: "invalid";
  coinAmount?: "out_of_range";
  cards?: "invalid";
};

/**
 * The Code avantage a player typed, trimmed and upper-cased; `null` when there is no code to
 * use (not a string, blank, or not a code's shape). Whether it exists is the database's business.
 */
export function normalizeAdvantageCode(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const code = value.trim().toUpperCase();
  return ADVANTAGE_CODE_PATTERN.test(code) ? code : null;
}

function usageOf(raw: unknown): AdvantageUsage | null {
  return raw === "single" || raw === "per_player" ? raw : null;
}

function rewardOf(raw: unknown): AdvantageRewardKind | null {
  return raw === "coins" || raw === "cards" ? raw : null;
}

function asList(raw: unknown): string[] {
  if (typeof raw === "string") return [raw];
  if (Array.isArray(raw)) return raw.filter((item): item is string => typeof item === "string");
  return [];
}

/**
 * The creation form, as the browser sends it. Card ids and quantities travel as parallel lists.
 * A coin advantage ignores the card lists; a card advantage ignores the amount. Every refused
 * field is reported together.
 */
export function parseAdvantageCodeDraft(form: {
  code: unknown;
  usage: unknown;
  rewardKind: unknown;
  coinAmount: unknown;
  cardIds: unknown;
  quantities: unknown;
}): { ok: true; draft: AdvantageCodeDraft } | { ok: false; fields: AdvantageCodeFieldErrors } {
  const fields: AdvantageCodeFieldErrors = {};
  const code = normalizeAdvantageCode(form.code);
  const usage = usageOf(form.usage);
  const rewardKind = rewardOf(form.rewardKind);
  if (!code) fields.code = "invalid";
  if (!usage) fields.usage = "invalid";
  if (!rewardKind) fields.reward = "invalid";

  let coinAmount: number | null = null;
  let cards: AdvantageCardGrant[] = [];

  if (rewardKind === "coins") {
    coinAmount = wholeNumberIn(form.coinAmount, ADVANTAGE_COIN_AMOUNT);
    if (coinAmount === null) fields.coinAmount = "out_of_range";
  } else if (rewardKind === "cards") {
    const ids = asList(form.cardIds);
    const quantities = asList(form.quantities);
    const seen = new Set<string>();
    if (ids.length === 0 || ids.length > ADVANTAGE_CARD_LIMIT || ids.length !== quantities.length) {
      fields.cards = "invalid";
    } else {
      for (let index = 0; index < ids.length; index += 1) {
        const cardId = ids[index];
        const quantity = wholeNumberIn(quantities[index], ADVANTAGE_CARD_QUANTITY);
        // Card ids are uuids. A duplicate species would grant twice through two lines.
        if (!/^[0-9a-f-]{36}$/i.test(cardId) || quantity === null || seen.has(cardId)) {
          fields.cards = "invalid";
          cards = [];
          break;
        }
        seen.add(cardId);
        cards.push({ cardId, quantity });
      }
    }
  }

  if (Object.keys(fields).length > 0 || !code || !usage || !rewardKind) {
    return { ok: false, fields };
  }

  return { ok: true, draft: { code, usage, rewardKind, coinAmount, cards } };
}
