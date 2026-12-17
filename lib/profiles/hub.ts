export const PLAYER_ID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export type ProfileHubTab = "collection" | "showcase" | "stats" | "referral" | "settings";

export const PROFILE_HUB_TABS: readonly ProfileHubTab[] = [
  "collection",
  "showcase",
  "stats",
  "referral",
  "settings",
] as const;

/** Tabs only the holder of the profile sees and can open. */
export const OWNER_ONLY_HUB_TABS: readonly ProfileHubTab[] = ["referral", "settings"] as const;

export function profileHubPath(profileId: string, tab: ProfileHubTab): string {
  return `/players/${profileId}/${tab}`;
}
