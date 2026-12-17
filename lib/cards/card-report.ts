import { z } from "zod";

export const CARD_REPORT_REASONS = [
  "image_framing",
  "wrong_animal",
  "false_description",
  "other",
] as const;

export type CardReportReason = (typeof CARD_REPORT_REASONS)[number];

/** Player comment, counted in Unicode code points, same bound as the SQL check. */
export const CARD_REPORT_COMMENT_MAX = 500;

const reasonSchema = z.enum(CARD_REPORT_REASONS);

export const cardReportLocaleSchema = z.enum(["fr", "en"]);

export type CardReportLocale = z.infer<typeof cardReportLocaleSchema>;

export type CardReportInput = {
  cardId: string;
  locale: CardReportLocale;
  reasons: CardReportReason[];
  comment?: string;
};

function codePoints(value: string): number {
  return Array.from(value).length;
}

/**
 * What a player may submit: at least one known reason, locale `fr` or `en`,
 * comment required only when « other » is chosen, at most 500 code points.
 * Reasons are stored once, in the stable order of `CARD_REPORT_REASONS`.
 */
/** The fields the report form posts. Non-text values are left for the schema to refuse. */
export function cardReportInputFromForm(formData: FormData): {
  cardId: FormDataEntryValue | null;
  locale: FormDataEntryValue | null;
  reasons: FormDataEntryValue[];
  comment: string | undefined;
} {
  const comment = formData.get("comment");
  return {
    cardId: formData.get("cardId"),
    locale: formData.get("locale"),
    reasons: formData.getAll("reasons"),
    comment: typeof comment === "string" ? comment : undefined,
  };
}

export const cardReportInputSchema = z
  .object({
    cardId: z.string().uuid(),
    locale: cardReportLocaleSchema,
    reasons: z.array(reasonSchema).min(1),
    comment: z.string().optional(),
  })
  .superRefine((value, ctx) => {
    const trimmed = value.comment?.trim() ?? "";
    if (trimmed.length > 0 && codePoints(trimmed) > CARD_REPORT_COMMENT_MAX) {
      ctx.addIssue({ code: "custom", path: ["comment"], message: "too_long" });
    }
    if (value.reasons.includes("other") && trimmed.length === 0) {
      ctx.addIssue({ code: "custom", path: ["comment"], message: "other_requires_comment" });
    }
  })
  .transform((value): CardReportInput => {
    const trimmed = value.comment?.trim() ?? "";
    const reasons = CARD_REPORT_REASONS.filter((reason) => value.reasons.includes(reason));
    return {
      cardId: value.cardId,
      locale: value.locale,
      reasons,
      ...(trimmed.length > 0 ? { comment: trimmed } : {}),
    };
  });
