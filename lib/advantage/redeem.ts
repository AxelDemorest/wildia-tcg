import { normalizeAdvantageCode } from "@/lib/advantage/code";

/** What an activation wrote, when it wrote something. */
export type AdvantageGrant = { coins: number } | { cards: number };

/**
 * Why an activation did not grant. `invalid` is a code that is not even a code's shape.
 * `rate_limited` is the player's own window. The others are the database's answer.
 */
export type AdvantageRedeemError =
  | "invalid"
  | "unknown"
  | "inactive"
  | "exhausted"
  | "already_redeemed"
  | "rate_limited"
  | "unauthenticated"
  | "failed";

export type AdvantageRedeemResult =
  | { ok: true; grant: AdvantageGrant }
  | { ok: false; error: AdvantageRedeemError };

/** The database's answer, already parsed. A transport failure throws. */
export type AdvantageRedeemReply =
  | { status: "granted"; coins: number | null; cards: number | null }
  | { status: "unknown" | "inactive" | "exhausted" | "already_redeemed" };

const REFUSALS = new Set(["unknown", "inactive", "exhausted", "already_redeemed"]);

export type RedeemAdvantageDeps = {
  /** The signed-in account, or null. An action is reachable by a plain POST. */
  getUserId: () => Promise<string | null>;
  /** True when this account may try another activation. */
  checkRateLimit: (userId: string) => Promise<boolean>;
  /** Activates the normalized code for the account. Throws when the call itself fails. */
  redeem: (userId: string, code: string) => Promise<AdvantageRedeemReply>;
  /** Renders the page again, so the solde and the classeur show the grant. */
  refresh: () => void;
};

function grantOf(reply: AdvantageRedeemReply): AdvantageGrant | null {
  if (reply.status !== "granted") return null;
  if (typeof reply.coins === "number" && reply.coins > 0) return { coins: reply.coins };
  if (typeof reply.cards === "number" && reply.cards > 0) return { cards: reply.cards };
  return null;
}

/**
 * Activates a Code avantage for the signed-in player. The browser sends only the code: the
 * account comes from the session. Dependencies are injected so it runs without Next nor Supabase.
 */
export async function runRedeemAdvantageCode(
  { code }: { code: unknown },
  deps: RedeemAdvantageDeps,
): Promise<AdvantageRedeemResult> {
  const userId = await deps.getUserId();
  if (!userId) return { ok: false, error: "unauthenticated" };

  const normalized = normalizeAdvantageCode(code);
  if (!normalized) return { ok: false, error: "invalid" };

  if (!(await deps.checkRateLimit(userId))) return { ok: false, error: "rate_limited" };

  let reply: AdvantageRedeemReply;
  try {
    reply = await deps.redeem(userId, normalized);
  } catch {
    return { ok: false, error: "failed" };
  }

  const grant = grantOf(reply);
  if (grant) {
    deps.refresh();
    return { ok: true, grant };
  }
  if (REFUSALS.has(reply.status)) {
    return { ok: false, error: reply.status as AdvantageRedeemError };
  }
  return { ok: false, error: "failed" };
}
