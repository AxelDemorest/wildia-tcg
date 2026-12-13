"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { knownLocaleOrDefault } from "@/lib/auth/return-to";
import { runAcceptTerms, type AcceptTermsOutcome } from "@/lib/legal/accept-terms";
import { recordAcceptedVersion } from "@/server/legal/acceptances";
import { getUser } from "@/server/auth/require-user";

export type AcceptTermsActionState = {
  error?: Extract<AcceptTermsOutcome, { ok: false }>["error"];
};

/** Records the current CGU and privacy version for the signed-in player, then sends them on. */
export async function acceptTerms(
  _prev: AcceptTermsActionState,
  formData: FormData,
): Promise<AcceptTermsActionState> {
  const locale = knownLocaleOrDefault(String(formData.get("locale") ?? ""));
  const accepted = formData.get("acceptTerms");
  const outcome = await runAcceptTerms(
    {
      locale,
      returnTo: String(formData.get("returnTo") ?? ""),
      acceptTerms: typeof accepted === "string" ? accepted : null,
    },
    {
      getUser,
      recordAcceptance: recordAcceptedVersion,
      logError: (error) => console.error("Recording the accepted version failed.", error),
    },
  );
  if (!outcome.ok) return { error: outcome.error };

  revalidatePath(`/${locale}`, "layout");
  redirect(outcome.redirectTo);
}
