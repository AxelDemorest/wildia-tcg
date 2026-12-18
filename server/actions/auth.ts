"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { runEmailSignUp } from "@/lib/auth/email-sign-up";
import { runResendConfirmation } from "@/lib/auth/resend-confirmation";
import { runOAuthStart } from "@/lib/auth/oauth-start";
import { originFromHeaders } from "@/lib/auth/request-origin";
import { knownLocaleOrDefault, safeReturnTo } from "@/lib/auth/return-to";
import { createServiceClient } from "@/lib/supabase/admin";
import { pathAfterSignIn } from "@/lib/legal/acceptance-gate";
import { CURRENT_LEGAL_VERSION } from "@/lib/legal/legal-version";
import { createClient } from "@/lib/supabase/server";
import { readOwnAcceptedVersion, recordAcceptedVersion } from "@/server/legal/acceptances";
import { isAdvantageCodeClaimable } from "@/server/advantage/redeem";
import { isReferralCodeKnown } from "@/server/referral/sign-up";
import { assertAuthRateLimit, assertSignUpAddressRateLimit } from "@/server/rate-limit/enforce";

export type AuthActionState = {
  error?: string;
  /** Set with a sign-up error: what was typed, so the form keeps it (never the password). */
  typed?: { email: string; displayName: string };
  /**
   * Set after an e-mail sign-up: the address typed, the account the sign-up created, and whether
   * the Code de parrainage typed belongs to no account.
   */
  checkEmail?: {
    email: string;
    accountId: string;
    referralNotApplied?: true;
    advantageNotApplied?: true;
  };
  /** Set when a password sign-in failed because the address is not confirmed yet. */
  unconfirmedEmail?: string;
  /** Set after a resend of the confirmation link, whatever became of the address. */
  resent?: true;
};

async function requestOrigin(): Promise<string | null> {
  const h = await headers();
  return originFromHeaders((name) => h.get(name));
}

async function enforceAuthRateLimit(): Promise<AuthActionState | null> {
  if (!(await assertAuthRateLimit())) {
    return { error: "rate_limited" };
  }
  return null;
}

export async function signUp(
  sentLocale: string,
  _prev: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const locale = knownLocaleOrDefault(sentLocale);
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");
  const displayName = String(formData.get("displayName") ?? "");
  const referralCode = String(formData.get("referralCode") ?? "");
  const advantageCode = String(formData.get("advantageCode") ?? "");
  const returnTo = String(formData.get("returnTo") ?? "");
  const acceptTerms = formData.get("acceptTerms");
  const supabase = await createClient();
  const result = await runEmailSignUp(
    {
      locale,
      returnTo,
      email,
      password,
      displayName,
      referralCode,
      advantageCode,
      acceptTerms: typeof acceptTerms === "string" ? acceptTerms : null,
    },
    {
      checkRateLimit: assertAuthRateLimit,
      checkAddressRateLimit: assertSignUpAddressRateLimit,
      getOrigin: requestOrigin,
      // Service role: the answer tells which display names exist.
      isDisplayNameTaken: async (name, address) => {
        const { data, error } = await createServiceClient().rpc("display_name_taken", {
          p_name: name,
          p_email: address,
        });
        if (error) throw new Error(error.message);
        return data === true;
      },
      // Service role: nobody else may delete an account.
      deleteUnconfirmedAccount: async (address) => {
        const { error } = await createServiceClient().rpc("delete_unconfirmed_account", {
          p_email: address,
        });
        if (error) throw new Error(error.message);
      },
      isReferralCodeKnown,
      isAdvantageCodeClaimable,
      logError: (error) => console.error("E-mail sign-up failed.", error),
      recordAcceptance: (userId) => recordAcceptedVersion(userId, CURRENT_LEGAL_VERSION),
      // handle_new_user stores the locale and the display name in the profile, and the new-user
      // trigger makes the Parrainage of the code.
      signUp: ({
        emailRedirectTo,
        locale: signUpLocale,
        displayName: name,
        referralCode: code,
        advantageCode,
        ...credentials
      }) =>
        supabase.auth.signUp({
          ...credentials,
          options: {
            emailRedirectTo,
            data: {
              locale: signUpLocale,
              display_name: name,
              referral_code: code,
              ...(advantageCode ? { advantage_code: advantageCode } : {}),
            },
          },
        }),
    },
  );
  if (!result.ok) return { error: result.error, typed: { email, displayName } };
  if (result.state === "signed_in") {
    revalidatePath(`/${locale}`, "layout");
    redirect(result.returnTo);
  }
  return {
    checkEmail: {
      email,
      accountId: result.accountId,
      referralNotApplied: result.referralNotApplied,
      advantageNotApplied: result.advantageNotApplied,
    },
  };
}

