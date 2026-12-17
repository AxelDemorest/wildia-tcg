import "server-only";

import { runLoadReferralSummary, type ReferralSummaryLoad } from "@/lib/referrals/summary";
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

/** The signed-in player's summary: get_referral_summary reads it for auth.uid(), with no argument. */
async function readReferralSummary(): Promise<unknown> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_referral_summary");
  if (error) throw new Error(error.message);
  return data;
}

/** The counters and the Filleul status of the Parrainage tab; a failed read is logged here. */
export function loadReferralSummary(): Promise<ReferralSummaryLoad> {
  return runLoadReferralSummary({ read: readReferralSummary, logError: console.error });
}
