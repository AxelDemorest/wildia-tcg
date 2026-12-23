import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Whether `userId` asked to keep the ambiance track off, read from their own player_ambiance row
 * (RLS own row): `client` is the player's client, in the browser or on the server. No row means
 * the track plays. A failed read throws.
 */
export async function readMuteAmbiance(client: SupabaseClient, userId: string): Promise<boolean> {
  const { data, error } = await client
    .from("player_ambiance")
    .select("mute_by_default")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data?.mute_by_default === true;
}
