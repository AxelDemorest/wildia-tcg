import { describe, expect, it, vi } from "vitest";
import {
  AUTH_CODE_LIFETIME_MS,
  runOAuthCallback,
  type OAuthCallbackDeps,
} from "@/lib/auth/oauth-callback";

// The contract under test:
//   runOAuthCallback({ locale, code, returnTo, referralCode?, error, errorCode, errorDescription }, { exchangeCode, writeLocale, attachReferral, logError })
//     -> a site-relative URL
// exchangeCode(code) -> { id, createdAt, lastSignInAt } (throws when refused);
// writeLocale(userId, locale); logError(error) receives what must not be shown;
// referralCode is the `referralCode` query param of the callback URL (the Code de parrainage typed
// on the signup, already normalized when it left the site, but forgeable): it is used for an
// account created by this very sign-in only;
// attachReferral(userId, code) -> true when the Parrainage was made (throws when it fails); a
// failure is logged and never fails the sign-in.

const NOW = Date.parse("2026-11-26T12:00:00Z");

function deps(user: { createdAt: string; lastSignInAt: string | null }) {
  return {
    exchangeCode: vi.fn(async () => ({ id: "user-1", ...user })),
    writeLocale: vi.fn<OAuthCallbackDeps["writeLocale"]>(async () => {}),
    attachReferral: vi.fn<(userId: string, code: string) => Promise<boolean>>(async () => true),
    redeemAdvantage: vi.fn<OAuthCallbackDeps["redeemAdvantage"]>(async () => ({
      status: "granted",
      coins: 100,
      cards: null,
    })),
    logError: vi.fn<OAuthCallbackDeps["logError"]>(() => {}),
  };
}

const justCreated = {
  createdAt: new Date(NOW - 2_000).toISOString(),
  lastSignInAt: new Date(NOW).toISOString(),
};
const input = { error: null, errorCode: null, errorDescription: null };

