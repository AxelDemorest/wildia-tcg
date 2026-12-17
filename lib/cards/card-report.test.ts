import { describe, expect, it } from "vitest";
import { cardReportInputFromForm, cardReportInputSchema } from "@/lib/cards/card-report";

const cardId = "22222222-2222-4222-8222-222222222222";

describe("cardReportInputSchema", () => {
  it("accepts several fixed reasons, an optional comment, and keeps the locale", () => {
    const result = cardReportInputSchema.parse({
      cardId,
      locale: "en",
      reasons: ["false_description", "image_framing"],
      comment: "  The beak is cropped  ",
    });

    expect(result).toEqual({
      cardId,
      locale: "en",
      reasons: ["image_framing", "false_description"],
      comment: "The beak is cropped",
    });
  });

  it("accepts fixed reasons with no comment", () => {
    const result = cardReportInputSchema.parse({
      cardId,
      locale: "fr",
      reasons: ["wrong_animal"],
    });

    expect(result).toEqual({
      cardId,
      locale: "fr",
      reasons: ["wrong_animal"],
    });
  });

  it("treats a blank comment as absent when « other » is not chosen", () => {
    const result = cardReportInputSchema.parse({
      cardId,
      locale: "fr",
      reasons: ["image_framing"],
      comment: "   ",
    });

    expect(result).toEqual({
      cardId,
      locale: "fr",
      reasons: ["image_framing"],
    });
  });

  it("requires a comment when « other » is chosen, and drops duplicate reasons", () => {
    const result = cardReportInputSchema.parse({
      cardId,
      locale: "fr",
      reasons: ["other", "other", "wrong_animal"],
      comment: "Le nom scientifique est inversé",
    });

    expect(result).toEqual({
      cardId,
      locale: "fr",
      reasons: ["wrong_animal", "other"],
      comment: "Le nom scientifique est inversé",
    });
  });

  it("accepts a comment of 500 code points, counting an emoji as one", () => {
    const comment = `${"é".repeat(499)}🦊`;

    const result = cardReportInputSchema.parse({
      cardId,
      locale: "fr",
      reasons: ["other"],
      comment,
    });

    expect(result.comment).toBe(comment);
  });

  it("reads the posted form, including several reasons", () => {
    const form = new FormData();
    form.set("cardId", cardId);
    form.set("locale", "en");
    form.append("reasons", "wrong_animal");
    form.append("reasons", "other");
    form.set("comment", "Wrong species");

    expect(cardReportInputSchema.parse(cardReportInputFromForm(form))).toEqual({
      cardId,
      locale: "en",
      reasons: ["wrong_animal", "other"],
      comment: "Wrong species",
    });
  });
});

describe("cardReportInputSchema rejects", () => {
  it("an empty reason list", () => {
    const parsed = cardReportInputSchema.safeParse({
      cardId,
      locale: "fr",
      reasons: [],
    });

    expect(parsed.success).toBe(false);
  });

  it("an unknown reason", () => {
    const parsed = cardReportInputSchema.safeParse({
      cardId,
      locale: "fr",
      reasons: ["wrong_animal", "blurry"],
    });

    expect(parsed.success).toBe(false);
  });

  it("« other » without a comment, including a blank one", () => {
    for (const comment of [undefined, "", "  \n"]) {
      const parsed = cardReportInputSchema.safeParse({
        cardId,
        locale: "fr",
        reasons: ["other"],
        comment,
      });

      expect(parsed.success).toBe(false);
    }
  });

  it("a comment longer than 500 code points", () => {
    const parsed = cardReportInputSchema.safeParse({
      cardId,
      locale: "en",
      reasons: ["image_framing"],
      comment: "a".repeat(501),
    });

    expect(parsed.success).toBe(false);
  });

  it("a locale other than fr or en, and a card id that is not a uuid", () => {
    expect(
      cardReportInputSchema.safeParse({
        cardId,
        locale: "de",
        reasons: ["image_framing"],
      }).success,
    ).toBe(false);
    expect(
      cardReportInputSchema.safeParse({
        cardId: "not-a-card",
        locale: "fr",
        reasons: ["image_framing"],
      }).success,
    ).toBe(false);
  });
});
