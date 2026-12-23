"use server";

import { cardReportInputFromForm } from "@/lib/cards/card-report";
import { runSubmitCardReport, type SubmitCardReportOutcome } from "@/lib/cards/submit-card-report";
import { getUser } from "@/server/auth/require-user";
import {
  catalogCardExists,
  insertOwnCardReport,
  playerHasOpenCardReport,
} from "@/server/cards/reports";
import { assertCardReportRateLimit } from "@/server/rate-limit/enforce";

/** Nothing before the first send, then the result of the last one. */
export type CardReportActionState = SubmitCardReportOutcome | null;

/** Sends a card report for the signed-in player. The player id comes from the session, not the form. */
export async function submitCardReport(
  _previous: CardReportActionState,
  formData: FormData,
): Promise<SubmitCardReportOutcome> {
  try {
    return await runSubmitCardReport(cardReportInputFromForm(formData), {
      getUserId: async () => (await getUser())?.id ?? null,
      checkRateLimit: assertCardReportRateLimit,
      cardExists: catalogCardExists,
      hasOpenReport: playerHasOpenCardReport,
      insertReport: insertOwnCardReport,
    });
  } catch (error) {
    console.error("submit card report failed", error);
    return { ok: false, error: "failed" };
  }
}
