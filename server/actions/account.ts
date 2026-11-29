"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { DeleteAccountOutcome } from "@/lib/account/delete-account";
import { knownLocaleOrDefault } from "@/lib/auth/return-to";
import { createClient } from "@/lib/supabase/server";
import { deleteSignedInAccount } from "@/server/account/delete-account";

export type DeleteAccountActionState = {
  error?: Extract<DeleteAccountOutcome, { ok: false }>["error"];
};

/** Deletes the signed-in player's account, signs them out, and sends them to the home. */
export async function deleteOwnAccount(
  _prev: DeleteAccountActionState,
  formData: FormData,
): Promise<DeleteAccountActionState> {
  const locale = knownLocaleOrDefault(String(formData.get("locale") ?? ""));
  const confirmation = formData.get("confirmation");
  const outcome = await deleteSignedInAccount({
    locale,
    confirmation: typeof confirmation === "string" ? confirmation : null,
  });
  if (!outcome.ok) return { error: outcome.error };

  // The account is gone: only the session cookies of this browser are left to clear. Other
  // sessions of the player keep tokens that find no user and no data.
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  revalidatePath(`/${locale}`, "layout");
  redirect(outcome.redirectTo);
}
