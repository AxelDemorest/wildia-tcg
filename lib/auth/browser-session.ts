import { orWhenUnreadable } from "@/lib/async/or-when-unreadable";

type SessionRead = () => Promise<{ data: { session: { user: { id: string } } | null } }>;

/**
 * The id of the signed-in player, read by the browser: null for a visitor, and also when the
 * session cannot be read, so the header falls back to the visitor state instead of loading forever.
 */
export function readSessionUserId(
  getSession: SessionRead,
  logError: (error: unknown) => void,
): Promise<string | null> {
  return orWhenUnreadable(
    async () => (await getSession()).data.session?.user.id ?? null,
    null,
    logError,
  );
}