export async function signIn(
  sentLocale: string,
  _prev: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const locale = knownLocaleOrDefault(sentLocale);
  const limited = await enforceAuthRateLimit();
  if (limited) return limited;

  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");
  // Sanitized again here: the form's hidden field can be forged.
  const returnTo = safeReturnTo(String(formData.get("returnTo") ?? ""), locale);
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    // The password was right: the address only lacks its confirmation, and the form offers a new link.
    if (error.code === "email_not_confirmed") {
      return { error: "email_not_confirmed", unconfirmedEmail: email };
    }
    return { error: error.message };
  }
  revalidatePath(`/${locale}`, "layout");
  // Next fetches the redirect's target through the proxy, which would hold the player on the screen,
  // but the address bar would keep the URL of the requested page (and `returnTo` may have no locale).
  redirect(
    await pathAfterSignIn(
      { locale, returnTo, userId: data.user.id },
      {
        readAcceptedVersion: readOwnAcceptedVersion,
        logError: (error) => console.error("Reading the accepted version failed.", error),
      },
    ),
  );
}

export async function signInWithProvider(
  sentLocale: string,
  _prev: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const locale = knownLocaleOrDefault(sentLocale);
  const returnTo = String(formData.get("returnTo") ?? "");
  // The clicked button's value; runOAuthStart refuses anything the site does not offer.
  const provider = String(formData.get("provider") ?? "");
  const referralCode = String(formData.get("referralCode") ?? "");
  const advantageCode = String(formData.get("advantageCode") ?? "");
  const supabase = await createClient();
  const result = await runOAuthStart(
    { locale, returnTo, provider, referralCode, advantageCode },
    {
      checkRateLimit: assertAuthRateLimit,
      getOrigin: requestOrigin,
      buildAuthorizeUrl: async (redirectTo, oauthProvider) => {
        // skipBrowserRedirect: the URL comes back here, the redirect is the action's.
        const { data, error } = await supabase.auth.signInWithOAuth({
          provider: oauthProvider,
          options: { redirectTo, skipBrowserRedirect: true },
        });
        if (error) throw error;
        return data.url;
      },
    },
  );
  if (!result.ok) return { error: result.error };
  redirect(result.url);
}

export async function resendConfirmation(
  sentLocale: string,
  _prev: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const locale = knownLocaleOrDefault(sentLocale);
  const email = String(formData.get("email") ?? "");
  const returnTo = String(formData.get("returnTo") ?? "");
  // Only the "check your inbox" screen has an account to bind the resend to.
  const accountId = String(formData.get("accountId") ?? "") || null;
  const supabase = await createClient();
  const result = await runResendConfirmation(
    { locale, returnTo, email, accountId },
    {
      checkRateLimit: assertAuthRateLimit,
      getOrigin: requestOrigin,
      getAccountEmail: async (id) => {
        const { data, error } = await createServiceClient().auth.admin.getUserById(id);
        if (error) {
          // An id that is no account is an outdated one.
          if (error.code === "user_not_found") return null;
          throw error;
        }
        return data.user.email ?? null;
      },
      resend: ({ email: address, emailRedirectTo }) =>
        supabase.auth.resend({ type: "signup", email: address, options: { emailRedirectTo } }),
      logError: (error) => console.error("Confirmation resend failed.", error),
    },
  );
  if (!result.ok) return { error: result.error };
  return { resent: true };
}

export async function signOut(sentLocale: string) {
  const locale = knownLocaleOrDefault(sentLocale);
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath(`/${locale}`, "layout");
  redirect(`/${locale}/login`);
}
