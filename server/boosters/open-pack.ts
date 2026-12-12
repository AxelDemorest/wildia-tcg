import "server-only";

import { openShopSlotRpcArgs } from "@/lib/boosters/open-shop-slot";
import { parseOpenBoosterResult, type OpenBoosterResult } from "@/lib/boosters/open-result";
import type { SalonLocale } from "@/lib/chat/salon";
import { createClient } from "@/lib/supabase/server";

export type { DrawnCard, OpenBoosterResult } from "@/lib/boosters/open-result";

/** Opens an emplacement of the signed-in player's offre boutique for the given window. */
export async function openBoosterShopSlot(
  windowIndex: number,
  slotIndex: number,
  locale: SalonLocale,
): Promise<OpenBoosterResult> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(
    "open_booster_shop_slot",
    openShopSlotRpcArgs(windowIndex, slotIndex, locale),
  );

  if (error) throw new Error(error.message);

  return parseOpenBoosterResult(data);
}
