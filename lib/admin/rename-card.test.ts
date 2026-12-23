import { describe, expect, it, vi } from "vitest";
import { CARD_NAME_MAX_LENGTH, runRenameCard } from "@/lib/admin/rename-card";
import type { StaffSession } from "@/lib/auth/staff-session";

const superAdmin: StaffSession = { id: "user-1", email: "boss@example.test", role: "super_admin" };
const cardId = "3f1c2b7e-8a4d-4e6f-9b1a-5c7d9e0f2a31";

function deps(session: StaffSession | null = superAdmin) {
  return {
    getSession: vi.fn(async () => session),
    readSlug: vi.fn(async () => "lynx-boreal"),
    writeNames: vi.fn(async () => {}),
    refreshCardPages: vi.fn(),
  };
}

describe("runRenameCard", () => {
  it("writes the trimmed names, then refreshes", async () => {
    const d = deps();

    const result = await runRenameCard(
      { cardId, nameFr: "  Lynx boréal  ", nameEn: " Eurasian lynx " },
      d,
    );

    expect(d.readSlug).toHaveBeenCalledWith(cardId);
    expect(d.writeNames).toHaveBeenCalledWith(cardId, {
      nameFr: "Lynx boréal",
      nameEn: "Eurasian lynx",
    });
    expect(d.refreshCardPages).toHaveBeenCalledTimes(1);
    expect(d.refreshCardPages).toHaveBeenCalledWith("lynx-boreal");
    expect(result).toEqual({ ok: true });
  });

  it.each([
    ["no session", null],
    ["a moderator", { ...superAdmin, role: "moderator" as const }],
  ])("refuses %s as forbidden, without writing nor refreshing", async (_name, session) => {
    const d = deps(session);

    const result = await runRenameCard({ cardId, nameFr: "Lynx", nameEn: "Lynx" }, d);

    expect(result).toEqual({ ok: false, error: "forbidden" });
    expect(d.writeNames).not.toHaveBeenCalled();
    expect(d.refreshCardPages).not.toHaveBeenCalled();
  });

  it("refuses an empty name, a name that is too long, or a card id that is not a UUID", async () => {
    const d = deps();

    expect(await runRenameCard({ cardId, nameFr: "  ", nameEn: "Lynx" }, d)).toEqual({
      ok: false,
      error: "invalid",
    });
    expect(
      await runRenameCard(
        { cardId, nameFr: "a".repeat(CARD_NAME_MAX_LENGTH + 1), nameEn: "Lynx" },
        d,
      ),
    ).toEqual({ ok: false, error: "invalid" });
    expect(await runRenameCard({ cardId: "lynx", nameFr: "Lynx", nameEn: "Lynx" }, d)).toEqual({
      ok: false,
      error: "invalid",
    });
    expect(d.writeNames).not.toHaveBeenCalled();
  });

  it("reads the slug before writing the names", async () => {
    const d = deps();

    await runRenameCard({ cardId, nameFr: "Lynx", nameEn: "Lynx" }, d);

    expect(d.readSlug.mock.invocationCallOrder[0]).toBeLessThan(
      d.writeNames.mock.invocationCallOrder[0],
    );
  });

  it("reports a failed slug read without writing the names nor refreshing", async () => {
    const d = deps();
    d.readSlug.mockRejectedValue(new Error("db"));

    const result = await runRenameCard({ cardId, nameFr: "Lynx", nameEn: "Lynx" }, d);

    expect(result).toEqual({ ok: false, error: "failed" });
    expect(d.writeNames).not.toHaveBeenCalled();
    expect(d.refreshCardPages).not.toHaveBeenCalled();
  });

  it("reports a failed write and does not refresh", async () => {
    const d = deps();
    d.writeNames.mockRejectedValue(new Error("db"));

    const result = await runRenameCard({ cardId, nameFr: "Lynx", nameEn: "Lynx" }, d);

    expect(result).toEqual({ ok: false, error: "failed" });
    expect(d.refreshCardPages).not.toHaveBeenCalled();
  });
});
