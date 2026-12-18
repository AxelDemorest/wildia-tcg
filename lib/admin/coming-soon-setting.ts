import { writeThenRefresh } from "@/lib/admin/save-setting";
import { SETTINGS_ROLE } from "@/lib/admin/setting-values";
import type { StaffSession } from "@/lib/auth/staff-session";

/** The réglage du site the Paramètres page edits: the site_settings column, as the history names it. */
export const COMING_SOON_SETTING = "coming_soon";

export type SiteSetting = typeof COMING_SOON_SETTING;

/** One change of coming-soon mode, written with its history row. */
export type ComingSoonWrite = {
  value: boolean;
  authorId: string;
  /** On a restore, the history row whose old value is put back; else null. */
  restoredFrom: number | null;
};

export type SaveComingSoonDeps = {
  /** The staff session read again by the action itself: an action is reachable by a plain POST. */
  getSession: () => Promise<StaffSession | null>;
  /** Throws when the write fails, after logging it: nothing is changed then. */
  writeComingSoon: (write: ComingSoonWrite) => Promise<void>;
  /** Renders the page again in the action's response: the card and the history show the change. */
  refresh: () => void;
};

export type ComingSoonSaveResult =
  { ok: true } | { ok: false; error: "forbidden" | "invalid" | "failed" };

/** The mode a form sent: exactly "true" or "false", else null. */
export function parseComingSoon(raw: unknown): boolean | null {
  if (raw === "true") return true;
  if (raw === "false") return false;
  return null;
}

/**
 * Turns coming-soon mode on or off from the Paramètres page, after its confirmation dialog, for a
 * super administrateur only; dependencies are injected so it runs without Next nor Supabase. The
 * browser sends the mode wanted only: the author comes from the session, the old value is read by
 * the database.
 */
export async function runSaveComingSoon(
  { value }: { value: unknown },
  deps: SaveComingSoonDeps,
): Promise<ComingSoonSaveResult> {
  const session = await deps.getSession();
  if (session?.role !== SETTINGS_ROLE) return { ok: false, error: "forbidden" };

  const comingSoon = parseComingSoon(value);
  if (comingSoon === null) return { ok: false, error: "invalid" };

  return writeThenRefresh(
    () => deps.writeComingSoon({ value: comingSoon, authorId: session.id, restoredFrom: null }),
    deps.refresh,
  );
}
