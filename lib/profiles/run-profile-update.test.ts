import { describe, expect, it, vi } from "vitest";
import { runProfileUpdate } from "@/lib/profiles/run-profile-update";

describe("runProfileUpdate", () => {
  it("returns ok and refreshes once when the update succeeds", async () => {
    const refresh = vi.fn();

    const result = await runProfileUpdate({
      updateProfile: vi.fn(async () => undefined),
      refresh,
    });

    expect(result).toEqual({ ok: true });
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("returns showcase_failed and still refreshes once, since the profile was saved", async () => {
    const refresh = vi.fn();

    const result = await runProfileUpdate({
      updateProfile: vi.fn(async () => {
        throw new Error("showcase_failed");
      }),
      refresh,
    });

    expect(result).toEqual({ ok: false, message: "showcase_failed" });
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it.each(["showcase_not_owned", "display_name_taken", "display_name_required"])(
    "returns %s without revalidating",
    async (code) => {
      const refresh = vi.fn();

      const result = await runProfileUpdate({
        updateProfile: vi.fn(async () => {
          throw new Error(code);
        }),
        refresh,
      });

      expect(result).toEqual({ ok: false, message: code });
      expect(refresh).not.toHaveBeenCalled();
    },
  );

  it.each([
    ["an unknown Error", new Error("boom")],
    ["a value that is not an Error", "showcase_failed"],
  ])("returns failed without revalidating when it rejects with %s", async (_label, thrown) => {
    const refresh = vi.fn();

    const result = await runProfileUpdate({
      updateProfile: vi.fn(async () => {
        throw thrown;
      }),
      refresh,
    });

    expect(result).toEqual({ ok: false, message: "failed" });
    expect(refresh).not.toHaveBeenCalled();
  });
});
