import { z } from "zod";
import type { StaffSession, TeamRole } from "@/lib/auth/staff-session";

/** Same rôle d’équipe as the illustrations page. */
export const CARD_RENAME_ROLE: TeamRole = "super_admin";

/** Longest display name a card translation may hold, in code points. */
export const CARD_NAME_MAX_LENGTH = 120;

const cardIdSchema = z.guid();

export type RenameCardError = "forbidden" | "invalid" | "failed";

export type RenameCardResult = { ok: true } | { ok: false; error: RenameCardError };

export type CardNames = { nameFr: string; nameEn: string };

export type RenameCardDeps = {
  getSession: () => Promise<StaffSession | null>;
  /** Reads the slug of the card, before anything is written. */
  readSlug: (cardId: string) => Promise<string>;
  writeNames: (cardId: string, names: CardNames) => Promise<void>;
  /** Drops the cached pages of the card, given its slug. */
  refreshCardPages: (slug: string) => void;
};

function parseName(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const name = value.trim();
  if (name === "") return null;
  if (Array.from(name).length > CARD_NAME_MAX_LENGTH) return null;
  return name;
}

/**
 * Renames a card in French and in English, for a super administrateur only. The browser sends the
 * card and the two names; the rôle d’équipe comes from the session.
 */
export async function runRenameCard(
  input: { cardId: unknown; nameFr: unknown; nameEn: unknown },
  deps: RenameCardDeps,
): Promise<RenameCardResult> {
  const session = await deps.getSession();
  if (session?.role !== CARD_RENAME_ROLE) return { ok: false, error: "forbidden" };

  const cardId = cardIdSchema.safeParse(input.cardId);
  const nameFr = parseName(input.nameFr);
  const nameEn = parseName(input.nameEn);
  if (!cardId.success || nameFr === null || nameEn === null) {
    return { ok: false, error: "invalid" };
  }

  let slug: string;
  try {
    slug = await deps.readSlug(cardId.data);
    await deps.writeNames(cardId.data, { nameFr, nameEn });
  } catch {
    return { ok: false, error: "failed" };
  }

  deps.refreshCardPages(slug);
  return { ok: true };
}
