import { normalizeAdvantageCode } from "@/lib/advantage/code";
import { oauthCallbackUrl } from "@/lib/auth/callback-url";
import { knownLocaleOrDefault } from "@/lib/auth/return-to";
import { normalizeReferralCode } from "@/lib/referrals/referral-code";

/** The providers the site offers: the only ones a start may name. */
export const OAUTH_PROVIDERS = ["google", "discord"] as const;

export type OAuthProvider = (typeof OAUTH_PROVIDERS)[number];

function isOAuthProvider(value: string): value is OAuthProvider {
  return OAUTH_PROVIDERS.some((provider) => provider === value);
}

export type OAuthStartDeps = {
  /** True when the visitor's IP may start another auth attempt. */
  checkRateLimit: () => Promise<boolean>;
  /** The public origin of the site, or null when the request does not tell it. */
  getOrigin: () => Promise<string | null>;
  /** The provider's authorize URL for this callback URL. Throws when it cannot be built. */
  buildAuthorizeUrl: (redirectTo: string, provider: OAuthProvider) => Promise<string>;
};

export type OAuthStartResult =
  | { ok: true; url: string }
  | { ok: false; error: "rate_limited" | "failed" | "advantage_invalid" };

/**
 * Starts a provider sign-in: the callback URL (locale-prefixed, with the page to come back to
 * when `returnTo` is an internal path) and the authorize URL to send the visitor to. The provider
 * comes from the browser: one outside `OAUTH_PROVIDERS` is refused. The Code de parrainage typed at
 * sign-up crosses the provider in the callback URL, normalized: the callback uses it for an account
 * this sign-in creates. Dependencies are injected so it
 * runs without Next nor Supabase.
 */
export async function runOAuthStart(
  {
    locale: sentLocale,
    returnTo,
    provider,
    referralCode,
    advantageCode,
  }: {
    locale: string;
    returnTo: string;
    provider: string;
    referralCode?: string;
    /** The Code avantage as typed on the sign-up. */
    advantageCode?: string;
  },
  deps: OAuthStartDeps,
): Promise<OAuthStartResult> {
  if (!isOAuthProvider(provider)) return { ok: false, error: "failed" };
  if (!(await deps.checkRateLimit())) return { ok: false, error: "rate_limited" };

  const locale = knownLocaleOrDefault(sentLocale);
  const origin = await deps.getOrigin();
  if (!origin) return { ok: false, error: "failed" };

  const typedAdvantage = typeof advantageCode === "string" ? advantageCode.trim() : "";
  const normalizedAdvantage = normalizeAdvantageCode(advantageCode);
  // A blank field is no code. Something typed that is not a code stops the departure, so the
  // visitor can correct it before leaving for the provider.
  if (typedAdvantage !== "" && !normalizedAdvantage) return { ok: false, error: "advantage_invalid" };

  try {
    return {
      ok: true,
      url: await deps.buildAuthorizeUrl(
        oauthCallbackUrl(
          origin,
          locale,
          returnTo,
          normalizeReferralCode(referralCode),
          normalizedAdvantage,
        ),
        provider,
      ),
    };
  } catch {
    return { ok: false, error: "failed" };
  }
}
