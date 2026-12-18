import { describe, expect, it, vi } from "vitest";
import { runOAuthStart } from "@/lib/auth/oauth-start";

// The contract under test:
//   runOAuthStart({ locale, returnTo, provider }, { checkRateLimit, getOrigin, buildAuthorizeUrl })
//     -> { ok: true, url } | { ok: false, error: "rate_limited" | "failed" }
// checkRateLimit(): true when the visitor's IP may start another auth attempt (as
// `assertAuthRateLimit`); buildAuthorizeUrl(redirectTo, provider) is the provider's authorize URL;
// referralCode (optional) is the Code de parrainage typed on the signup, as typed: the callback URL
// carries it normalized (trimmed, upper case) as the `referralCode` query param, and carries
// nothing for an empty or blank one;
// provider must be one of OAUTH_PROVIDERS (google, discord), anything else is refused.

const ORIGIN = "https://tcg.example";

function deps(overrides: { allowed?: boolean } = {}) {
  return {
    checkRateLimit: vi.fn(async () => overrides.allowed ?? true),
    getOrigin: vi.fn(async () => ORIGIN as string | null),
    buildAuthorizeUrl: vi.fn(
      async (redirectTo: string, provider: string) =>
        `https://auth.test/authorize?provider=${provider}&to=${redirectTo}`,
    ),
  };
}

describe("runOAuthStart", () => {
  it("refuses with rate_limited and never builds the authorize URL when the limiter refuses", async () => {
    const d = deps({ allowed: false });

    const result = await runOAuthStart({ locale: "fr", returnTo: "", provider: "google" }, d);

    expect(result).toEqual({ ok: false, error: "rate_limited" });
    expect(d.buildAuthorizeUrl).not.toHaveBeenCalled();
  });

  it("answers failed and never builds the authorize URL when the request tells no host", async () => {
    const d = deps();
    d.getOrigin.mockResolvedValue(null);

    const result = await runOAuthStart({ locale: "fr", returnTo: "", provider: "google" }, d);

    expect(result).toEqual({ ok: false, error: "failed" });
    expect(d.buildAuthorizeUrl).not.toHaveBeenCalled();
  });

  it("gives the provider a callback URL on our origin for a forged locale", async () => {
    const d = deps();

    await runOAuthStart({ locale: "/evil.com", returnTo: "", provider: "google" }, d);

    expect(d.buildAuthorizeUrl).toHaveBeenCalledTimes(1);
    const url = new URL(d.buildAuthorizeUrl.mock.calls[0][0]);
    expect(url.origin).toBe(ORIGIN);
    expect(url.pathname).toBe("/fr/auth/callback");
  });

  it("gives the provider a callback URL without returnTo for a protocol-relative returnTo", async () => {
    const d = deps();

    await runOAuthStart({ locale: "fr", returnTo: "//evil.com", provider: "google" }, d);

    expect(d.buildAuthorizeUrl).toHaveBeenCalledTimes(1);
    expect(d.buildAuthorizeUrl.mock.calls[0][0]).toBe(`${ORIGIN}/fr/auth/callback`);
  });

  it("builds the authorize URL for the provider the visitor chose", async () => {
    const d = deps();

    await runOAuthStart({ locale: "fr", returnTo: "", provider: "discord" }, d);

    expect(d.buildAuthorizeUrl).toHaveBeenCalledTimes(1);
    expect(d.buildAuthorizeUrl).toHaveBeenCalledWith(`${ORIGIN}/fr/auth/callback`, "discord");
  });

  it("carries the normalized Code de parrainage in the callback URL next to returnTo", async () => {
    const d = deps();

    await runOAuthStart(
      { locale: "fr", returnTo: "/fr/boosters", provider: "discord", referralCode: "  abcd2345 " },
      d,
    );

    expect(d.buildAuthorizeUrl).toHaveBeenCalledTimes(1);
    const url = new URL(d.buildAuthorizeUrl.mock.calls[0][0]);
    expect(url.origin + url.pathname).toBe(`${ORIGIN}/fr/auth/callback`);
    expect(url.searchParams.get("referralCode")).toBe("ABCD2345");
    expect(url.searchParams.get("returnTo")).toBe("/fr/boosters");
  });

  it.each([
    ["an empty code", ""],
    ["a blank code", "   "],
  ])("leaves the callback URL exactly as without a code for %s", async (_label, referralCode) => {
    const d = deps();

    await runOAuthStart({ locale: "fr", returnTo: "", provider: "google", referralCode }, d);

    expect(d.buildAuthorizeUrl).toHaveBeenCalledTimes(1);
    expect(d.buildAuthorizeUrl.mock.calls[0][0]).toBe(`${ORIGIN}/fr/auth/callback`);
  });

  it("carries a normalized Code avantage in the callback URL", async () => {
    const d = deps();

    await runOAuthStart(
      { locale: "fr", returnTo: "", provider: "google", advantageCode: "  lancement " },
      d,
    );

    const url = new URL(d.buildAuthorizeUrl.mock.calls[0][0]);
    expect(url.searchParams.get("advantageCode")).toBe("LANCEMENT");
  });

  it("refuses to leave for the provider when the Code avantage is not a code's shape", async () => {
    const d = deps();

    const result = await runOAuthStart(
      { locale: "fr", returnTo: "", provider: "google", advantageCode: "??" },
      d,
    );

    expect(result).toEqual({ ok: false, error: "advantage_invalid" });
    expect(d.buildAuthorizeUrl).not.toHaveBeenCalled();
  });

  it("answers failed and never builds the authorize URL for a provider outside the closed list", async () => {
    const d = deps();

    const result = await runOAuthStart({ locale: "fr", returnTo: "", provider: "github" }, d);

    expect(result).toEqual({ ok: false, error: "failed" });
    expect(d.buildAuthorizeUrl).not.toHaveBeenCalled();
  });
});
