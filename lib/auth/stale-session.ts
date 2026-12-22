import { orWhenUnreadable } from "@/lib/async/or-when-unreadable";

/**
 * Reads the result of `getUser()`: only Supabase's own « no such user / session » answers (and a
 * missing local session, which means the player is signed out) prove the account is gone. Any other error (a proxy or WAF answering 401/403/404, an expired token, a
 * 5xx, the network) proves nothing.
 */
export function classifyAccountCheck(result: {
  user: { id: string } | null;
  error: { name?: string; status?: number; code?: string } | null;
}): "exists" | "gone" | "unverified" {
  if (result.user) return "exists";
  if (!result.error) return "gone";
  if (
    result.error.name === "AuthSessionMissingError" ||
    result.error.code === "user_not_found" ||
    result.error.code === "session_not_found"
  ) {
    return "gone";
  }
  return "unverified";
}

/**
 * Whether Auth still knows the account, from a `getUser()` call; rejects with the error when Auth
 * cannot tell.
 */
export async function accountExists(
  getUser: () => Promise<{
    data: { user: { id: string } | null };
    error: { name?: string; status?: number; code?: string } | null;
  }>,
): Promise<boolean> {
  const { data, error } = await getUser();
  const check = classifyAccountCheck({ user: data.user, error });
  if (check === "unverified") throw error;
  return check === "exists";
}

type MissingProfileDeps = {
  /** Asks Supabase Auth (`getUser`) whether the account still exists; rejects when it cannot tell. */
  verifyAccountExists: () => Promise<boolean>;
  /** `signOut({ scope: "local" })`: ends the browser session without calling the server. */
  signOutLocal: () => Promise<void>;
  logError: (error: unknown) => void;
};

/**
 * What the browser does when the header's profile read found no row. The session comes from a
 * cookie that is not verified, so it may belong to a deleted account: the visitor state, after a
 * local sign-out, when Auth confirms the account is gone; the player state otherwise, also when
 * Auth cannot be reached (nothing proves the account is gone).
 */
export async function resolveMissingProfile({
  verifyAccountExists,
  signOutLocal,
  logError,
}: MissingProfileDeps): Promise<"visitor" | "player"> {
  const exists = await orWhenUnreadable(verifyAccountExists, true, logError);
  if (exists) return "player";
  await orWhenUnreadable(signOutLocal, undefined, logError);
  return "visitor";
}
