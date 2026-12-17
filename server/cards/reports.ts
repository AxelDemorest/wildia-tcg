import "server-only";

import type { CardReportInput } from "@/lib/cards/card-report";
import { createServiceClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/** The catalogue is public: a missing card is a clean refusal, not an orphan row. */
export async function catalogCardExists(cardId: string): Promise<boolean> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("cards").select("id").eq("id", cardId).maybeSingle();
  if (error) throw new Error(error.message);
  return data != null;
}

/**
 * Whether this player already has an open report on the card.
 * Read with the service role and returned as a boolean only: players have no select on the table.
 */
export async function playerHasOpenCardReport(userId: string, cardId: string): Promise<boolean> {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from("card_reports")
    .select("id")
    .eq("user_id", userId)
    .eq("card_id", cardId)
    .eq("status", "open")
    .limit(1);
  if (error) throw new Error(error.message);
  return (data?.length ?? 0) > 0;
}

/** Inserts the row as the signed-in player. RLS allows that insert and nothing else. */
export async function insertOwnCardReport(userId: string, input: CardReportInput): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.from("card_reports").insert({
    user_id: userId,
    card_id: input.cardId,
    reasons: input.reasons,
    comment: input.comment ?? null,
    locale: input.locale,
  });
  if (!error) return;
  if (error.code === "23505") throw new Error("already_open");
  if (error.code === "23503") throw new Error("not_found");
  if (error.code === "23514") throw new Error("validation_error");
  console.error("card report insert failed", error.code);
  throw new Error("failed");
}
