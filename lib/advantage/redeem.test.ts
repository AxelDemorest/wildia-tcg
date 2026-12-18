import { describe, expect, it, vi } from "vitest";
import { runRedeemAdvantageCode, type RedeemAdvantageDeps } from "@/lib/advantage/redeem";

function deps(reply: Awaited<ReturnType<RedeemAdvantageDeps["redeem"]>> | Error) {
  return {
    getUserId: vi.fn(async () => "user-1" as string | null),
    checkRateLimit: vi.fn(async () => true),
    redeem: vi.fn(async () => {
      if (reply instanceof Error) throw reply;
      return reply;
    }),
    refresh: vi.fn(),
  };
}

describe("runRedeemAdvantageCode", () => {
  it("refuses a visitor before looking at the code", async () => {
    const d = deps({ status: "granted", coins: 10, cards: null });
    d.getUserId.mockResolvedValue(null);

    expect(await runRedeemAdvantageCode({ code: "LANCEMENT" }, d)).toEqual({
      ok: false,
      error: "unauthenticated",
    });
    expect(d.redeem).not.toHaveBeenCalled();
    expect(d.refresh).not.toHaveBeenCalled();
  });

  it("refuses a code that is not a code's shape, without calling the database", async () => {
    const d = deps({ status: "granted", coins: 10, cards: null });

    expect(await runRedeemAdvantageCode({ code: "??" }, d)).toEqual({
      ok: false,
      error: "invalid",
    });
    expect(d.checkRateLimit).not.toHaveBeenCalled();
  });

  it("stops when the player is over the limit, and does not activate", async () => {
    const d = deps({ status: "granted", coins: 10, cards: null });
    d.checkRateLimit.mockResolvedValue(false);

    expect(await runRedeemAdvantageCode({ code: "lancement" }, d)).toEqual({
      ok: false,
      error: "rate_limited",
    });
    expect(d.redeem).not.toHaveBeenCalled();
  });

  it("grants the coins and refreshes, with the code normalized", async () => {
    const d = deps({ status: "granted", coins: 500, cards: null });

    expect(await runRedeemAdvantageCode({ code: "  lancement " }, d)).toEqual({
      ok: true,
      grant: { coins: 500 },
    });
    expect(d.redeem).toHaveBeenCalledWith("user-1", "LANCEMENT");
    expect(d.refresh).toHaveBeenCalledTimes(1);
  });

  it("grants the cards", async () => {
    const d = deps({ status: "granted", coins: null, cards: 3 });

    expect(await runRedeemAdvantageCode({ code: "CARTES" }, d)).toEqual({
      ok: true,
      grant: { cards: 3 },
    });
  });

  it.each(["unknown", "inactive", "exhausted", "already_redeemed"] as const)(
    "returns %s and does not refresh",
    async (status) => {
      const d = deps({ status });

      expect(await runRedeemAdvantageCode({ code: "LANCEMENT" }, d)).toEqual({
        ok: false,
        error: status,
      });
      expect(d.refresh).not.toHaveBeenCalled();
    },
  );

  it("answers failed when the call throws, and does not refresh", async () => {
    const d = deps(new Error("database down"));

    expect(await runRedeemAdvantageCode({ code: "LANCEMENT" }, d)).toEqual({
      ok: false,
      error: "failed",
    });
    expect(d.refresh).not.toHaveBeenCalled();
  });
});
