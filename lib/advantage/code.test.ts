import { describe, expect, it } from "vitest";
import { normalizeAdvantageCode, parseAdvantageCodeDraft } from "@/lib/advantage/code";

const CARD = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";

describe("normalizeAdvantageCode", () => {
  it("trims and upper-cases a code of the right shape", () => {
    expect(normalizeAdvantageCode("  lancement-2026 ")).toBe("LANCEMENT-2026");
  });

  it.each([
    ["empty", ""],
    ["blank", "   "],
    ["too short", "AB"],
    ["a space", "LANCE MENT"],
    ["a leading hyphen", "-LANCE"],
    ["a trailing hyphen", "LANCE-"],
    ["not a string", 12],
  ])("returns null for %s", (_label, value) => {
    expect(normalizeAdvantageCode(value)).toBeNull();
  });
});

describe("parseAdvantageCodeDraft", () => {
  const base = {
    code: "lancement",
    usage: "single",
    rewardKind: "coins",
    coinAmount: "500",
    cardIds: [],
    quantities: [],
  };

  it("reads a coin code", () => {
    expect(parseAdvantageCodeDraft(base)).toEqual({
      ok: true,
      draft: {
        code: "LANCEMENT",
        usage: "single",
        rewardKind: "coins",
        coinAmount: 500,
        cards: [],
      },
    });
  });

  it("reads several cards and ignores the coin amount", () => {
    const parsed = parseAdvantageCodeDraft({
      ...base,
      usage: "per_player",
      rewardKind: "cards",
      coinAmount: "nope",
      cardIds: [CARD, OTHER],
      quantities: ["1", "3"],
    });

    expect(parsed).toEqual({
      ok: true,
      draft: {
        code: "LANCEMENT",
        usage: "per_player",
        rewardKind: "cards",
        coinAmount: null,
        cards: [
          { cardId: CARD, quantity: 1 },
          { cardId: OTHER, quantity: 3 },
        ],
      },
    });
  });

  it("reports every refused field at once", () => {
    expect(
      parseAdvantageCodeDraft({
        code: "??",
        usage: "forever",
        rewardKind: "gems",
        coinAmount: "0",
        cardIds: [],
        quantities: [],
      }),
    ).toEqual({
      ok: false,
      fields: { code: "invalid", usage: "invalid", reward: "invalid" },
    });
  });

  it("refuses a coin amount that is not a whole number in range", () => {
    expect(parseAdvantageCodeDraft({ ...base, coinAmount: "1.5" })).toEqual({
      ok: false,
      fields: { coinAmount: "out_of_range" },
    });
  });

  it("refuses a card line twice, an empty list, and a quantity of 0", () => {
    expect(
      parseAdvantageCodeDraft({
        ...base,
        rewardKind: "cards",
        cardIds: [CARD, CARD],
        quantities: ["1", "1"],
      }),
    ).toEqual({ ok: false, fields: { cards: "invalid" } });

    expect(
      parseAdvantageCodeDraft({ ...base, rewardKind: "cards", cardIds: [], quantities: [] }),
    ).toEqual({ ok: false, fields: { cards: "invalid" } });

    expect(
      parseAdvantageCodeDraft({
        ...base,
        rewardKind: "cards",
        cardIds: [CARD],
        quantities: ["0"],
      }),
    ).toEqual({ ok: false, fields: { cards: "invalid" } });
  });
});
