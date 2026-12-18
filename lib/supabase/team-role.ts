import type { SupabaseClient } from "@supabase/supabase-js";
import type { TeamRole } from "@/lib/auth/staff-session";

/**
 * The rôle d’équipe of `userId`, or null when they have none. team_members grants nothing to
 * visitors nor players: `client` is the service client. A failed read throws.
 */
export async function readTeamRole(
  client: SupabaseClient,
  userId: string,
): Promise<TeamRole | null> {
  const { data, error } = await client
    .from("team_members")
    .select("role")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data as { role: TeamRole } | null)?.role ?? null;
}
