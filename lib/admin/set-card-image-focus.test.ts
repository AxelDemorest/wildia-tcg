import { describe, expect, it, vi } from "vitest";
import { runSetCardImageFocus } from "@/lib/admin/set-card-image-focus";
import type { StaffSession } from "@/lib/auth/staff-session";

const superAdmin: StaffSession = { id: "user-1", email: "boss@example.test", role: "super_admin" };
const cardId = "3f1c2b7e-8a4d-4e6f-9b1a-5c7d9e0f2a31";

function deps(session: StaffSession | null = superAdmin) {
  return {
    getSession: vi.fn(async () => session),
    writeFocus: vi.fn(async () => "lynx"),
    refreshCardPages: vi.fn(),
  };
}

describe("runSetCardImageFocus", () => {
  it("writes the point, then refreshes", async () => {
    const d = deps();

    const result = await runSetCardImageFocus({ cardId, x: 20, y: 35.5 }, d);

    expect(d.writeFocus).toHaveBeenCalledTimes(1);
    expect(d.writeFocus).toHaveBeenCalledWith(cardId, 20, 35.5);
    expect(d.refreshCardPages).toHaveBeenCalledTimes(1);
    expect(d.refreshCardPages).toHaveBeenCalledWith("lynx");
    expect(result).toEqual({ ok: true });
  });

  it.each([
    ["no session", null],
    ["a moderator", { ...superAdmin, role: "moderator" as const }],
    ["a viewer", { ...superAdmin, role: "viewer" as const }],
  ])("refuses %s as forbidden, without writing nor refreshing", async (_name, session) => {
    const d = deps(session);

    const result = await runSetCardImageFocus({ cardId, x: 20, y: 35 }, d);

    expect(result).toEqual({ ok: false, error: "forbidden" });
    expect(d.writeFocus).not.toHaveBeenCalled();
    expect(d.refreshCardPages).not.toHaveBeenCalled();
  });

  it("refuses a point or a card id the page would not send", async () => {
    const d = deps();

    const result = await runSetCardImageFocus({ cardId: "lynx", x: 120, y: 35 }, d);

    expect(result).toEqual({ ok: false, error: "invalid" });
    expect(d.writeFocus).not.toHaveBeenCalled();
    expect(d.refreshCardPages).not.toHaveBeenCalled();
  });

  it("reports a failed write and does not refresh", async () => {
    const d = deps();
    d.writeFocus.mockRejectedValue(new Error("db"));

    const result = await runSetCardImageFocus({ cardId, x: 20, y: 35 }, d);

    expect(result).toEqual({ ok: false, error: "failed" });
    expect(d.refreshCardPages).not.toHaveBeenCalled();
  });
});
