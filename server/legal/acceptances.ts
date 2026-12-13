import "server-only";

import { createServiceClient } from "@/lib/supabase/admin";
import { readAcceptedVersion } from "@/lib/supabase/accepted-version";
import { createClient } from "@/lib/supabase/server";

/** The version the signed-in account accepted (`YYYY-MM-DD`), `null` when none. Throws when the read fails. */
export async function readOwnAcceptedVersion(userId: string): Promise<string | null> {
  return readAcceptedVersion(await createClient(), userId);
}

/**
 * Records `version` as the one the account accepted. Service role: nobody else writes the table.
 * Accepting again refreshes the row.
 */
export async function recordAcceptedVersion(userId: string, version: string): Promise<void> {
  const { error } = await createServiceClient()
    .from("legal_acceptances")
    .upsert(
      { user_id: userId, version, accepted_at: new Date().toISOString() },
      { onConflict: "user_id" },
    );
  if (error) throw new Error(error.message);
}
