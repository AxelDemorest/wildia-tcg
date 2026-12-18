import "server-only";

import { advantageActiveRefusalOf, advantageWriteRefusalOf } from "@/lib/admin/advantage-codes";
import type {
  AdvantageCardGrant,
  AdvantageCodeDraft,
  AdvantageRewardKind,
  AdvantageUsage,
} from "@/lib/advantage/code";
import { createServiceClient } from "@/lib/supabase/admin";

export type AdvantageCodeRecord = {
  id: string;
  code: string;
  usage: AdvantageUsage;
  rewardKind: AdvantageRewardKind;
  coinAmount: number | null;
  cards: AdvantageCardGrant[];
  active: boolean;
  redemptionCount: number;
  createdAt: string;
};

type CodeRow = {
  id: string;
  code: string;
  usage: string;
  reward_kind: string;
  coin_amount: number | string | null;
  active: boolean;
  created_at: string;
  advantage_code_cards: { card_id: string; quantity: number }[] | null;
  advantage_code_redemptions: { count: number }[] | null;
};

function isUsage(value: string): value is AdvantageUsage {
  return value === "single" || value === "per_player";
}

function isReward(value: string): value is AdvantageRewardKind {
  return value === "coins" || value === "cards";
}

function recordOf(row: CodeRow): AdvantageCodeRecord | null {
  if (!isUsage(row.usage) || !isReward(row.reward_kind)) return null;
  const count = row.advantage_code_redemptions?.[0]?.count;
  return {
    id: row.id,
    code: row.code,
    usage: row.usage,
    rewardKind: row.reward_kind,
    coinAmount: row.coin_amount === null ? null : Number(row.coin_amount),
    cards: (row.advantage_code_cards ?? []).map((card) => ({
      cardId: card.card_id,
      quantity: card.quantity,
    })),
    active: row.active,
    redemptionCount: typeof count === "number" ? count : 0,
    createdAt: row.created_at,
  };
}

/** Service role: the page lists every Code avantage, newest first. */
export async function listAdvantageCodes(): Promise<AdvantageCodeRecord[]> {
  const { data, error } = await createServiceClient()
    .from("advantage_codes")
    .select(
      "id, code, usage, reward_kind, coin_amount, active, created_at, advantage_code_cards(card_id, quantity), advantage_code_redemptions(count)",
    )
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data as CodeRow[]).flatMap((row) => {
    const record = recordOf(row);
    return record ? [record] : [];
  });
}

/** Service role: creates the code and its card lines in one transaction. */
export async function writeAdvantageCode(
  draft: AdvantageCodeDraft,
  authorId: string,
): Promise<void> {
  try {
    const { error } = await createServiceClient().rpc("admin_create_advantage_code", {
      p_code: draft.code,
      p_usage: draft.usage,
      p_reward_kind: draft.rewardKind,
      p_coin_amount: draft.coinAmount,
      p_cards: draft.cards.map((card) => ({ card_id: card.cardId, quantity: card.quantity })),
      p_author_id: authorId,
    });
    if (error) throw new Error(error.message);
  } catch (error) {
    if (advantageWriteRefusalOf(error) !== null) throw error;
    console.error("Admin advantage codes: creating a code failed.", error);
    throw error;
  }
}

/** Service role: turns a code on or off. Past activations stay. */
export async function setAdvantageCodeActive(id: string, active: boolean): Promise<void> {
  try {
    const { error } = await createServiceClient().rpc("admin_set_advantage_code_active", {
      p_id: id,
      p_active: active,
    });
    if (error) throw new Error(error.message);
  } catch (error) {
    if (advantageActiveRefusalOf(error) !== null) throw error;
    console.error(`Admin advantage codes: updating ${id} failed.`, error);
    throw error;
  }
}
