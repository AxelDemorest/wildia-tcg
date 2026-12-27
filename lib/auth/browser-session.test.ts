import { describe, expect, it, vi } from "vitest";
import { readSessionUserId } from "@/lib/auth/browser-session";

// The browser reads the session with supabase.auth.getSession(): `getSession` is that call,
// injected here. A failed read gives the visitor state (null) instead of leaving the header loading.
describe("readSessionUserId", () => {
  it("gives the user id of the session", async () => {
    const getSession = vi.fn(async () => ({
      data: { session: { user: { id: "user-1" } } },
      error: null,
    }));
    const logError = vi.fn();

    expect(await readSessionUserId(getSession, logError)).toBe("user-1");
    expect(logError).not.toHaveBeenCalled();
  });

  it("gives null when there is no session", async () => {
    const getSession = vi.fn(async () => ({ data: { session: null }, error: null }));
    const logError = vi.fn();

    expect(await readSessionUserId(getSession, logError)).toBeNull();
    expect(logError).not.toHaveBeenCalled();
  });

  it("gives null and logs the error once when getSession rejects", async () => {
    const failure = new Error("storage unreadable");
    const getSession = vi.fn(async (): Promise<never> => {
      throw failure;
    });
    const logError = vi.fn();

    expect(await readSessionUserId(getSession, logError)).toBeNull();
    expect(logError).toHaveBeenCalledTimes(1);
    expect(logError).toHaveBeenCalledWith(failure);
  });
});
