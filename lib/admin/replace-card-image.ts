import { z } from "zod";
import { checkCardArtFile } from "@/lib/cards/card-art-file";
import type { StaffSession, TeamRole } from "@/lib/auth/staff-session";

/** Same rôle d’équipe as the illustrations page. */
export const CARD_IMAGE_REPLACE_ROLE: TeamRole = "super_admin";

const cardIdSchema = z.guid();

export type ReplaceCardImageError =
  "forbidden" | "invalid" | "invalid_type" | "too_large" | "empty" | "failed";

export type ReplaceCardImageResult = { ok: true } | { ok: false; error: ReplaceCardImageError };

export type CardArtUpload = {
  type: string;
  size: number;
  bytes: Uint8Array;
};

export type ReplaceCardImageDeps = {
  getSession: () => Promise<StaffSession | null>;
  /**
   * Converts to WebP, stores the new file, points the card at it, then deletes the previous
   * object. Returns the slug of the card.
   */
  replaceImage: (cardId: string, file: CardArtUpload) => Promise<string>;
  /** Drops the cached pages of the card, given its slug. */
  refreshCardPages: (slug: string) => void;
};

/**
 * Replaces a card illustration, for a super administrateur only. The browser sends the card and
 * the file; conversion, storage and deletion of the previous object stay on the server.
 */
export async function runReplaceCardImage(
  input: { cardId: unknown; file: CardArtUpload | null },
  deps: ReplaceCardImageDeps,
): Promise<ReplaceCardImageResult> {
  const session = await deps.getSession();
  if (session?.role !== CARD_IMAGE_REPLACE_ROLE) return { ok: false, error: "forbidden" };

  const cardId = cardIdSchema.safeParse(input.cardId);
  if (!cardId.success || input.file === null) return { ok: false, error: "invalid" };

  const check = checkCardArtFile(input.file);
  if (!check.ok) return { ok: false, error: check.error };
  if (input.file.bytes.byteLength !== input.file.size) return { ok: false, error: "invalid" };

  let slug: string;
  try {
    slug = await deps.replaceImage(cardId.data, input.file);
  } catch {
    return { ok: false, error: "failed" };
  }

  deps.refreshCardPages(slug);
  return { ok: true };
}
