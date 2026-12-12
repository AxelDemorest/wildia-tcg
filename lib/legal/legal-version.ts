/**
 * The effective dates (`YYYY-MM-DD`) of the two texts a player accepts. Bump the date of a text
 * here, and nowhere else, when it changes: every player is asked to accept again.
 * No markdown import: the proxy and the Playwright harness load this file.
 */
export const TERMS_EFFECTIVE_DATE = "2026-12-01";
export const PRIVACY_EFFECTIVE_DATE = "2026-12-01";

/** The version of the pair: the later of the two effective dates (`YYYY-MM-DD` sorts as text). */
export function legalVersion({ terms, privacy }: { terms: string; privacy: string }): string {
  return terms > privacy ? terms : privacy;
}

export const CURRENT_LEGAL_VERSION = legalVersion({
  terms: TERMS_EFFECTIVE_DATE,
  privacy: PRIVACY_EFFECTIVE_DATE,
});

/** Whether an account whose accepted version is `accepted` (`null` for none) must accept again. */
export function needsAcceptance(accepted: string | null): boolean {
  return accepted === null || accepted < CURRENT_LEGAL_VERSION;
}
