import "server-only";

import type { ContestDrawEntry, ContestWinner } from "@/lib/admin/draw-contest";
import { normalizeAdvantageCode } from "@/lib/advantage/code";
import { CONTEST } from "@/lib/contest/config";
import { createServiceClient } from "@/lib/supabase/admin";

type DrawRow = {
  drawn_at: string;
  email_sent_at: string | null;
  advantage_code: string | null;
  contest_entries: { email: string } | { email: string }[] | null;
};

function emailOf(related: DrawRow["contest_entries"]): string | null {
  if (!related) return null;
  if (Array.isArray(related)) return related[0]?.email ?? null;
  return related.email;
}

function winnerOf(row: DrawRow): ContestWinner | null {
  const email = emailOf(row.contest_entries);
  if (!email) return null;
  return {
    email,
    drawnAt: row.drawn_at,
    mailSentAt: row.email_sent_at,
    advantageCode: row.advantage_code,
  };
}

/** The winner stored for the active contest, or null when nobody has been drawn. */
export async function readContestWinner(): Promise<ContestWinner | null> {
  const { data, error } = await createServiceClient()
    .from("contest_draws")
    .select("drawn_at, email_sent_at, advantage_code, contest_entries(email)")
    .eq("contest_key", CONTEST.key)
    .maybeSingle();

  if (error) throw new Error(error.code);
  if (!data) return null;
  return winnerOf(data as DrawRow);
}

/** Every entry of the active contest, in id order, past the API page size. */
export async function listContestDrawEntries(): Promise<ContestDrawEntry[]> {
  const client = createServiceClient();
  const pageSize = 1000;
  const entries: ContestDrawEntry[] = [];

  for (let from = 0; ; from += pageSize) {
    const { data, error } = await client
      .from("contest_entries")
      .select("id, email")
      .eq("contest_key", CONTEST.key)
      .order("id", { ascending: true })
      .range(from, from + pageSize - 1);

    if (error) throw new Error(error.code);
    const rows = data ?? [];
    entries.push(...rows);
    if (rows.length < pageSize) return entries;
  }
}

/**
 * Inserts the winner. Returns null when this contest already has one, so the
 * caller keeps that row instead of drawing again.
 */
export async function saveContestWinner(
  entry: ContestDrawEntry,
  authorId: string,
  advantageCode: string,
): Promise<ContestWinner | null> {
  const { data, error } = await createServiceClient()
    .from("contest_draws")
    .insert({
      contest_key: CONTEST.key,
      entry_id: entry.id,
      drawn_by: authorId,
      advantage_code: advantageCode,
    })
    .select("drawn_at, email_sent_at, advantage_code")
    .maybeSingle();

  if (error?.code === "23505") return null;
  if (error || !data) throw new Error(error?.code ?? "contest draw insert failed");
  return {
    email: entry.email,
    drawnAt: data.drawn_at,
    mailSentAt: data.email_sent_at,
    advantageCode: data.advantage_code,
  };
}

/** Active codes the super administrator can pick before the draw. Single-use codes already used are left out. */
export async function listDrawableAdvantageCodes(): Promise<{ code: string; usage: "single" | "per_player" }[]> {
  const { data, error } = await createServiceClient()
    .from("advantage_codes")
    .select("code, usage, active, consumed_at")
    .eq("active", true)
    .order("code", { ascending: true });

  if (error) throw new Error(error.code);
  return (data ?? []).flatMap((row) => {
    if (row.usage !== "single" && row.usage !== "per_player") return [];
    if (row.usage === "single" && row.consumed_at) return [];
    return [{ code: row.code, usage: row.usage }];
  });
}

/**
 * The code from the draw form, when it is an active Code avantage. `required` when
 * the field is empty, `unknown` when the code cannot be sent.
 */
export async function useChosenAdvantageCode(raw: unknown): Promise<string | "required" | "unknown"> {
  const code = normalizeAdvantageCode(raw);
  if (!code) return "required";

  const { data, error } = await createServiceClient()
    .from("advantage_codes")
    .select("code, usage, active, consumed_at")
    .eq("code", code)
    .maybeSingle();

  if (error) throw new Error(error.code);
  if (!data?.active || (data.usage !== "single" && data.usage !== "per_player")) return "unknown";
  if (data.usage === "single" && data.consumed_at) return "unknown";
  return data.code;
}

/** Stores the chosen code on a draw that has none yet. */
export async function attachContestAdvantageCode(advantageCode: string): Promise<string> {
  const current = await readContestWinner();
  if (current?.advantageCode) return current.advantageCode;

  const { data, error } = await createServiceClient()
    .from("contest_draws")
    .update({ advantage_code: advantageCode })
    .eq("contest_key", CONTEST.key)
    .is("advantage_code", null)
    .select("advantage_code")
    .maybeSingle();

  if (error) throw new Error(error.code);
  if (data?.advantage_code) return data.advantage_code;
  const again = await readContestWinner();
  if (again?.advantageCode) return again.advantageCode;
  throw new Error("contest advantage code missing");
}

/** Sets the sent mark. False when it was already set. */
export async function claimContestWinnerMail(): Promise<boolean> {
  const { data, error } = await createServiceClient()
    .from("contest_draws")
    .update({ email_sent_at: new Date().toISOString() })
    .eq("contest_key", CONTEST.key)
    .is("email_sent_at", null)
    .select("contest_key")
    .maybeSingle();

  if (error) throw new Error(error.code);
  return data !== null;
}

/** Clears the sent mark after a failed send so the next click can try again. */
export async function releaseContestWinnerMail(): Promise<void> {
  const { error } = await createServiceClient()
    .from("contest_draws")
    .update({ email_sent_at: null })
    .eq("contest_key", CONTEST.key);

  if (error) throw new Error(error.code);
}

export type ContestDrawView =
  { kind: "none" } | { kind: "winner"; winner: ContestWinner } | { kind: "failed" };

/** What the contest page shows before anyone clicks. A read failure is not a draw. */
export async function loadContestDraw(): Promise<ContestDrawView> {
  try {
    const winner = await readContestWinner();
    return winner ? { kind: "winner", winner } : { kind: "none" };
  } catch {
    console.error("Admin contest: reading the winner failed.");
    return { kind: "failed" };
  }
}
