import "server-only";

import type { AdvantageRedeemReply } from "@/lib/advantage/redeem";
import { createServiceClient } from "@/lib/supabase/admin";

function numberOrNull(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value))) {
    return Number(value);
  }
  return null;
}

function replyOf(data: unknown): AdvantageRedeemReply {
  if (!data || typeof data !== "object") throw new Error("advantage redeem: empty answer");
  const row = data as { status?: unknown; coins?: unknown; cards?: unknown };
  if (row.status === "granted") {
    return { status: "granted", coins: numberOrNull(row.coins), cards: numberOrNull(row.cards) };
  }
  if (
    row.status === "unknown" ||
    row.status === "inactive" ||
    row.status === "exhausted" ||
    row.status === "already_redeemed"
  ) {
    return { status: row.status };
  }
  throw new Error("advantage redeem: unexpected answer");
}

/** Service role: nobody else may grant an advantage. */
export async function redeemAdvantageCode(
  userId: string,
  code: string,
): Promise<AdvantageRedeemReply> {
  const { data, error } = await createServiceClient().rpc("redeem_advantage_code", {
    p_user_id: userId,
    p_code: code,
  });
  if (error) throw new Error(error.message);
  return replyOf(data);
}

/** Service role: the answer tells which Codes avantage can still be activated. */
export async function isAdvantageCodeClaimable(code: string): Promise<boolean> {
  const { data, error } = await createServiceClient().rpc("advantage_code_claimable", {
    p_code: code,
  });
  if (error) throw new Error(error.message);
  return data === true;
}
