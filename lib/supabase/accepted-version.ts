import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * The version (`YYYY-MM-DD`) `userId` accepted, or `null` when none is recorded. Reads with the
 * caller's session: RLS only shows an account its own row. A failed read throws.
 */
export async function readAcceptedVersion(
  client: SupabaseClient,
  userId: string,
): Promise<string | null> {
  const { data, error } = await client
    .from("legal_acceptances")
    .select("version")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data?.version ?? null;
}
