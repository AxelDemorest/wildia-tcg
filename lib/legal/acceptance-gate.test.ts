import { describe, expect, it, vi } from "vitest";
import { loginHref } from "@/lib/auth/return-to";
import {
  acceptanceScreenState,
  pathAfterSignIn,
  runAcceptanceGate,
} from "@/lib/legal/acceptance-gate";
import { CURRENT_LEGAL_VERSION } from "@/lib/legal/legal-version";

// The contract under test:
//   runAcceptanceGate({ pathname, search, userId }, { readAcceptedVersion, logError })
//     -> string  (the site-relative URL of the écran d'acceptation, with returnTo)
//      | null    (the request goes on)
//     readAcceptedVersion(userId): Promise<string | null>, the `YYYY-MM-DD` version recorded.
//     `pathname` and `search` ("?tab=x" or "") are those of the request, locale segment included.
//     logError(error) receives what must not be shown (a failed read of the version).
//     Fails closed: when readAcceptedVersion throws, it logs the error and answers the screen's
//     URL as if no version were recorded.
//     A path whose first segment is not a known locale is held too (never let through): the
//     screen is that of the default locale.
//   pathAfterSignIn({ locale, returnTo, userId }, { readAcceptedVersion, logError })
//     -> the acceptance screen's URL (returnTo kept) when the player has to accept, else
//        returnTo untouched (query and hash included).
//   acceptanceScreenState({ locale, returnTo, userId }, { readAcceptedVersion, logError })
//     userId: the signed-in player's id, or null for a visitor; returnTo: the raw query value.
//     -> { kind: "redirect", to: string }   (away from the screen)
//      | { kind: "screen", wording: "new_account" | "updated" }   (the screen is shown)
//     A visitor goes to loginHref(locale, safeReturnTo(returnTo)); a player with the current
//     version goes to safeReturnTo(returnTo, locale); a pending player sees the screen, with the
//     "updated" wording when an older version is recorded and "new_account" when none is
//     (also when the read throws, which is logged).

describe("runAcceptanceGate", () => {
  it("sends a player with no current version to the screen, locale and query kept in returnTo", async () => {
    const readAcceptedVersion = vi.fn(async () => null);

    const to = await runAcceptanceGate(
      { pathname: "/en/players/p-1/settings", search: "?tab=x", userId: "p-1" },
      { readAcceptedVersion, logError: vi.fn() },
    );

    expect(to).toBe("/en/acceptance?returnTo=%2Fen%2Fplayers%2Fp-1%2Fsettings%3Ftab%3Dx");
    expect(readAcceptedVersion).toHaveBeenCalledWith("p-1");
  });

  it("lets a pending player through on an auth route", async () => {
    const to = await runAcceptanceGate(
      { pathname: "/fr/auth/callback", search: "?code=x", userId: "p-2" },
      { readAcceptedVersion: async () => null, logError: vi.fn() },
    );

    expect(to).toBeNull();
  });

  it("lets a pending player through on the coming-soon page", async () => {
    const to = await runAcceptanceGate(
      { pathname: "/fr/coming-soon", search: "", userId: "p-1" },
      { readAcceptedVersion: async () => null, logError: vi.fn() },
    );

    expect(to).toBeNull();
  });
});

describe("runAcceptanceGate on a path without a known locale", () => {
  it("holds a pending player on /zz/auth/x, on the screen of the default locale", async () => {
    const to = await runAcceptanceGate(
      { pathname: "/zz/auth/x", search: "", userId: "p-1" },
      { readAcceptedVersion: async () => null, logError: vi.fn() },
    );

    expect(to).toBe("/fr/acceptance?returnTo=%2Fzz%2Fauth%2Fx");
  });
});

describe("pathAfterSignIn", () => {
  const deps = (version: string | null) => ({
    readAcceptedVersion: vi.fn(async () => version),
    logError: vi.fn<(error: unknown) => void>(),
  });

  it("leads a player who has to accept to the screen of the given locale, returnTo kept", async () => {
    const to = await pathAfterSignIn({ locale: "en", returnTo: "/", userId: "p-1" }, deps(null));

    expect(to).toBe("/en/acceptance?returnTo=%2F");
  });

  it("leaves returnTo untouched, hash included, for a player with the current version", async () => {
    const to = await pathAfterSignIn(
      { locale: "fr", returnTo: "/fr/boosters#offer", userId: "p-1" },
      deps(CURRENT_LEGAL_VERSION),
    );

    expect(to).toBe("/fr/boosters#offer");
  });
});

describe("runAcceptanceGate when the version cannot be read", () => {
  it("holds the player on the screen (fail closed) and logs the error", async () => {
    const failure = new Error("connection refused");
    const logError = vi.fn<(error: unknown) => void>();

    const to = await runAcceptanceGate(
      { pathname: "/fr/boosters", search: "", userId: "p-1" },
      {
        readAcceptedVersion: async () => {
          throw failure;
        },
        logError,
      },
    );

    expect(to).toBe("/fr/acceptance?returnTo=%2Ffr%2Fboosters");
    expect(logError).toHaveBeenCalledTimes(1);
    expect(logError).toHaveBeenCalledWith(failure);
  });
});

describe("acceptanceScreenState", () => {
  const deps = (version: string | null) => ({
    readAcceptedVersion: vi.fn(async () => version),
    logError: vi.fn<(error: unknown) => void>(),
  });

  it.each([
    ["/fr/boosters", "/fr/boosters"],
    ["//evil.com", "/fr"],
  ])(
    "sends a player who has the current version away from the screen to returnTo %s",
    async (returnTo, expected) => {
      const state = await acceptanceScreenState(
        { locale: "fr", returnTo, userId: "p-1" },
        deps(CURRENT_LEGAL_VERSION),
      );

      expect(state).toEqual({ kind: "redirect", to: expected });
    },
  );

  it("sends a visitor to the login that comes back to returnTo, without reading any version", async () => {
    const d = deps(null);

    const state = await acceptanceScreenState(
      { locale: "fr", returnTo: "/fr/boosters", userId: null },
      d,
    );

    expect(state).toEqual({ kind: "redirect", to: loginHref("fr", "/fr/boosters") });
    expect(d.readAcceptedVersion).not.toHaveBeenCalled();
  });

  it("shows the screen with the new-account wording when the read throws", async () => {
    const failure = new Error("connection refused");
    const d = deps(null);
    d.readAcceptedVersion.mockRejectedValue(failure);

    const state = await acceptanceScreenState(
      { locale: "fr", returnTo: "/fr/boosters", userId: "p-1" },
      d,
    );

    expect(state).toEqual({ kind: "screen", wording: "new_account" });
  });

  it("shows the screen with the updated wording when an older version is recorded", async () => {
    const state = await acceptanceScreenState(
      { locale: "fr", returnTo: "/fr/boosters", userId: "p-1" },
      deps("2026-01-01"),
    );

    expect(state).toEqual({ kind: "screen", wording: "updated" });
  });
});
