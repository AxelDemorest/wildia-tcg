/** The length of a Code de parrainage (CYR-123): also the longest value the sign-up accepts. */
export const REFERRAL_CODE_MAX_LENGTH = 8;

/**
 * The Code de parrainage a visitor typed, trimmed and upper-cased; `null` when there is no code
 * to use (not a string, blank, or longer than a code can be). Whether the code exists is the
 * database's business.
 */
export function normalizeReferralCode(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const code = value.trim().toUpperCase();
  if (code === "" || code.length > REFERRAL_CODE_MAX_LENGTH) return null;
  return code;
}
