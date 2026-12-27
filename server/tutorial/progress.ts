import "server-only";

import { createServiceClient } from "@/lib/supabase/admin";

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
