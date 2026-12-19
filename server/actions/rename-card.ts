"use server";

import { refresh } from "next/cache";
import { routing } from "@/i18n/routing";
import { CARD_RENAME_ROLE, runRenameCard, type RenameCardResult } from "@/lib/admin/rename-card";
import { getStaffSession } from "@/server/auth/require-staff";
import { renameCard } from "@/server/cards/rename";

/** Renames a card from the illustrations page. The session is read again: an action is a POST. */
export async function renameCardAction(input: {
  cardId: string;
  nameFr: string;
  nameEn: string;
}): Promise<RenameCardResult> {
  return runRenameCard(input, {
    getSession: () => getStaffSession(routing.defaultLocale, CARD_RENAME_ROLE),
    writeNames: renameCard,
    refresh,
  });
}
