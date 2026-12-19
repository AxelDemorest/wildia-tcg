import "server-only";

import { tutorialIsPending } from "@/lib/tutorial/progress";
import { createServiceClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/** Whether the signed-in player's tutorial is still waiting. A failed read is treated as done. */
export async function playerTutorialPending(userId: string): Promise<boolean> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("player_tutorials")
    .select("completed_at")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) {
    console.error("Reading the player tutorial failed.", error);
    return false;
  }
  return tutorialIsPending(data);
}

/** Records the tutorial as done. Service role: nobody else writes the table. */
export async function completePlayerTutorial(userId: string): Promise<void> {
  const { error } = await createServiceClient()
    .from("player_tutorials")
    .upsert(
      { user_id: userId, completed_at: new Date().toISOString() },
      { onConflict: "user_id" },
    );
  if (error) throw new Error(error.message);
}
