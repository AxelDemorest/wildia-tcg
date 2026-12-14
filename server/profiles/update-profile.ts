import "server-only";

import { updateProfileInputSchema, type UpdateProfileInput } from "@/lib/profiles/profile-form";
import { SHOWCASE_SLOT_COUNT } from "@/lib/profiles/showcase";
import { createClient } from "@/lib/supabase/server";
import { setShowcaseSlot } from "@/server/profiles/showcase";

async function userOwnsCard(userId: string, cardId: string): Promise<boolean> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("user_cards")
    .select("quantity")
    .eq("user_id", userId)
    .eq("card_id", cardId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  return (data?.quantity ?? 0) > 0;
}

export async function updateUserProfile(userId: string, input: UpdateProfileInput): Promise<void> {
  const parsed = updateProfileInputSchema.parse(input);

  for (const cardId of parsed.showcaseSlots) {
    if (!cardId) continue;
    const owns = await userOwnsCard(userId, cardId);
    if (!owns) {
      throw new Error("showcase_not_owned");
    }
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({
      bio: parsed.bio?.trim() || null,
      is_public: parsed.isPublic,
      display_name: parsed.displayName?.trim() || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", userId);

  if (error) {
    if (error.code === "23505") throw new Error("display_name_taken");
    if (error.code === "23514" && error.message.includes("display_name_required")) {
      throw new Error("display_name_required");
    }
    throw new Error(error.message);
  }

  for (let slot = 1; slot <= SHOWCASE_SLOT_COUNT; slot++) {
    await setShowcaseSlot(userId, slot, parsed.showcaseSlots[slot - 1] ?? null);
  }
}