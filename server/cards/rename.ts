import "server-only";

import type { CardNames } from "@/lib/admin/rename-card";
import { createServiceClient } from "@/lib/supabase/admin";

async function writeLocaleName(
  supabase: ReturnType<typeof createServiceClient>,
  cardId: string,
  locale: "fr" | "en",
  name: string,
): Promise<void> {
  const updated = await supabase
    .from("card_translations")
    .update({ name, updated_at: new Date().toISOString() })
    .eq("card_id", cardId)
    .eq("locale", locale)
    .select("id");

  if (updated.error) {
    console.error(`Card rename: update failed for ${cardId} (${locale}).`, updated.error);
    throw new Error(updated.error.message);
  }
  if ((updated.data?.length ?? 0) > 0) return;

  const inserted = await supabase.from("card_translations").insert({
    card_id: cardId,
    locale,
    name,
    description: "",
  });
  if (inserted.error) {
    console.error(`Card rename: insert failed for ${cardId} (${locale}).`, inserted.error);
    throw new Error(inserted.error.message);
  }
}

/** Reads the slug of a card. */
export async function readCardSlug(cardId: string): Promise<string> {
  const supabase = createServiceClient();
  const { data, error } = await supabase.from("cards").select("slug").eq("id", cardId).single();
  if (error) {
    console.error(`Card rename: reading the slug of ${cardId} failed.`, error);
    throw new Error(error.message);
  }
  return data.slug;
}

/** Writes the French and English display names of a card. */
export async function renameCard(cardId: string, names: CardNames): Promise<void> {
  const supabase = createServiceClient();
  await writeLocaleName(supabase, cardId, "fr", names.nameFr);
  await writeLocaleName(supabase, cardId, "en", names.nameEn);
}
