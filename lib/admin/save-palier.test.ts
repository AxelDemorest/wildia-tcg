import { describe, expect, it, vi } from "vitest";
import { DEFAULT_FARM_PALIERS } from "@/lib/economy/farm-paliers";
import { runSavePalier } from "@/lib/admin/save-palier";
import type { StaffSession } from "@/lib/auth/staff-session";

const superAdmin: StaffSession = { id: "user-1", email: "boss@example.test", role: "super_admin" };

function deps(session: StaffSession | null = superAdmin) {
  return {
    getSession: vi.fn(async () => session),
    readPaliers: vi.fn(async () => [...DEFAULT_FARM_PALIERS]),
    writePalier: vi.fn(async () => undefined),
    refresh: vi.fn(),
  };
}

const form = {
  id: "1",
  threshold: "260",
  factor: "0.94",
  nameFr: "Naturaliste",
  nameEn: "Naturalist",
};

describe("runSavePalier", () => {
  it("writes a valid palier for a super administrator, then refreshes", async () => {
    const d = deps();
    expect(await runSavePalier(form, d)).toEqual({ ok: true });
    expect(d.writePalier).toHaveBeenCalledWith({
      id: 1,
      thresholdCoinsPerHour: 260,
      factor: 0.94,
      nameFr: "Naturaliste",
      nameEn: "Naturalist",
      authorId: "user-1",
      restoredFrom: null,
    });
    expect(d.refresh).toHaveBeenCalledTimes(1);
  });

  it("refuses a moderator without writing", async () => {
    const d = deps({ id: "user-2", email: "modo@example.test", role: "moderator" });
    expect(await runSavePalier(form, d)).toEqual({ ok: false, error: "forbidden" });
    expect(d.writePalier).not.toHaveBeenCalled();
  });

  it("refuses a threshold that is not strictly increasing, without writing", async () => {
    const d = deps();
    expect(await runSavePalier({ ...form, id: "2", threshold: "250" }, d)).toEqual({
      ok: false,
      error: "out_of_range",
      field: "threshold_coins_per_hour",
    });
    expect(d.writePalier).not.toHaveBeenCalled();
  });

  it("refuses a factor above the previous palier, without writing", async () => {
    const d = deps();
    expect(
      await runSavePalier(
        {
          ...form,
          id: "2",
          threshold: "550",
          factor: "0.96",
          nameFr: "Zoologiste",
          nameEn: "Zoologist",
        },
        d,
      ),
    ).toEqual({
      ok: false,
      error: "out_of_range",
      field: "factor",
    });
    expect(d.writePalier).not.toHaveBeenCalled();
  });
});
