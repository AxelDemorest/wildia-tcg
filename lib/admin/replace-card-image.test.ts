import { describe, expect, it, vi } from "vitest";
import { runReplaceCardImage } from "@/lib/admin/replace-card-image";
import type { StaffSession } from "@/lib/auth/staff-session";

const superAdmin: StaffSession = { id: "user-1", email: "boss@example.test", role: "super_admin" };
const cardId = "3f1c2b7e-8a4d-4e6f-9b1a-5c7d9e0f2a31";
const file = { type: "image/png", size: 4, bytes: new Uint8Array([1, 2, 3, 4]) };

function deps(session: StaffSession | null = superAdmin) {
  return {
    getSession: vi.fn(async () => session),
    replaceImage: vi.fn(async () => "loutre"),
    refreshCardPages: vi.fn(),
  };
}

describe("runReplaceCardImage", () => {
  it("replaces the image, then refreshes", async () => {
    const d = deps();

    const result = await runReplaceCardImage({ cardId, file }, d);

    expect(d.replaceImage).toHaveBeenCalledWith(cardId, file);
    expect(d.refreshCardPages).toHaveBeenCalledTimes(1);
    expect(d.refreshCardPages).toHaveBeenCalledWith("loutre");
    expect(result).toEqual({ ok: true });
  });

  it("refuses a moderator without replacing", async () => {
    const d = deps({ ...superAdmin, role: "moderator" });

    const result = await runReplaceCardImage({ cardId, file }, d);

    expect(result).toEqual({ ok: false, error: "forbidden" });
    expect(d.replaceImage).not.toHaveBeenCalled();
  });

  it("accepts an original heavier than the stored WebP limit", async () => {
    const d = deps();
    const heavy = {
      type: "image/jpeg",
      size: 6 * 1024 * 1024,
      bytes: new Uint8Array(6 * 1024 * 1024),
    };

    const result = await runReplaceCardImage({ cardId, file: heavy }, d);

    expect(result).toEqual({ ok: true });
    expect(d.replaceImage).toHaveBeenCalledWith(cardId, heavy);
  });

  it("refuses a missing file, a GIF, and a card id that is not a UUID", async () => {
    const d = deps();

    expect(await runReplaceCardImage({ cardId, file: null }, d)).toEqual({
      ok: false,
      error: "invalid",
    });
    expect(
      await runReplaceCardImage(
        { cardId, file: { type: "image/gif", size: 4, bytes: file.bytes } },
        d,
      ),
    ).toEqual({ ok: false, error: "invalid_type" });
    expect(await runReplaceCardImage({ cardId: "lynx", file }, d)).toEqual({
      ok: false,
      error: "invalid",
    });
    expect(d.replaceImage).not.toHaveBeenCalled();
  });

  it("reports a failed replace and does not refresh", async () => {
    const d = deps();
    d.replaceImage.mockRejectedValue(new Error("storage"));

    const result = await runReplaceCardImage({ cardId, file }, d);

    expect(result).toEqual({ ok: false, error: "failed" });
    expect(d.refreshCardPages).not.toHaveBeenCalled();
  });
});
