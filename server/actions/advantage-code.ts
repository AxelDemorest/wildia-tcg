"use server";

import { refresh } from "next/cache";
import { runRedeemAdvantageCode, type AdvantageRedeemResult } from "@/lib/advantage/redeem";
import { assertAdvantageRedeemRateLimit } from "@/server/rate-limit/enforce";
import { redeemAdvantageCode } from "@/server/advantage/redeem";
import { getUser } from "@/server/auth/require-user";

/**
 * Activates a Code avantage for the signed-in player, from their profile. The account is the
 * session, never a field of the form.
 */
export async function redeemAdvantageCodeAction(
  _prev: AdvantageRedeemResult | null,
  formData: FormData,
): Promise<AdvantageRedeemResult> {
  return runRedeemAdvantageCode(
    { code: formData.get("code") },
    {
      getUserId: async () => (await getUser())?.id ?? null,
      checkRateLimit: assertAdvantageRedeemRateLimit,
      redeem: redeemAdvantageCode,
      refresh,
    },
  );
}
