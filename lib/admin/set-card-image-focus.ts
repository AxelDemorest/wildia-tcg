import { z } from "zod";
import type { StaffSession, TeamRole } from "@/lib/auth/staff-session";

/** The only rôle d’équipe that places the focal point of a card illustration. */
export const CARD_FOCUS_ROLE: TeamRole = "super_admin";

const inputSchema = z.object({
  cardId: z.string().uuid(),
  x: z.number().min(0).max(100),
  y: z.number().min(0).max(100),
});

export type SetCardImageFocusError = "forbidden" | "invalid" | "failed";

export type SetCardImageFocusResult = { ok: true } | { ok: false; error: SetCardImageFocusError };

export type SetCardImageFocusDeps = {
  /** Read again by the action: a server action is reachable by a plain POST. */
  getSession: () => Promise<StaffSession | null>;
  /** Returns the slug of the card; throws when the write fails, after logging it. */
  writeFocus: (cardId: string, x: number, y: number) => Promise<string>;
  /** Drops the cached pages of the card, given its slug, after a successful write. */
  refreshCardPages: (slug: string) => void;
};

/**
 * Saves the focal point of one card illustration, for a super administrateur only. Dependencies
 * are injected so it runs without Next nor Supabase. The browser sends the card and the point;
 * the rôle d’équipe comes from the session.
 */
export async function runSetCardImageFocus(
  input: { cardId: unknown; x: unknown; y: unknown },
  deps: SetCardImageFocusDeps,
): Promise<SetCardImageFocusResult> {
  const session = await deps.getSession();
  if (session?.role !== CARD_FOCUS_ROLE) return { ok: false, error: "forbidden" };

  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };

  let slug: string;
  try {
    slug = await deps.writeFocus(parsed.data.cardId, parsed.data.x, parsed.data.y);
  } catch {
    return { ok: false, error: "failed" };
  }

  deps.refreshCardPages(slug);
  return { ok: true };
}
