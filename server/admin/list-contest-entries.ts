import "server-only";

import {
  runListContestEntries,
  type ContestEntriesPayload,
  type ContestEntriesRequest,
  type ContestEntriesResult,
} from "@/lib/admin/contest-entries";
import type { StaffSession } from "@/lib/auth/staff-session";
import { createServiceClient } from "@/lib/supabase/admin";

/**
 * Reads `contest_entries` with the service role (the table grants nothing to a browser). The
 * select lists the columns the page shows: the ip hash never leaves the database. A failure is
 * logged here, without an address; runListContestEntries then reports the read as failed.
 */
async function fetchEntries(request: ContestEntriesRequest): Promise<ContestEntriesPayload> {
  try {
    const { data, error, count } = await createServiceClient()
      .from("contest_entries")
      .select("id, email, created_at", { count: "exact" })
      .eq("contest_key", request.contestKey)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(request.offset, request.offset + request.limit - 1);

    if (error) throw new Error(error.code);
    if (count === null || !data) throw new Error("contest entries count missing");

    return { total: count, entries: data };
  } catch (error) {
    console.error("Admin contest: reading entries failed.", error);
    throw error;
  }
}

/**
 * A page of the liste des inscrits of the active contest, read fresh with the service role. The
 * page calls requireStaff first and passes the session it got.
 */
export function listContestEntries(
  session: StaffSession,
  page: number,
): Promise<ContestEntriesResult> {
  return runListContestEntries(session, page, { fetchEntries });
}
