import "server-only";

import { createServiceClient } from "@/lib/supabase/admin";
import { clampFocus } from "@/lib/cards/image-focus";

/** Saves the focal point of a card and returns its slug. */
export async function setCardImageFocus(cardId: string, x: number, y: number): Promise<string> {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from("cards")
    .update({
      image_focus_x: clampFocus(x),
      image_focus_y: clampFocus(y),
      updated_at: new Date().toISOString(),
    })
    .eq("id", cardId)
    .select("slug")
    .single();

  if (error) {
    console.error(`Card image focus: update failed for ${cardId}.`, error);
    throw new Error(error.message);
  }
  return data.slug;
}
