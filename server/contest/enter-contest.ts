import "server-only";

import { runEnterContest, type ContestInsert, type EnterContestResult } from "@/lib/contest/enter";
import { contestIpHash } from "@/lib/contest/ip-hash";
import { createServiceClient } from "@/lib/supabase/admin";

const UNIQUE_VIOLATION = "23505";

function duplicateConstraint(error: {
  code?: string;
  message?: string;
  details?: string | null;
}): ContestInsert | null {
  if (error.code !== UNIQUE_VIOLATION) return null;
  const text = `${error.message ?? ""} ${error.details ?? ""}`;
  if (text.includes("contest_entries_unique_email")) {
    return { status: "duplicate", constraint: "email" };
  }
  if (text.includes("contest_entries_unique_ip")) {
    return { status: "duplicate", constraint: "ip" };
  }
  return null;
}

/**
 * Registers an e-mail for the active contest. Does not touch Supabase Auth.
 * `ip` is the client address from the request (`unknown` when the proxy did not send one):
 * only a real address blocks a second entry.
 */
export async function enterContest(rawEmail: unknown, ip: string): Promise<EnterContestResult> {
  const ipHash = contestIpHash(ip);

  return runEnterContest(
    { rawEmail, ipHash },
    {
      async insert(entry) {
        const { error } = await createServiceClient().from("contest_entries").insert({
          contest_key: entry.contestKey,
          email: entry.email,
          ip_hash: entry.ipHash,
        });
        if (!error) return { status: "inserted" };

        const duplicate = duplicateConstraint(error);
        if (duplicate) return duplicate;

        console.error("Contest entry insert failed.", error.code);
        throw new Error("contest entry insert failed");
      },
      async hasEmail(contestKey, email) {
        const { data, error } = await createServiceClient()
          .from("contest_entries")
          .select("id")
          .eq("contest_key", contestKey)
          .eq("email", email)
          .maybeSingle();
        if (error) {
          console.error("Contest entry lookup failed.", error.code);
          throw new Error("contest entry lookup failed");
        }
        return data !== null;
      },
    },
  );
}
