import { emailConfirmUrl } from "@/lib/auth/callback-url";
import { knownLocaleOrDefault, safeReturnTo } from "@/lib/auth/return-to";
import { displayNameSchema, isReservedDisplayName } from "@/lib/profiles/profile-form";
import { normalizeAdvantageCode } from "@/lib/advantage/code";
import { normalizeReferralCode } from "@/lib/referrals/referral-code";

export type EmailSignUpDeps = {
  /** True when the visitor's IP may try another auth attempt. */
  checkRateLimit: () => Promise<boolean>;
  /** True when this normalized address (trimmed, lower case) may sign up again. */
  checkAddressRateLimit: (address: string) => Promise<boolean>;
  /** The public origin of the site, or null when the request does not tell it. */
  getOrigin: () => Promise<string | null>;
  /**
   * True when another account holds this trimmed display name (whatever the case), the
   * unconfirmed account of the normalized address apart. Throws when the check fails.
   */
  isDisplayNameTaken: (displayName: string, address: string) => Promise<boolean>;
  /** Deletes the unconfirmed account holding the address. Throws when the deletion fails. */
  deleteUnconfirmedAccount: (email: string) => Promise<void>;
  /** Receives what must not be shown to the visitor. */
  logError: (error: unknown) => void;
  /** True when an account holds this normalized Code de parrainage. Throws when the check fails. */
  isReferralCodeKnown: (code: string) => Promise<boolean>;
  /**
   * True when this normalized Code avantage can still be activated. Throws when the check fails.
   */
  isAdvantageCodeClaimable: (code: string) => Promise<boolean>;
  /**
   * Records the current CGU and privacy version for the account Supabase just created. Throws
   * when the write fails.
   */
  recordAcceptance: (userId: string) => Promise<void>;
  /** Supabase's sign-up, as auth-js answers it. */
  signUp: (args: {
    email: string;
    password: string;
    emailRedirectTo: string;
    locale: string;
    displayName: string;
    /** The normalized Code de parrainage, for the new-user trigger; none when nothing was typed. */
    referralCode?: string;
    /** The normalized Code avantage, for the new-user trigger; none when nothing usable was typed. */
    advantageCode?: string;
  }) => Promise<{
    data: { user: { id: string; identities?: unknown[] } | null; session: unknown };
    error: { message: string } | null;
  }>;
};

/** GoTrue hides an already confirmed address behind a user without identities. */
function isMaskedUser(user: { identities?: unknown[] }): boolean {
  return user.identities?.length === 0;
}

/** A failed recording is logged and never fails the sign-up: the acceptance screen catches the player. */
async function recordAcceptanceOrLog(userId: string, deps: EmailSignUpDeps): Promise<void> {
  try {
    await deps.recordAcceptance(userId);
  } catch (error) {
    deps.logError(error);
  }
}

/**
 * Whether a normalized Code avantage can be activated. A failed check is logged and answers
 * null: the sign-up still carries the code, and does not tell the visitor it was refused.
 */
async function advantageClaimableOrNull(
  code: string,
  deps: EmailSignUpDeps,
): Promise<boolean | null> {
  try {
    return await deps.isAdvantageCodeClaimable(code);
  } catch (error) {
    deps.logError(error);
    return null;
  }
}

/** True when a code is typed that no account holds. A failed check is logged and says nothing. */
async function isReferralCodeUnknown(code: string, deps: EmailSignUpDeps): Promise<boolean> {
  try {
    return !(await deps.isReferralCodeKnown(code));
  } catch (error) {
    deps.logError(error);
    return false;
  }
}

export type EmailSignUpResult =
  | {
      ok: true;
      state: "check_email";
      accountId: string;
      referralNotApplied?: true;
      advantageNotApplied?: true;
    }
  | { ok: true; state: "signed_in"; returnTo: string }
  | { ok: false; error: string };

