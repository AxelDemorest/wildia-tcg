import { routing } from "@/i18n/routing";
import { knownLocaleOrDefault, loginHref, safeReturnTo } from "@/lib/auth/return-to";
import { needsAcceptance } from "@/lib/legal/legal-version";

export type AcceptanceGateRequest = {
  /** The path the request is served at, locale segment included. */
  pathname: string;
  /** `?a=b` or an empty string. */
  search: string;
  userId: string;
};

export type AcceptanceGateDeps = {
  /** The version (`YYYY-MM-DD`) the account accepted, `null` when none is recorded. */
  readAcceptedVersion: (userId: string) => Promise<string | null>;
  /** Receives what must not be shown to the player: a failed read of the version. */
  logError: (error: unknown) => void;
};

/** The query value that makes the screen tell a Code de parrainage could not be applied. */
export const REFERRAL_NOT_APPLIED = "not_applied";

/** The query value that makes the screen tell a Code avantage could not be applied. */
export const ADVANTAGE_NOT_APPLIED = "not_applied";

/**
 * The screen of `locale` that sends the player on to `returnTo` (a path of this site) once
 * accepted. A flag adds the message about a code typed at sign-up that was not used.
 */
export function acceptanceHref(
  locale: string,
  returnTo: string,
  {
    referralNotApplied = false,
    advantageNotApplied = false,
  }: { referralNotApplied?: boolean; advantageNotApplied?: boolean } = {},
): string {
  const href = `/${knownLocaleOrDefault(locale)}/acceptance?returnTo=${encodeURIComponent(returnTo)}`;
  const flags = [
    referralNotApplied ? `referral=${REFERRAL_NOT_APPLIED}` : null,
    advantageNotApplied ? `advantage=${ADVANTAGE_NOT_APPLIED}` : null,
  ].filter((flag) => flag !== null);
  return flags.length === 0 ? href : `${href}&${flags.join("&")}`;
}

/**
 * What a player who has not accepted yet can still open: the screen, the texts, the auth routes.
 * `coming-soon` is a public page, not the game; in coming-soon mode it is the only page besides
 * `legal`, `auth` and the login, so holding it would send the player back and forth.
 */
const OPEN_SECTIONS = ["acceptance", "legal", "auth", "coming-soon"];

/**
 * The version `userId` accepted, `null` when none is recorded or when the read fails (logged):
 * a player whose version is unknown is held, never let through.
 */
async function acceptedVersionOrNull(
  userId: string,
  { readAcceptedVersion, logError }: AcceptanceGateDeps,
): Promise<string | null> {
  try {
    return await readAcceptedVersion(userId);
  } catch (error) {
    logError(error);
    return null;
  }
}

/**
 * Where to send a signed-in player held on the acceptance screen: its URL, or `null` when the
 * request goes on. Everything but the open sections of a known locale is held, a path whose first
 * segment is no locale included: Next.js may serve it as a page of a locale, and the screen shown
 * is then the default locale's.
 */
export async function runAcceptanceGate(
  { pathname, search, userId }: AcceptanceGateRequest,
  deps: AcceptanceGateDeps,
): Promise<string | null> {
  const [, first, section] = pathname.split("/");
  const knownLocale = routing.locales.find((known) => known === first);
  if (knownLocale && OPEN_SECTIONS.includes(section)) return null;

  if (!needsAcceptance(await acceptedVersionOrNull(userId, deps))) return null;
  return acceptanceHref(knownLocale ?? routing.defaultLocale, pathname + search);
}

/**
 * Where a player who just signed in goes: the acceptance screen of `locale` (leading on to
 * `returnTo`) when they have to accept, else `returnTo` untouched.
 */
export async function pathAfterSignIn(
  { locale, returnTo, userId }: { locale: string; returnTo: string; userId: string },
  deps: AcceptanceGateDeps,
): Promise<string> {
  if (!needsAcceptance(await acceptedVersionOrNull(userId, deps))) return returnTo;
  return acceptanceHref(locale, returnTo);
}

export type AcceptanceScreenRequest = {
  locale: string;
  /** The raw `returnTo` query value. */
  returnTo: string | string[] | undefined;
  /** The signed-in player, `null` for a visitor. */
  userId: string | null;
};

export type AcceptanceScreenState =
  { kind: "redirect"; to: string } | { kind: "screen"; wording: "new_account" | "updated" };

/**
 * What the acceptance screen does: send a visitor to the login and a player who already accepted
 * on to `returnTo`, or show the screen, worded for a new account or for updated texts.
 */
export async function acceptanceScreenState(
  { locale, returnTo, userId }: AcceptanceScreenRequest,
  deps: AcceptanceGateDeps,
): Promise<AcceptanceScreenState> {
  const target = safeReturnTo(returnTo, locale);
  if (!userId) return { kind: "redirect", to: loginHref(locale, target) };

  const accepted = await acceptedVersionOrNull(userId, deps);
  if (!needsAcceptance(accepted)) return { kind: "redirect", to: target };
  return { kind: "screen", wording: accepted === null ? "new_account" : "updated" };
}
