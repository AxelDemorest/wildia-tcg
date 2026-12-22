import "server-only";

import { parseSnapshot, type EconomySnapshot } from "@/lib/economy/snapshot";
import { createClient } from "@/lib/supabase/server";

/** Sync lazy farm then return current balance. */
export async function syncUserEconomy(userId: string): Promise<EconomySnapshot> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("sync_user_economy", {
    p_user_id: userId,
  });

  if (error) {
    throw new Error(error.message);
  }

  return parseSnapshot(data);
}
