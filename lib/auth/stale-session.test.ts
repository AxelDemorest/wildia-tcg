import { describe, expect, it, vi } from "vitest";
import {
  accountExists,
  classifyAccountCheck,
  resolveMissingProfile,
} from "@/lib/auth/stale-session";

// The contract under test (lib/auth/stale-session.ts):
//   resolveMissingProfile({ verifyAccountExists, signOutLocal, logError }): Promise<"visitor" | "player">
//     called when the header's profile read found no row (not on a read error).
//     verifyAccountExists: asks Supabase Auth (getUser) whether the account still exists.
//     signOutLocal: signOut({ scope: "local" }). logError: receives any failure.

// classifyAccountCheck({ user, error }): "exists" | "gone" | "unverified"
//   reads the result of supabase.auth.getUser(). Only the Auth codes user_not_found and
//   session_not_found (or no user and no error) mean the account is gone; any other error
//   (a proxy's 401/403, 400, 500, network) means the check failed.

function deps(overrides: Partial<Parameters<typeof resolveMissingProfile>[0]> = {}) {
  return {
    verifyAccountExists: vi.fn(async () => true),
    signOutLocal: vi.fn(async () => {}),
    logError: vi.fn(),
    ...overrides,
  };
}

describe("resolveMissingProfile", () => {
  it("signs out locally once and returns visitor when the account no longer exists", async () => {
    const d = deps({ verifyAccountExists: vi.fn(async () => false) });
    await expect(resolveMissingProfile(d)).resolves.toBe("visitor");
    expect(d.signOutLocal).toHaveBeenCalledTimes(1);
    expect(d.logError).not.toHaveBeenCalled();
  });

  it("stays a player without signing out when the account exists", async () => {
    const d = deps();
    await expect(resolveMissingProfile(d)).resolves.toBe("player");
    expect(d.signOutLocal).not.toHaveBeenCalled();
    expect(d.logError).not.toHaveBeenCalled();
  });

  it("stays a player, logs once and does not sign out when the verification rejects", async () => {
    const failure = new Error("network");
    const d = deps({ verifyAccountExists: vi.fn(async () => Promise.reject(failure)) });
    await expect(resolveMissingProfile(d)).resolves.toBe("player");
    expect(d.signOutLocal).not.toHaveBeenCalled();
    expect(d.logError).toHaveBeenCalledTimes(1);
    expect(d.logError).toHaveBeenCalledWith(failure);
  });

  it("returns visitor and logs once when the local sign-out rejects", async () => {
    const failure = new Error("storage");
    const d = deps({
      verifyAccountExists: vi.fn(async () => false),
      signOutLocal: vi.fn(async () => Promise.reject(failure)),
    });
    await expect(resolveMissingProfile(d)).resolves.toBe("visitor");
    expect(d.logError).toHaveBeenCalledTimes(1);
    expect(d.logError).toHaveBeenCalledWith(failure);
  });
});

describe("classifyAccountCheck", () => {
  it("says the account exists when Auth returns a user", () => {
    expect(classifyAccountCheck({ user: { id: "u1" }, error: null })).toBe("exists");
  });

  it("says the account is gone when there is no user and no error", () => {
    expect(classifyAccountCheck({ user: null, error: null })).toBe("gone");
  });

  it.each([
    ["user_not_found", 403],
    ["session_not_found", 403],
  ])("says the account is gone for the Auth code %s", (code, status) => {
    expect(classifyAccountCheck({ user: null, error: { status, code } })).toBe("gone");
  });

  it("says the account is gone for a missing session (AuthSessionMissingError)", () => {
    const error = {
      name: "AuthSessionMissingError",
      status: 400,
      message: "Auth session missing!",
    };
    expect(classifyAccountCheck({ user: null, error })).toBe("gone");
  });

  it.each([
    ["a 401 without code (expired token or proxy)", { status: 401 }],
    ["a 403 without code (proxy or WAF)", { status: 403 }],
    ["a 404 without code", { status: 404 }],
    ["a 400 refresh_token_not_found", { status: 400, code: "refresh_token_not_found" }],
    ["a 500", { status: 500 }],
    ["an error without status (network)", {}],
  ])("says the check failed for %s", (_label, error) => {
    expect(classifyAccountCheck({ user: null, error })).toBe("unverified");
  });
});

describe("accountExists", () => {
  it("resolves true when getUser returns a user", async () => {
    const getUser = vi.fn(async () => ({ data: { user: { id: "u1" } }, error: null }));
    await expect(accountExists(getUser)).resolves.toBe(true);
  });

  it("resolves false when Auth says the user is not found", async () => {
    const getUser = vi.fn(async () => ({
      data: { user: null },
      error: { status: 403, code: "user_not_found" },
    }));
    await expect(accountExists(getUser)).resolves.toBe(false);
  });

  it("resolves false when there is no user and no error", async () => {
    const getUser = vi.fn(async () => ({ data: { user: null }, error: null }));
    await expect(accountExists(getUser)).resolves.toBe(false);
  });

  it("resolves false when the session is missing (AuthSessionMissingError)", async () => {
    const getUser = vi.fn(async () => ({
      data: { user: null },
      error: { name: "AuthSessionMissingError", status: 400, message: "Auth session missing!" },
    }));
    await expect(accountExists(getUser)).resolves.toBe(false);
  });

  it("rejects with the same error object when the check is unverified", async () => {
    const error = { status: 500 };
    const getUser = vi.fn(async () => ({ data: { user: null }, error }));
    await expect(accountExists(getUser)).rejects.toBe(error);
  });
});
