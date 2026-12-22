import { describe, expect, it, vi } from "vitest";
import { runSetCardWikimediaCredit } from "@/lib/admin/set-card-wikimedia-credit";
import type { StaffSession } from "@/lib/auth/staff-session";

const superAdmin: StaffSession = { id: "user-1", email: "boss@example.test", role: "super_admin" };
const cardId = "3f1c2b7e-8a4d-4e6f-9b1a-5c7d9e0f2a31";
const commonsUrl = "https://commons.wikimedia.org/wiki/File:Test.jpg";

function deps(session: StaffSession | null = superAdmin) {
  return {
    getSession: vi.fn(async () => session),
    writeCredit: vi.fn(async () => undefined),
    refresh: vi.fn(),
  };
}

describe("runSetCardWikimediaCredit", () => {
  it("stores the trimmed author and source url when Commons is checked, then refreshes", async () => {
    const d = deps();

    const result = await runSetCardWikimediaCredit(
      { cardId, fromWikimedia: true, author: "  Jane Doe  ", sourceUrl: ` ${commonsUrl} ` },
      d,
    );

    expect(d.writeCredit).toHaveBeenCalledWith(cardId, {
      fromWikimedia: true,
      author: "Jane Doe",
      sourceUrl: commonsUrl,
    });
    expect(d.refresh).toHaveBeenCalledTimes(1);
    expect(result).toEqual({ ok: true });
  });

  it("clears the author and source url when Commons is unchecked", async () => {
    const d = deps();

    const result = await runSetCardWikimediaCredit(
      { cardId, fromWikimedia: false, author: "Jane Doe", sourceUrl: commonsUrl },
      d,
    );

    expect(d.writeCredit).toHaveBeenCalledWith(cardId, {
      fromWikimedia: false,
      author: null,
      sourceUrl: null,
    });
    expect(result).toEqual({ ok: true });
  });

  it("refuses a moderator, a missing author or url, and a card id that is not a UUID", async () => {
    const d = deps({ ...superAdmin, role: "moderator" });
    expect(
      await runSetCardWikimediaCredit(
        { cardId, fromWikimedia: true, author: "Jane", sourceUrl: commonsUrl },
        d,
      ),
    ).toEqual({ ok: false, error: "forbidden" });

    const admin = deps();
    expect(
      await runSetCardWikimediaCredit(
        { cardId, fromWikimedia: true, author: "  ", sourceUrl: commonsUrl },
        admin,
      ),
    ).toEqual({ ok: false, error: "invalid" });
    expect(
      await runSetCardWikimediaCredit(
        { cardId, fromWikimedia: true, author: "Jane", sourceUrl: "ftp://evil.test" },
        admin,
      ),
    ).toEqual({ ok: false, error: "invalid" });
    expect(
      await runSetCardWikimediaCredit(
        { cardId: "lynx", fromWikimedia: true, author: "Jane", sourceUrl: commonsUrl },
        admin,
      ),
    ).toEqual({ ok: false, error: "invalid" });
    expect(admin.writeCredit).not.toHaveBeenCalled();
  });
});