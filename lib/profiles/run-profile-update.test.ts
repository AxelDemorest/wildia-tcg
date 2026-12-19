import { describe, expect, it, vi } from "vitest";
import { runProfileUpdate } from "@/lib/profiles/run-profile-update";

describe("runProfileUpdate", () => {
  it("returns ok and revalidates once when the update succeeds", async () => {
    const revalidate = vi.fn();

    const result = await runProfileUpdate({
      updateProfile: vi.fn(async () => undefined),
      revalidate,
    });

    expect(result).toEqual({ ok: true });
    expect(revalidate).toHaveBeenCalledTimes(1);
  });

  it("returns showcase_failed and still revalidates once, since the profile was saved", async () => {
    const revalidate = vi.fn();

    const result = await runProfileUpdate({
      updateProfile: vi.fn(async () => {
        throw new Error("showcase_failed");
      }),
      revalidate,
    });

    expect(result).toEqual({ ok: false, message: "showcase_failed" });
    expect(revalidate).toHaveBeenCalledTimes(1);
  });

  it.each(["showcase_not_owned", "display_name_taken", "display_name_required"])(
    "returns %s without revalidating",
    async (code) => {
      const revalidate = vi.fn();

      const result = await runProfileUpdate({
        updateProfile: vi.fn(async () => {
          throw new Error(code);
        }),
        revalidate,
      });

      expect(result).toEqual({ ok: false, message: code });
      expect(revalidate).not.toHaveBeenCalled();
    },
  );

  it.each([
    ["an unknown Error", new Error("boom")],
    ["a value that is not an Error", "showcase_failed"],
  ])("returns failed without revalidating when it rejects with %s", async (_label, thrown) => {
    const revalidate = vi.fn();

    const result = await runProfileUpdate({
      updateProfile: vi.fn(async () => {
        throw thrown;
      }),
      revalidate,
    });

    expect(result).toEqual({ ok: false, message: "failed" });
    expect(revalidate).not.toHaveBeenCalled();
  });
});
