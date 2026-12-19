import { describe, expect, it, vi } from "vitest";
import { runCompleteTutorial } from "./complete-tutorial";

function deps() {
  return {
    getUser: vi.fn<() => Promise<{ id: string } | null>>(async () => ({ id: "p-1" })),
    complete: vi.fn<(userId: string) => Promise<void>>(async () => {}),
    logError: vi.fn<(error: unknown) => void>(),
  };
}

describe("runCompleteTutorial", () => {
  it("records the signed-in player's tutorial as done", async () => {
    const d = deps();

    await expect(runCompleteTutorial(d)).resolves.toEqual({ ok: true });
    expect(d.complete).toHaveBeenCalledWith("p-1");
  });

  it("answers unauthenticated and writes nothing when nobody is signed in", async () => {
    const d = deps();
    d.getUser.mockResolvedValue(null);

    await expect(runCompleteTutorial(d)).resolves.toEqual({
      ok: false,
      error: "unauthenticated",
    });
    expect(d.complete).not.toHaveBeenCalled();
  });

  it("answers failed and logs when the write fails", async () => {
    const d = deps();
    const error = new Error("write failed");
    d.complete.mockRejectedValue(error);

    await expect(runCompleteTutorial(d)).resolves.toEqual({ ok: false, error: "failed" });
    expect(d.logError).toHaveBeenCalledWith(error);
  });
});
