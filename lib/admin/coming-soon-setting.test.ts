import { describe, expect, it, vi } from "vitest";
import { parseComingSoon, runSaveComingSoon } from "@/lib/admin/coming-soon-setting";
import type { StaffSession } from "@/lib/auth/staff-session";

const superAdmin: StaffSession = { id: "user-1", email: "boss@example.test", role: "super_admin" };

function deps(session: StaffSession | null = superAdmin) {
  return {
    getSession: vi.fn(async () => session),
    writeComingSoon: vi.fn(async () => undefined),
    refresh: vi.fn(),
  };
}

describe("parseComingSoon", () => {
  it.each([
    ["true", true],
    ["false", false],
  ])("reads %j as %s", (raw, expected) => {
    expect(parseComingSoon(raw)).toBe(expected);
  });

  it.each([["on"], ["1"], ["TRUE"], [""], [null], [true]])("refuses %j", (raw) => {
    expect(parseComingSoon(raw)).toBeNull();
  });
});

describe("runSaveComingSoon", () => {
  it.each([
    ["false", false],
    ["true", true],
  ])("writes the mode %s under the super admin's id, then refreshes", async (raw, value) => {
    const d = deps();

    const result = await runSaveComingSoon({ value: raw }, d);

    expect(d.writeComingSoon).toHaveBeenCalledWith({
      value,
      authorId: "user-1",
      restoredFrom: null,
    });
    expect(d.refresh).toHaveBeenCalledTimes(1);
    expect(result).toEqual({ ok: true });
  });

  it.each([
    ["no session", null],
    ["a moderator", { ...superAdmin, role: "moderator" as const }],
    ["a viewer", { ...superAdmin, role: "viewer" as const }],
  ])("refuses %s as forbidden, writing nothing", async (_name, session) => {
    const d = deps(session);

    const result = await runSaveComingSoon({ value: "false" }, d);

    expect(result).toEqual({ ok: false, error: "forbidden" });
    expect(d.writeComingSoon).not.toHaveBeenCalled();
    expect(d.refresh).not.toHaveBeenCalled();
  });

  it("refuses a value other than true or false as invalid, writing nothing", async () => {
    const d = deps();

    const result = await runSaveComingSoon({ value: "on" }, d);

    expect(result).toEqual({ ok: false, error: "invalid" });
    expect(d.writeComingSoon).not.toHaveBeenCalled();
  });

  it("answers failed, without refreshing, when the write throws", async () => {
    const d = deps();
    d.writeComingSoon.mockRejectedValue(new Error("database down"));

    const result = await runSaveComingSoon({ value: "false" }, d);

    expect(result).toEqual({ ok: false, error: "failed" });
    expect(d.refresh).not.toHaveBeenCalled();
  });
});
