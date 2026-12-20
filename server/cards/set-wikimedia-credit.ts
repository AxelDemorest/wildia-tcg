import "server-only";

import type { CardWikimediaCredit } from "@/lib/admin/set-card-wikimedia-credit";
import { createServiceClient } from "@/lib/supabase/admin";

/** Writes whether the card photo is from Wikimedia Commons, and credit metadata when it is. */
export async function setCardWikimediaCredit(
  cardId: string,
  credit: CardWikimediaCredit,
): Promise<void> {
  const supabase = createServiceClient();
  const updated = await supabase
    .from("cards")
    .update({
      image_from_wikimedia: credit.fromWikimedia,
      image_author: credit.author,
      image_source_url: credit.sourceUrl,
      updated_at: new Date().toISOString(),
    })
    .eq("id", cardId);

  if (updated.error) {
    console.error(`Card Wikimedia credit: update failed for ${cardId}.`, updated.error);
    throw new Error(updated.error.message);
  }
}