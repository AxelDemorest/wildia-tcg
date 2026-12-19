export type ProfileHubView = "profile" | "private" | "not_found";

export type ProfileAccessRow = {
  id: string;
  is_public: boolean;
  is_super_admin: boolean;
};

/**
 * What a player page shows. `row` is the account read without RLS, so a private profile is told
 * apart from an identifier that does not exist; the owner always sees their own profile.
 * Super administrateur profiles are invisible (404) to everyone else, team members included
 * (hotfix 20261219160000): the admin area reads accounts with the service role.
 */
export function profileHubView({
  viewerId,
  profileId,
  row,
}: {
  viewerId: string | null;
  profileId: string;
  row: ProfileAccessRow | null;
}): ProfileHubView {
  if (!row) return "not_found";
  if (viewerId === profileId) return "profile";
  if (row.is_super_admin) return "not_found";
  if (row.is_public) return "profile";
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
  readRow: () => Promise<ProfileAccessRow | null>;
}): Promise<ProfileHubView> {
  const row = await readRow().catch(() => null);
  return profileHubView({ viewerId, profileId, row });
}
