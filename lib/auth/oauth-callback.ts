import { normalizeAdvantageCode } from "@/lib/advantage/code";
import { oauthErrorCode, type OAuthErrorCode } from "@/lib/auth/oauth-error";
import { knownLocaleOrDefault, safeReturnTo } from "@/lib/auth/return-to";
import { acceptanceHref } from "@/lib/legal/acceptance-gate";
import type { AdvantageRedeemReply } from "@/lib/advantage/redeem";
import { normalizeReferralCode } from "@/lib/referrals/referral-code";

/** How long an auth code lives in Supabase Auth: an account this young at sign-in is a new one. */
export const AUTH_CODE_LIFETIME_MS = 5 * 60 * 1000;

export type ExchangedUser = {
  id: string;
  createdAt: string;
  lastSignInAt: string | null;
};

export type OAuthCallbackDeps = {
  /** Trades the auth code for a session (cookies set). Throws when Supabase Auth refuses it. */
  exchangeCode: (code: string) => Promise<ExchangedUser>;
  writeLocale: (userId: string, locale: string) => Promise<void>;
  /** Makes the Parrainage of the new account to the holder of the code: true when it was made. */
  attachReferral: (userId: string, code: string) => Promise<boolean>;
  /** Activates the Code avantage for the new account. Throws when the call itself fails. */
  redeemAdvantage: (userId: string, code: string) => Promise<AdvantageRedeemReply>;
  /** Receives what must not be shown to the visitor. */
  logError: (error: unknown) => void;
};

/** The login with the error to show, and the page to come back to when there is one. */
export function failureUrl(locale: string, code: OAuthErrorCode, returnTo: string | null): string {
  const knownLocale = knownLocaleOrDefault(locale);
  const params = new URLSearchParams({ error: code });
  const safe = safeReturnTo(returnTo ?? undefined, knownLocale);
  if (safe !== `/${knownLocale}`) params.set("returnTo", safe);
  return `/${knownLocale}/login?${params}`;
}

/**
 * Whether the Parrainage was made. A failure is logged and counts as applied: the player is not told
 * that their code was wrong when the fault is the site's, and the sign-in never fails for it.
 */
/**
 * Whether the advantage was granted. A failure is logged and counts as granted: the player is not
 * told that their code was wrong when the fault is the site's, and the sign-in never fails for it.
 */
async function redeemAdvantageOrLog(
  userId: string,
  code: string,
  { redeemAdvantage, logError }: OAuthCallbackDeps,
): Promise<boolean> {
  try {
    return (await redeemAdvantage(userId, code)).status === "granted";
  } catch (error) {
    logError(error);
    return true;
  }
}

async function attachReferralOrLog(
  userId: string,
  code: string,
  { attachReferral, logError }: OAuthCallbackDeps,
): Promise<boolean> {
  try {
    return await attachReferral(userId, code);
  } catch (error) {
    logError(error);
    return true;
  }
}

function isJustCreated({ createdAt, lastSignInAt }: ExchangedUser): boolean {
  if (!lastSignInAt) return false;
  const elapsed = Date.parse(lastSignInAt) - Date.parse(createdAt);
  return elapsed <= AUTH_CODE_LIFETIME_MS;
}

/**
 * Finishes a provider sign-in and says where to send the visitor (a site-relative URL). The locale
 * of the callback URL becomes the profile's locale for an account created by this very sign-in
 * (Supabase cannot carry it through the provider), and the Code de parrainage of the URL makes its
 * Parrainage; a log-in of an existing account does neither. Dependencies are injected so it runs without
 * Next nor Supabase.
 */
export async function runOAuthCallback(
  {
    locale,
    code,
    returnTo,
    referralCode: typedReferralCode,
    advantageCode: typedAdvantageCode,
    error,
    errorCode,
    errorDescription,
  }: {
    locale: string;
    code: string | null;
    returnTo: string | null;
    /** The `referralCode` of the callback URL: the Code de parrainage typed at sign-up. */
    referralCode?: string | null;
    /** The `advantageCode` of the callback URL: the Code avantage typed at sign-up. */
    advantageCode?: string | null;
    /** `error`, `error_code` and `error_description` of the callback URL, as Supabase Auth sent them. */
    error: string | null;
    errorCode: string | null;
    errorDescription: string | null;
  },
  deps: OAuthCallbackDeps,
): Promise<string> {
  if (error)
    return failureUrl(locale, oauthErrorCode(error, errorCode, errorDescription), returnTo);
  if (!code) return failureUrl(locale, "failed", returnTo);

  let user: ExchangedUser;
  try {
    user = await deps.exchangeCode(code);
  } catch (exchangeError) {
    deps.logError(exchangeError);
    return failureUrl(locale, "failed", returnTo);
  }

  // Sanitized again here: the URL's returnTo can be forged.
  const target = safeReturnTo(returnTo ?? undefined, locale);
  if (!isJustCreated(user)) return target;

  // The sign-in succeeded: a profile that keeps its default locale is not worth failing it.
  await deps.writeLocale(user.id, locale).catch(deps.logError);

  // The code is forgeable too: normalized again. A new account has not accepted anything yet, so
  // the acceptance screen is where it lands, and where it learns the code was not used.
  const referralCode = normalizeReferralCode(typedReferralCode);
  const advantageCode = normalizeAdvantageCode(typedAdvantageCode);
  const referralNotApplied = Boolean(
    referralCode && !(await attachReferralOrLog(user.id, referralCode, deps)),
  );
  const advantageNotApplied = Boolean(
    advantageCode && !(await redeemAdvantageOrLog(user.id, advantageCode, deps)),
  );
  if (referralNotApplied || advantageNotApplied) {
    return acceptanceHref(locale, target, { referralNotApplied, advantageNotApplied });
  }
  return target;
}
