export type ProfileHubView = "profile" | "private" | "not_found";

/**
 * What a player page shows. `row` is the account read without RLS, so a private profile is told
 * apart from an identifier that does not exist; the owner always sees their own profile.
 */
export function profileHubView({
  viewerId,
  profileId,
  row,
}: {
  viewerId: string | null;
  profileId: string;
  row: { id: string; is_public: boolean } | null;
}): ProfileHubView {
  if (!row) return "not_found";
  if (viewerId === profileId || row.is_public) return "profile";
  return "private";
}

/** profileHubView on the row read by `readRow`; a failed read answers like an unknown account (404), as before. */
export async function resolveProfileHubView({
  viewerId,
  profileId,
  readRow,
}: {
  viewerId: string | null;
  profileId: string;
  readRow: () => Promise<{ id: string; is_public: boolean } | null>;
}): Promise<ProfileHubView> {
  const row = await readRow().catch(() => null);
  return profileHubView({ viewerId, profileId, row });
}
