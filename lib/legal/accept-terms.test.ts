import { describe, expect, it, vi } from "vitest";
import { runAcceptTerms } from "@/lib/legal/accept-terms";

// The contract under test:
//   runAcceptTerms({ locale, returnTo, acceptTerms }, { getUser, recordAcceptance, logError })
//     -> { ok: true, redirectTo }
//      | { ok: false, error: "terms_required" | "unauthenticated" | "failed" }
// acceptTerms is the box's value: "on" when ticked, null otherwise. getUser() is the signed-in
// player ({ id }) or null; recordAcceptance(userId, version) writes the version; logError(error)
// receives what must not be shown.

const input = { locale: "fr", returnTo: "/fr/boosters", acceptTerms: "on" as string | null };

function deps() {
  return {
    getUser: vi.fn<() => Promise<{ id: string } | null>>(async () => ({ id: "p-1" })),
    recordAcceptance: vi.fn<(userId: string, version: string) => Promise<void>>(async () => {}),
    logError: vi.fn<(error: unknown) => void>(),
  };
}

describe("runAcceptTerms", () => {
  it("answers terms_required and records nothing when the box is not ticked", async () => {
    const d = deps();

    const result = await runAcceptTerms({ ...input, acceptTerms: null }, d);

    expect(result).toEqual({ ok: false, error: "terms_required" });
    expect(d.recordAcceptance).not.toHaveBeenCalled();
  });

  it("answers unauthenticated and records nothing when nobody is signed in", async () => {
    const d = deps();
    d.getUser.mockResolvedValue(null);

    const result = await runAcceptTerms(input, d);

    expect(result).toEqual({ ok: false, error: "unauthenticated" });
    expect(d.recordAcceptance).not.toHaveBeenCalled();
  });

  it("answers failed and logs the error once when the recording throws", async () => {
    const d = deps();
    const failure = new Error("permission denied for table legal_acceptances");
    d.recordAcceptance.mockRejectedValue(failure);

    const result = await runAcceptTerms(input, d);

    expect(result).toEqual({ ok: false, error: "failed" });
    expect(d.logError).toHaveBeenCalledTimes(1);
    expect(d.logError).toHaveBeenCalledWith(failure);
  });

  it.each([
    ["/fr?utm_source=x", "/fr?utm_source=x"],
    ["/?x=1", "/fr?x=1"],
  ])("redirects to %s as %s once accepted", async (returnTo, expected) => {
    const d = deps();

    const result = await runAcceptTerms({ ...input, returnTo }, d);

    expect(result).toEqual({ ok: true, redirectTo: expected });
  });

  it("sends a forged returnTo to the locale's home", async () => {
    const d = deps();

    const result = await runAcceptTerms({ ...input, returnTo: "//evil.com" }, d);

    expect(result).toEqual({ ok: true, redirectTo: "/fr" });
  });
});