describe("runOAuthCallback", () => {
  it("sends a callback with neither code nor error to the login with the generic error, without exchanging", async () => {
    const d = deps(justCreated);

    const to = await runOAuthCallback({ locale: "fr", code: null, returnTo: null, ...input }, d);

    expect(to).toBe("/fr/login?error=failed");
    expect(d.exchangeCode).not.toHaveBeenCalled();
  });

  it("falls back to the locale home when the returnTo of the URL is forged", async () => {
    const d = deps(justCreated);

    const to = await runOAuthCallback(
      { locale: "en", code: "abc", returnTo: "//evil.com", ...input },
      d,
    );

    expect(to).toBe("/en");
  });

  it("leaves the locale alone for an account created long before this sign-in", async () => {
    const d = deps({
      createdAt: new Date(NOW - AUTH_CODE_LIFETIME_MS - 60_000 - 86_400_000).toISOString(),
      lastSignInAt: new Date(NOW).toISOString(),
    });

    const to = await runOAuthCallback(
      { locale: "en", code: "abc", returnTo: "/en/collection", ...input },
      d,
    );

    expect(to).toBe("/en/collection");
    expect(d.writeLocale).not.toHaveBeenCalled();
  });

  it("still sends the visitor to returnTo and logs the error when the locale write rejects", async () => {
    const d = deps(justCreated);
    const failure = new Error("database down");
    d.writeLocale.mockRejectedValue(failure);

    const to = await runOAuthCallback(
      { locale: "en", code: "abc", returnTo: "/en/collection", ...input },
      d,
    );

    expect(to).toBe("/en/collection");
    expect(d.logError).toHaveBeenCalledWith(failure);
  });

  it("logs the error and sends the visitor to the login with the generic error when the exchange fails", async () => {
    const d = deps(justCreated);
    const failure = new Error("code refused");
    d.exchangeCode.mockRejectedValue(failure);

    const to = await runOAuthCallback({ locale: "fr", code: "abc", returnTo: null, ...input }, d);

    expect(to).toBe("/fr/login?error=failed");
    expect(d.logError).toHaveBeenCalledWith(failure);
  });

  it("keeps a forged locale out of the login URL of a failure", async () => {
    const d = deps(justCreated);

    const to = await runOAuthCallback(
      {
        locale: "/evil.com",
        code: null,
        returnTo: null,
        error: "access_denied",
        errorCode: null,
        errorDescription: null,
      },
      d,
    );

    expect(to.startsWith("/fr/login")).toBe(true);
    expect(to).not.toContain("evil.com");
  });

  it("sends the visitor to the login with account_refused when the identity guard refused the sign-in", async () => {
    const d = deps(justCreated);

    const to = await runOAuthCallback(
      {
        locale: "fr",
        code: null,
        returnTo: null,
        error: "server_error",
        errorCode: "unexpected_failure",
        errorDescription: "Error creating identity",
      },
      d,
    );

    expect(to).toBe("/fr/login?error=account_refused");
  });

  it("attaches the Parrainage of the code to the just-created account, with the account's id", async () => {
    const d = deps(justCreated);

    await runOAuthCallback(
      { locale: "fr", code: "abc", returnTo: null, referralCode: "ABCD2345", ...input },
      d,
    );

    expect(d.attachReferral).toHaveBeenCalledTimes(1);
    expect(d.attachReferral).toHaveBeenCalledWith("user-1", "ABCD2345");
  });

  it.each([
    [
      "an account created long before this sign-in (a log-in with a code)",
      {
        createdAt: new Date(NOW - AUTH_CODE_LIFETIME_MS - 60_000 - 86_400_000).toISOString(),
        lastSignInAt: new Date(NOW).toISOString(),
      },
      "ABCD2345",
    ],
    ["a just-created account with no code", justCreated, null],
    ["a just-created account with a blank code", justCreated, "   "],
  ])("never attaches a Parrainage for %s", async (_label, user, referralCode) => {
    const d = deps(user);

    const to = await runOAuthCallback(
      { locale: "fr", code: "abc", returnTo: "/fr/collection", referralCode, ...input },
      d,
    );

    expect(to).toBe("/fr/collection");
    expect(d.attachReferral).not.toHaveBeenCalled();
  });

  it("still sends the visitor to returnTo and logs the error when the attach rejects", async () => {
    const d = deps(justCreated);
    const failure = new Error("database down");
    d.attachReferral.mockRejectedValue(failure);

    const to = await runOAuthCallback(
      { locale: "en", code: "abc", returnTo: "/en/collection", referralCode: "ABCD2345", ...input },
      d,
    );

    expect(to).toBe("/en/collection");
    expect(d.logError).toHaveBeenCalledWith(failure);
  });

  it("sends the just-created account to returnTo, with no flag, when the code is applied", async () => {
    const d = deps(justCreated);
    d.attachReferral.mockResolvedValue(true);

    const to = await runOAuthCallback(
      { locale: "en", code: "abc", returnTo: "/en/collection", referralCode: "ABCD2345", ...input },
      d,
    );

    expect(to).toBe("/en/collection");
  });

  it("sends the just-created account to the acceptance screen, flagged and keeping returnTo, when the code is not applied", async () => {
    const d = deps(justCreated);
    d.attachReferral.mockResolvedValue(false);

    const to = await runOAuthCallback(
      { locale: "en", code: "abc", returnTo: "/en/collection", referralCode: "ABCD2345", ...input },
      d,
    );

    expect(to).toBe(
      `/en/acceptance?returnTo=${encodeURIComponent("/en/collection")}&referral=not_applied`,
    );
  });

  it("activates the Code avantage of a just-created account", async () => {
    const d = deps(justCreated);

    const to = await runOAuthCallback(
      { locale: "fr", code: "abc", returnTo: "/fr", advantageCode: "lancement", ...input },
      d,
    );

    expect(d.redeemAdvantage).toHaveBeenCalledWith("user-1", "LANCEMENT");
    expect(to).toBe("/fr");
  });

  it("sends a just-created account to the acceptance screen when the Code avantage was not granted", async () => {
    const d = deps(justCreated);
    d.redeemAdvantage.mockResolvedValue({ status: "exhausted" });

    const to = await runOAuthCallback(
      { locale: "en", code: "abc", returnTo: "/en/collection", advantageCode: "LANCEMENT", ...input },
      d,
    );

    expect(to).toBe(
      `/en/acceptance?returnTo=${encodeURIComponent("/en/collection")}&advantage=not_applied`,
    );
  });

  it("does not activate a Code avantage for an account that already existed", async () => {
    const d = deps({
      createdAt: new Date(NOW - AUTH_CODE_LIFETIME_MS - 60_000 - 86_400_000).toISOString(),
      lastSignInAt: new Date(NOW).toISOString(),
    });

    const to = await runOAuthCallback(
      { locale: "fr", code: "abc", returnTo: "/fr/collection", advantageCode: "LANCEMENT", ...input },
      d,
    );

    expect(to).toBe("/fr/collection");
    expect(d.redeemAdvantage).not.toHaveBeenCalled();
  });
});
