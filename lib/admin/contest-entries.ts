import { CONTEST } from "@/lib/contest/config";
import type { StaffSession, TeamRole } from "@/lib/auth/staff-session";

/** Who sees the liste des inscrits of the concours. */
export const CONTEST_ENTRIES_ROLE: TeamRole = "super_admin";

/** Entries on one page of the liste des inscrits. */
export const CONTEST_PAGE_SIZE = 50;

/** One row of `contest_entries`, as the service role reads it. */
export type ContestEntryRecord = {
  id: string;
  email: string;
  created_at: string;
};

export type ContestEntriesPayload = { total: number; entries: ContestEntryRecord[] };

export type ContestEntriesRequest = { contestKey: string; limit: number; offset: number };

/** One inscrit, as the page shows them: the address and when they entered. */
export type ContestEntry = { id: string; email: string; createdAt: string };

export type ContestEntriesPage = {
  kind: "page";
  total: number;
  page: number;
  pageCount: number;
  entries: ContestEntry[];
};

/**
 * A page of the liste des inscrits of the active contest; past the last page, the last page to
 * go to instead; a rôle d’équipe that may not see it (`forbidden`, nothing was read); or a failed
 * read, which `fetchEntries` logs before it throws.
 */
export type ContestEntriesResult =
  | ContestEntriesPage
  | { kind: "redirect"; page: number }
  | { kind: "forbidden" }
  | { kind: "failed" };

/** How many pages `total` entries fill. An empty list still has its page 1. */
export function contestPageCount(total: number): number {
  return Math.max(1, Math.ceil(total / CONTEST_PAGE_SIZE));
}

/**
 * One page of the liste des inscrits for a super administrateur: 50 entries of the active
 * contest, newest first. Any other rôle d’équipe is refused before the read.
 */
export async function runListContestEntries(
  session: StaffSession,
  page: number,
  deps: { fetchEntries: (request: ContestEntriesRequest) => Promise<ContestEntriesPayload> },
): Promise<ContestEntriesResult> {
  if (session.role !== CONTEST_ENTRIES_ROLE) return { kind: "forbidden" };

  const payload = await deps
    .fetchEntries({
      contestKey: CONTEST.key,
      limit: CONTEST_PAGE_SIZE,
      offset: (page - 1) * CONTEST_PAGE_SIZE,
    })
    .catch(() => null);
  if (!payload) return { kind: "failed" };

  const pageCount = contestPageCount(payload.total);
  if (page > pageCount) return { kind: "redirect", page: pageCount };

  return {
    kind: "page",
    total: payload.total,
    page,
    pageCount,
    entries: payload.entries.map((record) => ({
      id: record.id,
      email: record.email,
      createdAt: record.created_at,
    })),
  };
}
