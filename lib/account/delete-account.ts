import { isDeleteConfirmed } from "@/lib/account/delete-confirmation";
import { knownLocaleOrDefault } from "@/lib/auth/return-to";

/** The home's `?notice=` value that confirms a deletion. */
export const ACCOUNT_DELETED_NOTICE = "account-deleted";

export type DeleteAccountInput = { locale: string; confirmation: string | null };

export type DeleteAccountDeps = {
  getUser: () => Promise<{ id: string } | null>;
  /** Deletes the account and every row of it; the error carries the database's message. */
  deleteAccount: (userId: string) => Promise<{ error: { message: string } | null }>;
  /** Removes the player's banner files from Storage. */
  removeBanners: (userId: string) => Promise<void>;
  logError: (error: unknown) => void;
};

export type DeleteAccountOutcome =
  | { ok: true; redirectTo: string }
  | {
      ok: false;
      error: "unauthenticated" | "confirmation_mismatch" | "last_super_admin" | "failed";
    };

/**
 * Deletes the signed-in player's account once they typed the confirmation word. A failure of the
 * deletion deletes nothing. Banners go after the account: their failure is logged, never shown,
 * as the account is already gone.
 */
export async function runDeleteAccount(
  input: DeleteAccountInput,
  deps: DeleteAccountDeps,
): Promise<DeleteAccountOutcome> {
  const locale = knownLocaleOrDefault(input.locale);
  const user = await deps.getUser();
  if (!user) return { ok: false, error: "unauthenticated" };
  if (!isDeleteConfirmed(locale, input.confirmation)) {
    return { ok: false, error: "confirmation_mismatch" };
  }

  try {
    const { error } = await deps.deleteAccount(user.id);
    if (error) {
      if (error.message === "last_super_admin") return { ok: false, error: "last_super_admin" };
      deps.logError(error);
      return { ok: false, error: "failed" };
    }
  } catch (error) {
    deps.logError(error);
    return { ok: false, error: "failed" };
  }

  try {
    await deps.removeBanners(user.id);
  } catch (error) {
    deps.logError(
      new Error(`Banner files of the deleted player ${user.id} were not removed.`, {
        cause: error,
      }),
    );
  }
  return { ok: true, redirectTo: `/${locale}?notice=${ACCOUNT_DELETED_NOTICE}` };
}
