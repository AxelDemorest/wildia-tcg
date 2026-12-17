import "server-only";

import { createServiceClient } from "@/lib/supabase/admin";

/** Service role: the answer tells which Codes de parrainage exist. */
export async function isReferralCodeKnown(code: string): Promise<boolean> {
  const { data, error } = await createServiceClient().rpc("referral_code_known", { p_code: code });
  if (error) throw new Error(error.message);
  return data === true;
}

/** Service role: nobody else may make a Parrainage. True when it was made. */
export async function attachReferral(userId: string, code: string): Promise<boolean> {
  const { data, error } = await createServiceClient().rpc("attach_referral", {
    p_user_id: userId,
    p_code: code,
  });
  if (error) throw new Error(error.message);
  return data === true;
}
