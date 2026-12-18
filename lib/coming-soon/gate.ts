import type { TeamRole } from "@/lib/auth/staff-session";
import {
  isLocalePrefixedPath,
  isLocaleSegmentPath,
  resolveAppLocale,
} from "@/lib/i18n/path-locale";

/** The only rôle d’équipe that sees the site while coming-soon mode is on. */
export const COMING_SOON_BYPASS_ROLE: TeamRole = "super_admin";

/**
 * Legal docs and auth callbacks stay reachable from the coming-soon screen, and so does the login:
 * a super administrateur must be able to sign in to see the site.
 */
function isComingSoonExempt(pathname: string): boolean {
  return (
    isLocalePrefixedPath(pathname, "legal") ||
    isLocalePrefixedPath(pathname, "auth") ||
    isLocaleSegmentPath(pathname, "login")
  );
}

/**
 * Path to redirect to while coming-soon mode is on.
 * Null when the request is already coming-soon or an exempt route.
 */
export function comingSoonRedirectPath(
  pathname: string,
  localeCookie: string | undefined,
): string | null {
  if (isLocaleSegmentPath(pathname, "coming-soon")) return null;
  if (isComingSoonExempt(pathname)) return null;
  return `/${resolveAppLocale(pathname, localeCookie)}/coming-soon`;
}

export type ComingSoonGateRequest = {
  /** The path the request is served at, locale segment included when it has one. */
  pathname: string;
  localeCookie: string | undefined;
  /** The signed-in user, null for a visitor. */
  userId: string | null;
};

export type ComingSoonGateDeps = {
  /** Whether coming-soon mode is on. Never throws: the reader falls back on its own. */
  isComingSoon: () => Promise<boolean>;
  /** The user's rôle d’équipe, or null when they have none. Throws when the read fails. */
  readTeamRole: (userId: string) => Promise<TeamRole | null>;
  /** Receives a failed read of the role, which is then taken as no role. */
  logError: (error: unknown) => void;
};

/**
 * Where coming-soon mode sends this request, or null when it goes on: the mode is off, the path is
 * exempt, or the user is a super administrateur. Dependencies are injected so it runs without
 * Next nor Supabase. The mode is read only for a path it would close, the role only for a
 * signed-in user while the mode is on; a role that cannot be read keeps the site closed.
 */
export async function runComingSoonGate(
  { pathname, localeCookie, userId }: ComingSoonGateRequest,
  deps: ComingSoonGateDeps,
): Promise<string | null> {
  const target = comingSoonRedirectPath(pathname, localeCookie);
  if (!target) return null;
  if (!(await deps.isComingSoon())) return null;
  if (userId === null) return target;

  const role = await deps.readTeamRole(userId).catch((error: unknown) => {
    deps.logError(error);
    return null;
  });
  return role === COMING_SOON_BYPASS_ROLE ? null : target;
}
