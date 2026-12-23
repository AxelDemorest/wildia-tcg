import { describe, expect, it } from "vitest";
import {
  aggregateFarmRate,
  computeFarmAccrual,
  FARM_OFFLINE_CAP_SECONDS,
} from "@/lib/economy/compute-farm-accrual";

describe("computeFarmAccrual", () => {
  it("floors rate × time × multiplier", () => {
    expect(computeFarmAccrual(1.5, 60, 1)).toBe(90);
    expect(computeFarmAccrual(0.55, 100, 1)).toBe(55);
  });

  it("returns 0 when no time or no rate", () => {
    expect(computeFarmAccrual(5, 0)).toBe(0);
    expect(computeFarmAccrual(0, 60)).toBe(0);
  });

  it("credits at most 3 hours of farm, however long the player was away", () => {
    expect(FARM_OFFLINE_CAP_SECONDS).toBe(3 * 3600);
    expect(computeFarmAccrual(1, FARM_OFFLINE_CAP_SECONDS)).toBe(FARM_OFFLINE_CAP_SECONDS);
    expect(computeFarmAccrual(1, FARM_OFFLINE_CAP_SECONDS + 3600)).toBe(FARM_OFFLINE_CAP_SECONDS);
    expect(computeFarmAccrual(1, 30 * 24 * 3600)).toBe(FARM_OFFLINE_CAP_SECONDS);
  });

  it("applies the palier factor to the whole farmed interval", () => {
    expect(computeFarmAccrual(1, 100, 1, 0.95)).toBe(95);
    expect(computeFarmAccrual(1, 100, 2, 0.5)).toBe(100);
  });
});

describe("aggregateFarmRate", () => {
  it("counts each owned species once: extra copies do not farm", () => {
    const rate = aggregateFarmRate([
      { farmRateBase: 0.5, quantity: 2 },
      { farmRateBase: 1.2, quantity: 1 },
    ]);
    expect(rate).toBe(1.7);
    expect(computeFarmAccrual(rate, 60)).toBe(102);
  });

  it("ignores a species whose quantity is 0", () => {
    expect(aggregateFarmRate([{ farmRateBase: 0.5, quantity: 0 }])).toBe(0);
  });
});
