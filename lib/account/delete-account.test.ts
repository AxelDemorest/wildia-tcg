import { describe, expect, it, vi } from "vitest";
import { runDeleteAccount, type DeleteAccountDeps } from "@/lib/account/delete-account";

const USER_ID = "11111111-1111-4111-8111-111111111111";

function makeDeps(overrides: Partial<DeleteAccountDeps> = {}) {
  const deps = {
    getUser: vi.fn(async () => ({ id: USER_ID }) as { id: string } | null),
    deleteAccount: vi.fn<(userId: string) => Promise<{ error: { message: string } | null }>>(
      async () => ({ error: null }),
    ),
    removeBanners: vi.fn<(userId: string) => Promise<void>>(async () => {}),
    logError: vi.fn<(error: unknown) => void>(),
    ...overrides,
  };
  return deps;
}

const valid = { locale: "fr", confirmation: "SUPPRIMER" };

describe("runDeleteAccount, refusals before any deletion", () => {
  it("answers unauthenticated and deletes nothing when nobody is signed in", async () => {
    const deps = makeDeps({ getUser: vi.fn(async () => null) });

    const result = await runDeleteAccount(valid, deps);

    expect(result).toEqual({ ok: false, error: "unauthenticated" });
    expect(deps.deleteAccount).not.toHaveBeenCalled();
    expect(deps.removeBanners).not.toHaveBeenCalled();
  });

  it("answers confirmation_mismatch and deletes nothing when the typed word is wrong", async () => {
    const deps = makeDeps();

    const result = await runDeleteAccount({ locale: "fr", confirmation: "SUPPRIMEZ" }, deps);

    expect(result).toEqual({ ok: false, error: "confirmation_mismatch" });
    expect(deps.deleteAccount).not.toHaveBeenCalled();
    expect(deps.removeBanners).not.toHaveBeenCalled();
  });
});

describe("runDeleteAccount, success", () => {
  it("deletes the session's account, then its banners, and redirects to the home with the notice", async () => {
    const deps = makeDeps();

    const result = await runDeleteAccount(valid, deps);

    expect(result).toEqual({ ok: true, redirectTo: "/fr?notice=account-deleted" });
    expect(deps.deleteAccount).toHaveBeenCalledExactlyOnceWith(USER_ID);
    expect(deps.removeBanners).toHaveBeenCalledExactlyOnceWith(USER_ID);
    expect(deps.logError).not.toHaveBeenCalled();
  });

  it("redirects to the home of the default locale when the locale is forged", async () => {
    const deps = makeDeps();

    const result = await runDeleteAccount(
      { locale: "//evil.com", confirmation: "SUPPRIMER" },
      deps,
    );

    expect(result).toEqual({ ok: true, redirectTo: "/fr?notice=account-deleted" });
    expect(deps.deleteAccount).toHaveBeenCalledExactlyOnceWith(USER_ID);
  });

  it("still succeeds when the banners cannot be removed, and logs an error naming the player", async () => {
    const deps = makeDeps({
      removeBanners: vi.fn(async () => {
        throw new Error("storage down");
      }),
    });

    const result = await runDeleteAccount(valid, deps);

    expect(result).toEqual({ ok: true, redirectTo: "/fr?notice=account-deleted" });
    expect(deps.logError).toHaveBeenCalledOnce();
    const logged = vi.mocked(deps.logError).mock.calls[0][0];
    expect(logged).toBeInstanceOf(Error);
    expect((logged as Error).message).toContain(USER_ID);
    expect((logged as Error).cause).toEqual(new Error("storage down"));
  });
});

describe("runDeleteAccount, refusals by the database", () => {
  it("answers last_super_admin without removing banners nor logging", async () => {
    const deps = makeDeps({
      deleteAccount: vi.fn(async () => ({ error: { message: "last_super_admin" } })),
    });

    const result = await runDeleteAccount(valid, deps);

    expect(result).toEqual({ ok: false, error: "last_super_admin" });
    expect(deps.removeBanners).not.toHaveBeenCalled();
    expect(deps.logError).not.toHaveBeenCalled();
  });

  const unexpected = { message: "connection reset" };
  const missingKey = new Error("SUPABASE_SERVICE_ROLE_KEY missing");
  it.each([
    ["resolves another error", async () => ({ error: unexpected }), unexpected],
    [
      "rejects (missing service key)",
      async (): Promise<{ error: { message: string } | null }> => {
        throw missingKey;
      },
      missingKey,
    ],
  ])(
    "answers failed, logs it once and removes no banner when deleteAccount %s",
    async (_label, deleteAccount, logged) => {
      const deps = makeDeps({ deleteAccount });

      const result = await runDeleteAccount(valid, deps);

      expect(result).toEqual({ ok: false, error: "failed" });
      expect(deps.logError).toHaveBeenCalledExactlyOnceWith(logged);
      expect(deps.removeBanners).not.toHaveBeenCalled();
    },
  );
});
