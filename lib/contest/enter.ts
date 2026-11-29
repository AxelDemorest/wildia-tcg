import { CONTEST } from "@/lib/contest/config";
import { parseContestEmail } from "@/lib/contest/entry-schema";

export type EnterContestResult =
  { ok: true } | { ok: false; error: "invalid" | "already_entered" | "failed" };

export type ContestInsert =
  { status: "inserted" } | { status: "duplicate"; constraint: "email" | "ip" };

export type ContestEntryStore = {
  insert: (entry: {
    contestKey: string;
    email: string;
    ipHash: string | null;
  }) => Promise<ContestInsert>;
  /** True when this contest already has this normalized address. */
  hasEmail: (contestKey: string, email: string) => Promise<boolean>;
};

/**
 * Registers an e-mail for the active contest. An address already registered succeeds silently,
 * so the form never reveals who is registered. A different address from a connection that already
 * entered (`ip` constraint) is refused, unless that same address is in fact already stored (both
 * unique indexes can fire, and Postgres reports only one).
 */
export async function runEnterContest(
  input: { rawEmail: unknown; ipHash: string | null },
  store: ContestEntryStore,
): Promise<EnterContestResult> {
  const email = parseContestEmail(input.rawEmail);
  if (!email) return { ok: false, error: "invalid" };

  try {
    const written = await store.insert({
      contestKey: CONTEST.key,
      email,
      ipHash: input.ipHash,
    });
    if (written.status === "inserted" || written.constraint === "email") return { ok: true };
    if (await store.hasEmail(CONTEST.key, email)) return { ok: true };
    return { ok: false, error: "already_entered" };
  } catch {
    return { ok: false, error: "failed" };
  }
}
