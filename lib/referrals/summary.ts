import { z } from "zod";

export type ReferralSummary = {
  /** As a Parrain: Filleuls who have not opened their first booster yet. */
  pending: number;
  /** As a Parrain: Filleuls whose first opening paid the rewards. */
  rewarded: number;
  /** As a Filleul: their own Parrainage; `null` for an account that is no Filleul. */
  refereeStatus: "pending" | "settled" | null;
};

export type ReferralSummaryLoad = { kind: "ready"; summary: ReferralSummary } | { kind: "failed" };

type Deps = {
  /** The payload of get_referral_summary for the signed-in player. */
  read: () => Promise<unknown>;
  logError?: (message: string, error: unknown) => void;
};

const summarySchema = z.object({
  pending: z.number(),
  rewarded: z.number(),
  referee_status: z.enum(["pending", "settled"]).nullable(),
});

/**
 * What the Parrainage tab shows besides the code. A read that fails, throws before returning a
 * promise, or gives an unexpected payload gives `failed` and is logged: the tab keeps the code.
 */
export async function runLoadReferralSummary(deps: Deps): Promise<ReferralSummaryLoad> {
  try {
    const row = summarySchema.parse(await deps.read());
    return {
      kind: "ready",
      summary: { pending: row.pending, rewarded: row.rewarded, refereeStatus: row.referee_status },
    };
  } catch (error) {
    deps.logError?.("Referral summary: reading get_referral_summary failed.", error);
    return { kind: "failed" };
  }
}
