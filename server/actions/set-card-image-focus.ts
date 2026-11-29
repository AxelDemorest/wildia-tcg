"use server";

import { revalidatePath } from "next/cache";
import { routing } from "@/i18n/routing";
import {
  CARD_FOCUS_ROLE,
  runSetCardImageFocus,
  type SetCardImageFocusResult,
} from "@/lib/admin/set-card-image-focus";
import { setCardImageFocus } from "@/server/cards/set-image-focus";
import { getStaffSession } from "@/server/auth/require-staff";

/**
 * Saves the focal point of one illustration from the admin page. The session is read again here:
 * a server action is reachable by a plain POST, and the page's guard does not cover it.
 */
export async function setCardImageFocusAction(input: {
  cardId: string;
  x: number;
  y: number;
}): Promise<SetCardImageFocusResult> {
  return runSetCardImageFocus(input, {
    getSession: () => getStaffSession(routing.defaultLocale, CARD_FOCUS_ROLE),
    writeFocus: setCardImageFocus,
    refresh: () => revalidatePath("/", "layout"),
  });
}
