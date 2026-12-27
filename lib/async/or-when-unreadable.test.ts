import { describe, expect, it, vi } from "vitest";
import { orWhenUnreadable } from "@/lib/async/or-when-unreadable";

// A browser read that falls back on a value when it fails (profile, balance, tutorial, staff
// banner): the value when it resolves, the fallback and one logged error when it rejects.
describe("orWhenUnreadable", () => {
  it("gives the value the read resolves to, without logging", async () => {
    const read = vi.fn(async () => 42);
    const logError = vi.fn();

    expect(await orWhenUnreadable(read, 0, logError)).toBe(42);
    expect(read).toHaveBeenCalledTimes(1);
    expect(logError).not.toHaveBeenCalled();
  });

  it("gives a resolved falsy value as it is, not the fallback", async () => {
    const logError = vi.fn();

    expect(await orWhenUnreadable(async () => false, true, logError)).toBe(false);
    expect(logError).not.toHaveBeenCalled();
  });

  it("gives the fallback and logs the error once when the read rejects", async () => {
    const failure = new Error("rpc down");
    const logError = vi.fn();

    const value = await orWhenUnreadable(
      async (): Promise<boolean> => {
        throw failure;
      },
      false,
      logError,
    );

    expect(value).toBe(false);
    expect(logError).toHaveBeenCalledTimes(1);
    expect(logError).toHaveBeenCalledWith(failure);
  });

  it("gives the fallback when the read throws synchronously", async () => {
    const logError = vi.fn();
    const read = (): Promise<number> => {
      throw new Error("sync");
    };

    expect(await orWhenUnreadable(read, -1, logError)).toBe(-1);
    expect(logError).toHaveBeenCalledTimes(1);
  });
});
