import { cardReportInputSchema, type CardReportInput } from "@/lib/cards/card-report";

export type SubmitCardReportError =
  "unauthorized" | "rate_limited" | "already_open" | "not_found" | "validation_error" | "failed";

export type SubmitCardReportOutcome = { ok: true } | { ok: false; error: SubmitCardReportError };

export type SubmitCardReportDeps = {
  getUserId: () => Promise<string | null>;
  /** True while this player is still under the creation cap. Called only when a row would be written. */
  checkRateLimit: (userId: string) => Promise<boolean>;
  cardExists: (cardId: string) => Promise<boolean>;
  hasOpenReport: (userId: string, cardId: string) => Promise<boolean>;
  /** Throws Error("already_open" | "not_found" | "validation_error") when the database refuses the row. */
  insertReport: (userId: string, input: CardReportInput) => Promise<void>;
};

const INSERT_ERRORS = ["already_open", "not_found", "validation_error"] as const;

function insertError(error: unknown): SubmitCardReportError {
  const message = error instanceof Error ? error.message : "";
  return INSERT_ERRORS.find((code) => code === message) ?? "failed";
}

/**
 * Submits one card report. Dependencies are injected so this runs without Next or Supabase.
 * The creation cap is checked only after the card exists and no open report is already there:
 * a refusal is not a creation.
 */
export async function runSubmitCardReport(
  input: unknown,
  deps: SubmitCardReportDeps,
): Promise<SubmitCardReportOutcome> {
  const parsed = cardReportInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "validation_error" };

  const userId = await deps.getUserId();
  if (!userId) return { ok: false, error: "unauthorized" };

  const report = parsed.data;
  if (!(await deps.cardExists(report.cardId))) return { ok: false, error: "not_found" };
  if (await deps.hasOpenReport(userId, report.cardId)) {
    return { ok: false, error: "already_open" };
  }
  if (!(await deps.checkRateLimit(userId))) return { ok: false, error: "rate_limited" };

  try {
    await deps.insertReport(userId, report);
  } catch (error) {
    return { ok: false, error: insertError(error) };
  }

  return { ok: true };
}
