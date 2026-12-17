import { describe, expect, it, vi } from "vitest";
import { runLoadReferralSummary } from "@/lib/referrals/summary";

// Assumed signature, like runLoadDrawTransparency: a deps object whose `read` resolves the raw
// payload of get_referral_summary; the loader parses it and never throws.
describe("runLoadReferralSummary", () => {
  it("returns ready with the parsed summary when the read gives a valid payload", async () => {
    const result = await runLoadReferralSummary({
      read: async () => ({ pending: 2, rewarded: 1, referee_status: "settled" }),
    });
    expect(result).toEqual({
      kind: "ready",
      summary: { pending: 2, rewarded: 1, refereeStatus: "settled" },
    });
  });

  it("keeps a null Filleul status for an account with no Parrainage as Filleul", async () => {
    const result = await runLoadReferralSummary({
      read: async () => ({ pending: 0, rewarded: 0, referee_status: null }),
    });
    expect(result).toEqual({
      kind: "ready",
      summary: { pending: 0, rewarded: 0, refereeStatus: null },
    });
  });

  it("returns failed, without throwing, and logs the error when the read rejects", async () => {
    const error = new Error("db down");
    const logError = vi.fn();

    await expect(
      runLoadReferralSummary({ read: () => Promise.reject(error), logError }),
    ).resolves.toEqual({ kind: "failed" });
    expect(logError).toHaveBeenCalledTimes(1);
    expect(logError.mock.calls[0]).toContain(error);
  });

  it.each([
    {
      field: "pending",
      payload: { pending: "many", rewarded: 1, referee_status: "settled" },
    },
    {
      field: "rewarded",
      payload: { pending: 1, rewarded: "many", referee_status: "settled" },
    },
    {
      field: "referee_status",
      payload: { pending: 1, rewarded: 1, referee_status: "other" },
    },
  ])(
    "returns failed, without throwing, and logs when only $field is invalid",
    async ({ payload }) => {
      const logError = vi.fn();

      await expect(
        runLoadReferralSummary({ read: async () => payload, logError }),
      ).resolves.toEqual({ kind: "failed" });
      expect(logError).toHaveBeenCalledTimes(1);
    },
  );

  it("returns failed when the read throws before returning a promise", async () => {
    await expect(
      runLoadReferralSummary({
        read: () => {
          throw new Error("boom");
        },
      }),
    ).resolves.toEqual({ kind: "failed" });
  });
});
