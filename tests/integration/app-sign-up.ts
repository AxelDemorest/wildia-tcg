/**
 * `runEmailSignUp` wired against the local Supabase the way the sign-up action wires it:
 * the pseudo is checked by the service role's `display_name_taken`, the unconfirmed account of
 * the address is deleted by the service role's `delete_unconfirmed_account` function, then the
 * sign-up goes through an anon client that uses PKCE (like the app's server client). Rate limits
 * always allow; the origin is the local site unless `origin` says otherwise. The box is always
 * ticked, and the acceptance is recorded the way the server does (an upsert of the current
 * version). The Code de parrainage is checked by the service role's `referral_code_known`, and
 * travels in the sign-up metadata.
 */
import { createClient } from "@supabase/supabase-js";
import { runEmailSignUp } from "@/lib/auth/email-sign-up";
import { CURRENT_LEGAL_VERSION } from "../../lib/legal/legal-version";
import { admin, setAcceptedVersion, trackUser } from "./supabase";

const SITE_ORIGIN = "http://127.0.0.1:3000";

export async function signUpLikeTheApp(form: {
  locale: string;
  returnTo?: string;
  email: string;
  password: string;
  /** The pseudo the visitor chose; required by the sign-up. */
  displayName: string;
  /** The Code de parrainage typed, as typed; none by default. */
  referralCode?: string;
  /** The Code avantage typed, as typed; none by default. */
  advantageCode?: string;
  /** The origin the request tells; the local site by default. */
  origin?: string;
}) {
  const { origin = SITE_ORIGIN, ...fields } = form;
  const memory = new Map<string, string>();
  const client = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      auth: {
        flowType: "pkce",
        autoRefreshToken: false,
        storage: {
          getItem: (key) => memory.get(key) ?? null,
          setItem: (key, value) => void memory.set(key, value),
          removeItem: (key) => void memory.delete(key),
        },
      },
    },
  );
  const result = await runEmailSignUp(
    { returnTo: "", acceptTerms: "on", ...fields },
    {
      checkRateLimit: async () => true,
      checkAddressRateLimit: async () => true,
      getOrigin: async () => origin,
      // The service role's `display_name_taken`, like the sign-up action.
      isDisplayNameTaken: async (displayName: string, email: string) => {
        const { data, error } = await admin.rpc("display_name_taken", {
          p_name: displayName,
          p_email: email,
        });
        if (error) throw error;
        return data === true;
      },
      isReferralCodeKnown: async (code: string) => {
        const { data, error } = await admin.rpc("referral_code_known", { p_code: code });
        if (error) throw error;
        return data === true;
      },
      isAdvantageCodeClaimable: async (code: string) => {
        const { data, error } = await admin.rpc("advantage_code_claimable", { p_code: code });
        if (error) throw error;
        return data === true;
      },
      logError: () => {},
      recordAcceptance: (userId: string) => setAcceptedVersion(userId, CURRENT_LEGAL_VERSION),
      deleteUnconfirmedAccount: async (email: string) => {
        const { error } = await admin.rpc("delete_unconfirmed_account", { p_email: email });
        if (error) throw error;
      },
      signUp: ({
        emailRedirectTo,
        locale,
        displayName,
        referralCode,
        advantageCode,
        ...credentials
      }) =>
        client.auth.signUp({
          ...credentials,
          options: {
            emailRedirectTo,
            data: {
              locale,
              display_name: displayName,
              referral_code: referralCode,
              ...(advantageCode ? { advantage_code: advantageCode } : {}),
            },
          },
        }),
    },
  );
  if (result.ok && result.state === "check_email") trackUser(result.accountId);
  return result;
}
