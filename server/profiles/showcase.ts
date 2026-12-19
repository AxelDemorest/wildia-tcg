import "server-only";

import {
  FEATURED_SHOWCASE_SLOT,
  saveShowcaseSlots,
  type ShowcaseSlot,
  type ShowcaseSlotSelection,
} from "@/lib/profiles/showcase";
import { createClient } from "@/lib/supabase/server";

export async function listShowcaseSlots(profileId: string): Promise<ShowcaseSlot[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profile_showcase_slots")
    .select("slot, card_id")
    .eq("profile_id", profileId)
    .order("slot");

  if (error) throw new Error(error.message);
  return (data ?? []) as ShowcaseSlot[];
}

export async function getFeaturedShowcaseCardId(profileId: string): Promise<string | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profile_showcase_slots")
    .select("card_id")
    .eq("profile_id", profileId)
    .eq("slot", FEATURED_SHOWCASE_SLOT)
    .maybeSingle();

  if (error) throw new Error(error.message);
  return data?.card_id ?? null;
}

export async function setShowcaseSlots(
  profileId: string,
  slots: ShowcaseSlotSelection,
): Promise<void> {
  const supabase = await createClient();
  await saveShowcaseSlots(profileId, slots, supabase.from("profile_showcase_slots"));
}
