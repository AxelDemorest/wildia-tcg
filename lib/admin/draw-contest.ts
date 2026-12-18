import { CONTEST_ENTRIES_ROLE } from "@/lib/admin/contest-entries";
import type { StaffSession } from "@/lib/auth/staff-session";

/** One inscrit of the active contest, in a stable order so an index picks one person. */
export type ContestDrawEntry = {
  id: string;
  email: string;
};

/** The winner stored for the active contest. `mailSentAt` is set only after the mail leaves. */
export type ContestWinner = {
  email: string;
  drawnAt: string;
  mailSentAt: string | null;
  /** Code avantage printed in the mail. Null until the super administrator has chosen one. */
  advantageCode: string | null;
};

export type DrawContestDeps = {
  getSession: () => Promise<StaffSession | null>;
  /** The winner already stored for this contest, or null. */
  readWinner: () => Promise<ContestWinner | null>;
  /** Every entry of the active contest, ordered so the same index is the same person. */
  listEntries: () => Promise<ContestDrawEntry[]>;
  /**
   * Inserts the winner. Returns the stored row, or null when another request
   * stored one first (the contest already has its winner).
   */
  saveWinner: (entry: ContestDrawEntry, authorId: string, advantageCode: string) => Promise<ContestWinner | null>;
  /**
   * The code the super administrator picked. `required` when nothing usable was
   * sent, `unknown` when it is not an active Code avantage.
   */
  useChosenCode: (raw: unknown) => Promise<string | "required" | "unknown">;
  /** Writes the chosen code on a draw that has none yet. */
  attachCode: (advantageCode: string) => Promise<string>;
  /** True only in production: the mail is sent. Elsewhere the address is only shown. */
  sendsMail: boolean;
  /** Marks the mail as sent. False when another request already marked it. */
  claimMail: () => Promise<boolean>;
  /** Clears the mark when sending failed, so the next click can try again. */
  releaseMail: () => Promise<void>;
  sendMail: (email: string, advantageCode: string) => Promise<void>;
  refresh: () => void;
  /** Integer in `[0, length)`. */
  randomIndex: (length: number) => number;
};

export type DrawContestResult =
  | { ok: true; winner: ContestWinner; mail: "sent" | "held" }
  | { ok: false; error: "forbidden" | "empty" | "failed" | "code_required" | "unknown_code" }
  | { ok: false; error: "mail_failed" | "mail_unconfigured"; winner: ContestWinner };

function pickEntry(entries: readonly ContestDrawEntry[], randomIndex: (length: number) => number) {
  const index = randomIndex(entries.length);
  if (!Number.isInteger(index) || index < 0 || index >= entries.length) {
    throw new Error("contest draw index out of range");
  }
  const entry = entries[index];
  if (!entry) throw new Error("contest draw index out of range");
  return entry;
}

async function chosenCode(
  raw: unknown,
  deps: DrawContestDeps,
): Promise<string | DrawContestResult> {
  const code = await deps.useChosenCode(raw);
  if (code === "required") return { ok: false, error: "code_required" };
  if (code === "unknown") return { ok: false, error: "unknown_code" };
  return code;
}

async function withCode(
  winner: ContestWinner,
  raw: unknown,
  deps: DrawContestDeps,
): Promise<ContestWinner | DrawContestResult> {
  if (winner.advantageCode) return winner;
  const code = await chosenCode(raw, deps);
  if (typeof code !== "string") return code;
  const advantageCode = await deps.attachCode(code);
  if (!advantageCode) throw new Error("contest advantage code missing");
  return { ...winner, advantageCode };
}

async function notify(winner: ContestWinner, deps: DrawContestDeps): Promise<DrawContestResult> {
  if (!deps.sendsMail || winner.mailSentAt) {
    deps.refresh();
    return { ok: true, winner, mail: winner.mailSentAt ? "sent" : "held" };
  }

  const claimed = await deps.claimMail();
  if (!claimed) {
    const current = (await deps.readWinner()) ?? winner;
    deps.refresh();
    return { ok: true, winner: current, mail: current.mailSentAt ? "sent" : "held" };
  }

  if (!winner.advantageCode) throw new Error("contest advantage code missing");

  try {
    await deps.sendMail(winner.email, winner.advantageCode);
  } catch (error) {
    try {
      await deps.releaseMail();
    } catch {
      console.error("Admin contest: releasing the winner mail failed.");
    }
    deps.refresh();
    const unconfigured = error instanceof Error && error.message === "smtp_unconfigured";
    return {
      ok: false,
      error: unconfigured ? "mail_unconfigured" : "mail_failed",
      winner: { ...winner, mailSentAt: null },
    };
  }

  const sent = (await deps.readWinner()) ?? winner;
  deps.refresh();
  return { ok: true, winner: sent, mail: "sent" };
}

/**
 * Picks one inscrit of the active contest at random, once. A later click keeps
 * the same winner. The mail is sent only when `sendsMail` is true, and a failed
 * send leaves the winner in place so the next click can try again.
 */
export async function runDrawContestWinner(
  rawCode: unknown,
  deps: DrawContestDeps,
): Promise<DrawContestResult> {
  const session = await deps.getSession();
  if (!session || session.role !== CONTEST_ENTRIES_ROLE) {
    return { ok: false, error: "forbidden" };
  }

  try {
    const existing = await deps.readWinner();
    if (existing) {
      const winner = await withCode(existing, rawCode, deps);
      if ("ok" in winner) return winner;
      return await notify(winner, deps);
    }

    const code = await chosenCode(rawCode, deps);
    if (typeof code !== "string") return code;

    const entries = await deps.listEntries();
    if (entries.length === 0) return { ok: false, error: "empty" };

    const picked = pickEntry(entries, deps.randomIndex);
    const saved = await deps.saveWinner(picked, session.id, code);
    if (saved) return await notify(saved, deps);

    const current = await deps.readWinner();
    if (!current) return { ok: false, error: "failed" };
    const winner = await withCode(current, rawCode, deps);
    if ("ok" in winner) return winner;
    return await notify(winner, deps);
  } catch {
    console.error("Admin contest: drawing a winner failed.");
    return { ok: false, error: "failed" };
  }
}
