import { describe, expect, it, vi } from "vitest";
import { CONTEST } from "@/lib/contest/config";
import { runEnterContest, type ContestEntryStore } from "@/lib/contest/enter";

const HASH = "a".repeat(64);

function store(overrides: Partial<ContestEntryStore> = {}): ContestEntryStore {
  return {
    insert: vi.fn(async () => ({ status: "inserted" as const })),
    hasEmail: vi.fn(async () => false),
    ...overrides,
  };
}

describe("runEnterContest", () => {
  it("refuses an address that is not an e-mail and does not write", async () => {
    const deps = store();

    await expect(
      runEnterContest({ rawEmail: "pas-un-email", ipHash: HASH }, deps),
    ).resolves.toEqual({
      ok: false,
      error: "invalid",
    });
    expect(deps.insert).not.toHaveBeenCalled();
  });

  it("stores the normalized address and the ip hash for the active contest", async () => {
    const deps = store();

    await expect(
      runEnterContest({ rawEmail: "  Nohan@Example.FR ", ipHash: HASH }, deps),
    ).resolves.toEqual({ ok: true });
    expect(deps.insert).toHaveBeenCalledWith({
      contestKey: CONTEST.key,
      email: "nohan@example.fr",
      ipHash: HASH,
    });
    expect(deps.hasEmail).not.toHaveBeenCalled();
  });

  it("succeeds silently when the address is already registered", async () => {
    const deps = store({
      insert: vi.fn(async () => ({ status: "duplicate" as const, constraint: "email" as const })),
    });

    await expect(
      runEnterContest({ rawEmail: "nohan@example.fr", ipHash: HASH }, deps),
    ).resolves.toEqual({
      ok: true,
    });
    expect(deps.hasEmail).not.toHaveBeenCalled();
  });

  it("refuses a second address from a connection that already entered", async () => {
    const deps = store({
      insert: vi.fn(async () => ({ status: "duplicate" as const, constraint: "ip" as const })),
    });

    await expect(
      runEnterContest({ rawEmail: "autre@example.fr", ipHash: HASH }, deps),
    ).resolves.toEqual({
      ok: false,
      error: "already_entered",
    });
    expect(deps.hasEmail).toHaveBeenCalledWith(CONTEST.key, "autre@example.fr");
  });

  it("still succeeds when the same address hits the ip constraint", async () => {
    const deps = store({
      insert: vi.fn(async () => ({ status: "duplicate" as const, constraint: "ip" as const })),
      hasEmail: vi.fn(async () => true),
    });

    await expect(
      runEnterContest({ rawEmail: "nohan@example.fr", ipHash: HASH }, deps),
    ).resolves.toEqual({
      ok: true,
    });
  });

  it("stores a null hash when the connection has no address", async () => {
    const deps = store();

    await expect(
      runEnterContest({ rawEmail: "nohan@example.fr", ipHash: null }, deps),
    ).resolves.toEqual({
      ok: true,
    });
    expect(deps.insert).toHaveBeenCalledWith({
      contestKey: CONTEST.key,
      email: "nohan@example.fr",
      ipHash: null,
    });
  });

  it("answers failed when the write throws", async () => {
    const deps = store({
      insert: vi.fn(async () => {
        throw new Error("database");
      }),
    });

    await expect(
      runEnterContest({ rawEmail: "nohan@example.fr", ipHash: HASH }, deps),
    ).resolves.toEqual({
      ok: false,
      error: "failed",
    });
  });
});
