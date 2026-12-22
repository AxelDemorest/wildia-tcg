import { z } from "zod";
import type { StaffSession, TeamRole } from "@/lib/auth/staff-session";
import { parseCardImageAuthor, parseCardImageSourceUrl } from "@/lib/cards/wikimedia-credit";

/** Same rôle d’équipe as the illustrations page. */
export const CARD_WIKIMEDIA_CREDIT_ROLE: TeamRole = "super_admin";

const cardIdSchema = z.guid();

export type SetCardWikimediaCreditError = "forbidden" | "invalid" | "failed";

export type SetCardWikimediaCreditResult =
  | { ok: true }
  | { ok: false; error: SetCardWikimediaCreditError };

export type CardWikimediaCredit = {
  fromWikimedia: boolean;
  author: string | null;
  sourceUrl: string | null;
};

export type SetCardWikimediaCreditDeps = {
  getSession: () => Promise<StaffSession | null>;
  writeCredit: (cardId: string, credit: CardWikimediaCredit) => Promise<void>;
  refresh: () => void;
};

/**
 * Records whether a card photo comes from Wikimedia Commons, for a super administrateur only.
 * A checked card needs an author and an https link to the file page; unchecked clears both.
 */
export async function runSetCardWikimediaCredit(
  input: { cardId: unknown; fromWikimedia: unknown; author: unknown; sourceUrl: unknown },
  deps: SetCardWikimediaCreditDeps,
): Promise<SetCardWikimediaCreditResult> {
  const session = await deps.getSession();
  if (session?.role !== CARD_WIKIMEDIA_CREDIT_ROLE) return { ok: false, error: "forbidden" };

  const cardId = cardIdSchema.safeParse(input.cardId);
  if (!cardId.success || typeof input.fromWikimedia !== "boolean") {
    return { ok: false, error: "invalid" };
  }

  let credit: CardWikimediaCredit;
  if (input.fromWikimedia) {
    const author = parseCardImageAuthor(input.author);
    const sourceUrl = parseCardImageSourceUrl(input.sourceUrl);
    if (author === null || sourceUrl === null) return { ok: false, error: "invalid" };
    credit = { fromWikimedia: true, author, sourceUrl };
  } else {
    credit = { fromWikimedia: false, author: null, sourceUrl: null };
  }

  try {
    await deps.writeCredit(cardId.data, credit);
  } catch {
    return { ok: false, error: "failed" };
  }

  deps.refresh();
  return { ok: true };
}