import { describe, expect, it, vi } from "vitest";
import { runLoadDrawTransparency } from "@/lib/legal/draw-transparency";

const boosters = [
  {
    slug: "standard",
    costCoins: 150,
    slots: 5,
    shopWeight: 70,
    isActive: true,
    rarityWeights: { common: 55, uncommon: 28, rare: 12, epic: 4, legendary: 1, mythic: 0 },
    rarityMax: { common: null, uncommon: null, rare: null, epic: null, legendary: null, mythic: null },
  },
];

describe("runLoadDrawTransparency", () => {
  it("returns ready with the définitions and a null slot count when no slot count is read", async () => {
    const result = await runLoadDrawTransparency({ readBoosters: async () => boosters });
    expect(result).toEqual({ kind: "ready", boosters, slotCount: null });
  });

  it("returns ready with the slot count read alongside the définitions", async () => {
    const result = await runLoadDrawTransparency({
      readBoosters: async () => boosters,
      readSlotCount: async () => 6,
    });
    expect(result).toEqual({ kind: "ready", boosters, slotCount: 6 });
  });

  it("returns failed, without throwing, when the slot count read rejects", async () => {
    const logError = vi.fn();

    await expect(
      runLoadDrawTransparency({
        readBoosters: async () => boosters,
        readSlotCount: () => Promise.reject(new Error("db down")),
        logError,
      }),
    ).resolves.toEqual({ kind: "failed" });
    expect(logError).toHaveBeenCalledTimes(1);
  });

  it("returns failed, without throwing, when the read rejects", async () => {
    const readBoosters = vi.fn().mockRejectedValue(new Error("db down"));

    await expect(runLoadDrawTransparency({ readBoosters })).resolves.toEqual({ kind: "failed" });
    expect(readBoosters).toHaveBeenCalledTimes(1);
  });

  it("returns failed when the read throws before returning a promise", async () => {
    await expect(
      runLoadDrawTransparency({
        readBoosters: () => {
          throw new Error("boom");
        },
      }),
    ).resolves.toEqual({ kind: "failed" });
  });

  // `logError` is an optional injected dependency (the server entry passes console.error).
  it("hands the read error to logError", async () => {
    const error = new Error("db down");
    const logError = vi.fn();

    await runLoadDrawTransparency({ readBoosters: () => Promise.reject(error), logError });

    expect(logError).toHaveBeenCalledTimes(1);
    expect(logError.mock.calls[0]).toContain(error);
  });
});
