import { describe, expect, it, vi } from "vitest";
import {
  runDrawContestWinner,
  type ContestDrawEntry,
  type ContestWinner,
  type DrawContestDeps,
} from "@/lib/admin/draw-contest";
import type { StaffSession } from "@/lib/auth/staff-session";

const superAdmin: StaffSession = {
  id: "user-1",
  email: "boss@example.test",
  role: "super_admin",
};

const moderator: StaffSession = {
  id: "user-2",
  email: "mod@example.test",
  role: "moderator",
};

const entries: ContestDrawEntry[] = [
  { id: "entry-1", email: "ada@example.test" },
  { id: "entry-2", email: "bea@example.test" },
];

const stored: ContestWinner = {
  email: "bea@example.test",
  drawnAt: "2026-12-17T12:00:00.000Z",
  mailSentAt: null,
  advantageCode: "WILD-TESTCODE",
};

function deps(over: Partial<DrawContestDeps> = {}): DrawContestDeps {
  return {
    getSession: async () => superAdmin,
    readWinner: async () => null,
    listEntries: async () => entries,
    saveWinner: async (entry) => ({
      email: entry.email,
      drawnAt: stored.drawnAt,
      mailSentAt: null,
      advantageCode: stored.advantageCode,
    }),
    useChosenCode: async (raw) => (typeof raw === "string" && raw ? raw : "required"),
    attachCode: async (code) => code,
    sendsMail: false,
    claimMail: async () => true,
    releaseMail: async () => {},
    sendMail: async () => {},
    refresh: () => {},
    randomIndex: () => 1,
    ...over,
  };
}

describe("runDrawContestWinner", () => {
  it("refuses a moderator without reading the entries", async () => {
    const listEntries = vi.fn();
    await expect(
      runDrawContestWinner("WILD-TESTCODE", deps({ getSession: async () => moderator, listEntries })),
    ).resolves.toEqual({
      ok: false,
      error: "forbidden",
    });
    expect(listEntries).not.toHaveBeenCalled();
  });

  it("refuses a draw that has no chosen code", async () => {
    const listEntries = vi.fn();
    await expect(runDrawContestWinner("", deps({ listEntries }))).resolves.toEqual({
      ok: false,
      error: "code_required",
    });
    expect(listEntries).not.toHaveBeenCalled();
  });

  it("refuses an unknown code before listing the entries", async () => {
    const listEntries = vi.fn();
    await expect(
      runDrawContestWinner("NOPE", deps({ listEntries, useChosenCode: async () => "unknown" })),
    ).resolves.toEqual({ ok: false, error: "unknown_code" });
    expect(listEntries).not.toHaveBeenCalled();
  });

  it("attaches a chosen code to a draw that has none yet", async () => {
    const attachCode = vi.fn(async (code: string) => code);
    const listEntries = vi.fn();
    const winner = { ...stored, advantageCode: null };

    await expect(
      runDrawContestWinner("WILD-OTHER", deps({ readWinner: async () => winner, attachCode, listEntries })),
    ).resolves.toEqual({
      ok: true,
      winner: { ...winner, advantageCode: "WILD-OTHER" },
      mail: "held",
    });
    expect(attachCode).toHaveBeenCalledWith("WILD-OTHER");
    expect(listEntries).not.toHaveBeenCalled();
  });

  it("refuses an empty list", async () => {
    const saveWinner = vi.fn();
    await expect(
      runDrawContestWinner("WILD-TESTCODE", deps({ listEntries: async () => [], saveWinner })),
    ).resolves.toEqual({
      ok: false,
      error: "empty",
    });
    expect(saveWinner).not.toHaveBeenCalled();
  });

  it("stores the entry the index picks and does not send mail outside production", async () => {
    const saveWinner = vi.fn(async (entry: ContestDrawEntry) => ({
      email: entry.email,
      drawnAt: stored.drawnAt,
      mailSentAt: null,
      advantageCode: stored.advantageCode,
    }));
    const sendMail = vi.fn();
    const refresh = vi.fn();

    await expect(
      runDrawContestWinner("WILD-TESTCODE", deps({ saveWinner, sendMail, refresh, sendsMail: false })),
    ).resolves.toEqual({
      ok: true,
      winner: {
        email: "bea@example.test",
        drawnAt: stored.drawnAt,
        mailSentAt: null,
        advantageCode: "WILD-TESTCODE",
      },
      mail: "held",
    });
    expect(saveWinner).toHaveBeenCalledWith(entries[1], superAdmin.id, "WILD-TESTCODE");
    expect(sendMail).not.toHaveBeenCalled();
    expect(refresh).toHaveBeenCalledOnce();
  });

  it("keeps the same winner on a later click", async () => {
    const listEntries = vi.fn();
    const sendMail = vi.fn();
    const winner = { ...stored, mailSentAt: "2026-12-17T12:05:00.000Z" };

    await expect(
      runDrawContestWinner(
        "WILD-TESTCODE",
        deps({ readWinner: async () => winner, listEntries, sendMail, sendsMail: true }),
      ),
    ).resolves.toEqual({ ok: true, winner, mail: "sent" });
    expect(listEntries).not.toHaveBeenCalled();
    expect(sendMail).not.toHaveBeenCalled();
  });

  it("sends the mail once in production", async () => {
    const sendMail = vi.fn();
    const sent = { ...stored, mailSentAt: "2026-12-17T12:05:00.000Z" };
    const readWinner = vi
      .fn<() => Promise<ContestWinner | null>>()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(sent);

    await expect(
      runDrawContestWinner("WILD-TESTCODE", deps({ readWinner, sendMail, sendsMail: true })),
    ).resolves.toEqual({ ok: true, winner: sent, mail: "sent" });
    expect(sendMail).toHaveBeenCalledWith("bea@example.test", "WILD-TESTCODE");
  });

  it("keeps the winner when the mail fails and releases the mark", async () => {
    const releaseMail = vi.fn();
    await expect(
      runDrawContestWinner(
        "WILD-TESTCODE",
        deps({
          sendsMail: true,
          releaseMail,
          sendMail: async () => {
            throw new Error("smtp_failed");
          },
        }),
      ),
    ).resolves.toEqual({
      ok: false,
      error: "mail_failed",
      winner: {
        email: "bea@example.test",
        drawnAt: stored.drawnAt,
        mailSentAt: null,
        advantageCode: "WILD-TESTCODE",
      },
    });
    expect(releaseMail).toHaveBeenCalledOnce();
  });

  it("reports a missing production mail configuration", async () => {
    await expect(
      runDrawContestWinner(
        "WILD-TESTCODE",
        deps({
          sendsMail: true,
          sendMail: async () => {
            throw new Error("smtp_unconfigured");
          },
        }),
      ),
    ).resolves.toMatchObject({ ok: false, error: "mail_unconfigured" });
  });

  it("uses the winner another request stored first", async () => {
    const other = {
      email: "ada@example.test",
      drawnAt: stored.drawnAt,
      mailSentAt: null,
      advantageCode: "WILD-TESTCODE",
    };
    const sendMail = vi.fn();
    await expect(
      runDrawContestWinner(
        "WILD-TESTCODE",
        deps({
          saveWinner: async () => null,
          readWinner: vi
            .fn<() => Promise<ContestWinner | null>>()
            .mockResolvedValueOnce(null)
            .mockResolvedValueOnce(other),
          sendMail,
        }),
      ),
    ).resolves.toEqual({ ok: true, winner: other, mail: "held" });
    expect(sendMail).not.toHaveBeenCalled();
  });
});
