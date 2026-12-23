"use server";

import { refresh } from "next/cache";
import { routing } from "@/i18n/routing";
import {
  CARD_WIKIMEDIA_CREDIT_ROLE,
  runSetCardWikimediaCredit,
  type SetCardWikimediaCreditResult,
} from "@/lib/admin/set-card-wikimedia-credit";
import { getStaffSession } from "@/server/auth/require-staff";
import { setCardWikimediaCredit } from "@/server/cards/set-wikimedia-credit";

/** Saves the Wikimedia Commons credit of a card from the illustrations page. */
export async function setCardWikimediaCreditAction(input: {
  cardId: string;
  fromWikimedia: boolean;
  author: string;
  sourceUrl: string;
}): Promise<SetCardWikimediaCreditResult> {
  return runSetCardWikimediaCredit(input, {
    getSession: () => getStaffSession(routing.defaultLocale, CARD_WIKIMEDIA_CREDIT_ROLE),
    writeCredit: setCardWikimediaCredit,
    refresh,
  });
}