/**
 * Signs a visitor up by e-mail. The session starts at the click on the mail's link, which goes
 * to the locale's confirmation route (and then to `returnTo`). An address that already has a
 * confirmed account gets the very same answer as a new one: Supabase hides it with a masked user.
 * An account of the address that never confirmed it is deleted first: Supabase Auth would keep
 * its owner's password for the new sign-up. The display name is chosen at sign-up and unique: a
 * taken one is refused before the address limit. While "Confirm email" is off Supabase answers
 * with a session: the visitor is signed in and goes to `returnTo`. A Code de parrainage travels to
 * the new-user trigger in the sign-up metadata. `referralNotApplied` comes from a check of the code
 * alone, never from whether a Parrainage was made: the masked answer to a confirmed address must
 * stay the same as a new account's.
 * Dependencies are injected so it runs without Next nor Supabase.
 */
export async function runEmailSignUp(
  {
    locale: sentLocale,
    returnTo,
    email,
    password,
    displayName: sentDisplayName,
    acceptTerms,
    referralCode: typedReferralCode,
    advantageCode: typedAdvantageCode,
  }: {
    locale: string;
    returnTo: string;
    email: string;
    password: string;
    displayName: string;
    /** The box's value: `"on"` when ticked, `null` otherwise. */
    acceptTerms: string | null;
    /** The Code de parrainage as typed, when the form has one. */
    referralCode?: string;
    /** The Code avantage as typed, when the form has one. */
    advantageCode?: string;
  },
  deps: EmailSignUpDeps,
): Promise<EmailSignUpResult> {
  if (acceptTerms !== "on") return { ok: false, error: "terms_required" };
  if (!(await deps.checkRateLimit())) return { ok: false, error: "rate_limited" };

  const locale = knownLocaleOrDefault(sentLocale);
  const origin = await deps.getOrigin();
  if (!origin) return { ok: false, error: "failed" };

  const displayName = displayNameSchema.safeParse(sentDisplayName);
  if (!displayName.success) {
    return {
      ok: false,
      error: isReservedDisplayName(sentDisplayName)
        ? "display_name_reserved"
        : "display_name_invalid",
    };
  }

  const address = email.trim().toLowerCase();
  try {
    if (await deps.isDisplayNameTaken(displayName.data, address)) {
      return { ok: false, error: "display_name_taken" };
    }
  } catch (checkError) {
    deps.logError(checkError);
    return { ok: false, error: "failed" };
  }

  if (!(await deps.checkAddressRateLimit(address))) return { ok: false, error: "rate_limited" };

  try {
    await deps.deleteUnconfirmedAccount(address);
  } catch (deletionError) {
    deps.logError(deletionError);
    return { ok: false, error: "failed" };
  }

  const referralCode = normalizeReferralCode(typedReferralCode) ?? undefined;
  const referralNotApplied = referralCode ? await isReferralCodeUnknown(referralCode, deps) : false;

  const typedAdvantage = typeof typedAdvantageCode === "string" ? typedAdvantageCode.trim() : "";
  let advantageCode: string | undefined;
  let advantageNotApplied = false;
  if (typedAdvantage !== "") {
    const normalized = normalizeAdvantageCode(typedAdvantage);
    if (!normalized) {
      advantageNotApplied = true;
    } else {
      const claimable = await advantageClaimableOrNull(normalized, deps);
      if (claimable === false) advantageNotApplied = true;
      else advantageCode = normalized;
    }
  }

  const { data, error } = await deps.signUp({
    email: address,
    password,
    emailRedirectTo: emailConfirmUrl(origin, locale, returnTo),
    locale,
    displayName: displayName.data,
    referralCode,
    advantageCode,
  });
  if (error) return { ok: false, error: error.message };
  if (data.user && !isMaskedUser(data.user)) await recordAcceptanceOrLog(data.user.id, deps);
  if (data.session)
    return { ok: true, state: "signed_in", returnTo: safeReturnTo(returnTo, locale) };
  if (!data.user) return { ok: false, error: "failed" };
  return {
    ok: true,
    state: "check_email",
    accountId: data.user.id,
    ...(referralNotApplied && { referralNotApplied }),
    ...(advantageNotApplied && { advantageNotApplied }),
  };
}
