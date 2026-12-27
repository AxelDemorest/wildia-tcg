import "server-only";

import { cache } from "react";
import { readMuteAmbiance } from "@/lib/profiles/ambiance";
import { createClient } from "@/lib/supabase/server";

/** Whether the signed-in player asked to keep the ambiance track off. A failed read plays. */
export const getOwnMuteAmbiance = cache(async (userId: string): Promise<boolean> => {
  try {
    return await readMuteAmbiance(await createClient(), userId);
  } catch (error) {
    console.error("Reading the player ambiance preference failed.", error);
    return false;
  }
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
