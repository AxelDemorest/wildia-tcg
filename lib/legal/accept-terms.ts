import { routing } from "@/i18n/routing";
import { knownLocaleOrDefault, safeReturnTo } from "@/lib/auth/return-to";
import { CURRENT_LEGAL_VERSION } from "@/lib/legal/legal-version";

export type AcceptTermsInput = {
  locale: string;
  returnTo: string;
  /** The box's value: `"on"` when ticked, `null` otherwise. */
  acceptTerms: string | null;
};

export type AcceptTermsDeps = {
  getUser: () => Promise<{ id: string } | null>;
  recordAcceptance: (userId: string, version: string) => Promise<void>;
  logError: (error: unknown) => void;
};

export type AcceptTermsOutcome =
  | { ok: true; redirectTo: string }
  | { ok: false; error: "terms_required" | "unauthenticated" | "failed" };

/**
 * `path` in `locale` when its pathname names none; its query and hash are kept. A Server Action's
 * redirect is fetched through the proxy without following the locale redirect of next-intl:
 * `/boosters` would stay the address bar's URL.
 */
function inLocale(path: string, locale: string): string {
  const suffixStart = path.search(/[?#]/);
  const pathname = suffixStart === -1 ? path : path.slice(0, suffixStart);
  const suffix = path.slice(pathname.length);
  const [, first] = pathname.split("/");
  if (routing.locales.some((known) => known === first)) return path;
  return `/${locale}${pathname === "/" ? "" : pathname}${suffix}`;
}

/** Records the current CGU and privacy version for the signed-in player who ticked the box. */
export async function runAcceptTerms(
  input: AcceptTermsInput,
  deps: AcceptTermsDeps,
): Promise<AcceptTermsOutcome> {
  if (input.acceptTerms !== "on") return { ok: false, error: "terms_required" };
  const user = await deps.getUser();
  if (!user) return { ok: false, error: "unauthenticated" };

  try {
    await deps.recordAcceptance(user.id, CURRENT_LEGAL_VERSION);
  } catch (error) {
    deps.logError(error);
    return { ok: false, error: "failed" };
  }
  const locale = knownLocaleOrDefault(input.locale);
  return { ok: true, redirectTo: inLocale(safeReturnTo(input.returnTo, locale), locale) };
}
