import { describe, expect, it, vi } from "vitest";
import {
  runCreateAdvantageCode,
  runSetAdvantageCodeActive,
} from "@/lib/admin/advantage-codes";
import type { StaffSession } from "@/lib/auth/staff-session";

const session: StaffSession = { id: "author-1", role: "super_admin" };
const CARD = "11111111-1111-4111-8111-111111111111";

function createDeps() {
  return {
    getSession: vi.fn(async () => session as StaffSession | null),
    writeCode: vi.fn(async () => {}),
    refresh: vi.fn(),
  };
}

const coinForm = {
  code: "lancement",
  usage: "per_player",
  rewardKind: "coins",
  coinAmount: "250",
  cardIds: [],
  quantities: [],
};

describe("runCreateAdvantageCode", () => {
  it("refuses a moderator without writing", async () => {
    const deps = createDeps();
    deps.getSession.mockResolvedValue({ id: "m", role: "moderator" });

    expect(await runCreateAdvantageCode(coinForm, deps)).toEqual({ ok: false, error: "forbidden" });
    expect(deps.writeCode).not.toHaveBeenCalled();
  });

  it("refuses a bad amount and writes nothing", async () => {
    const deps = createDeps();

    expect(await runCreateAdvantageCode({ ...coinForm, coinAmount: "0" }, deps)).toEqual({
      ok: false,
      error: "invalid",
      fields: { coinAmount: "out_of_range" },
    });
    expect(deps.writeCode).not.toHaveBeenCalled();
  });

  it("writes the draft for the session's author and refreshes", async () => {
    const deps = createDeps();

    expect(await runCreateAdvantageCode(coinForm, deps)).toEqual({ ok: true });
    expect(deps.writeCode).toHaveBeenCalledWith(
      {
        code: "LANCEMENT",
        usage: "per_player",
        rewardKind: "coins",
        coinAmount: 250,
        cards: [],
      },
      "author-1",
    );
    expect(deps.refresh).toHaveBeenCalledTimes(1);
  });

  it("says duplicate when the code already exists, and does not refresh", async () => {
    const deps = createDeps();
    deps.writeCode.mockRejectedValue(new Error("duplicate_code"));

    expect(await runCreateAdvantageCode(coinForm, deps)).toEqual({ ok: false, error: "duplicate" });
    expect(deps.refresh).not.toHaveBeenCalled();
  });

  it("says unknown_card when a species is gone", async () => {
    const deps = createDeps();
    deps.writeCode.mockRejectedValue(new Error("unknown_card"));

    expect(
      await runCreateAdvantageCode(
        { ...coinForm, rewardKind: "cards", cardIds: [CARD], quantities: ["1"] },
        deps,
      ),
    ).toEqual({ ok: false, error: "unknown_card" });
  });
});

describe("runSetAdvantageCodeActive", () => {
  const id = "33333333-3333-4333-8333-333333333333";

  it("turns the code off and refreshes", async () => {
    const setActive = vi.fn(async () => {});
    const refresh = vi.fn();

    expect(
      await runSetAdvantageCodeActive(
        { id, active: "false" },
        { getSession: async () => session, setActive, refresh },
      ),
    ).toEqual({ ok: true });
    expect(setActive).toHaveBeenCalledWith(id, false);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("refuses a reader", async () => {
    const setActive = vi.fn(async () => {});

    expect(
      await runSetAdvantageCodeActive(
        { id, active: "true" },
        {
          getSession: async () => ({ id: "v", role: "viewer" }),
          setActive,
          refresh: vi.fn(),
        },
      ),
    ).toEqual({ ok: false, error: "forbidden" });
    expect(setActive).not.toHaveBeenCalled();
  });
});
