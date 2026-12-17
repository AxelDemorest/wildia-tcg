import "server-only";

import { createClient } from "@/lib/supabase/server";

/** The Code de parrainage of the signed-in player: the RLS policy only lets the holder read it. */
export async function getOwnReferralCode(userId: string): Promise<string> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("referral_codes")
    .select("code")
    .eq("user_id", userId)
    .single();

  if (error) throw new Error(error.message);
  return data.code;
}
