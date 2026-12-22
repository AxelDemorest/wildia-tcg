import "server-only";

import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

/** Whether the signed-in player asked to keep the ambiance track off. A failed read plays. */
export const getOwnMuteAmbiance = cache(async (userId: string): Promise<boolean> => {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("player_ambiance")
    .select("mute_by_default")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) {
    console.error("Reading the player ambiance preference failed.", error);
    return false;
  }
  return data?.mute_by_default === true;
});

export async function setOwnMuteAmbiance(userId: string, muteByDefault: boolean): Promise<void> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("player_ambiance")
    .update({ mute_by_default: muteByDefault })
    .eq("user_id", userId)
    .select("user_id")
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("failed");
}
