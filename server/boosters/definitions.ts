import "server-only";

import { boosterFromRow, type BoosterRow, type BoosterSettings } from "@/lib/admin/booster-values";
import { runLoadDrawTransparency, type DrawTransparency } from "@/lib/legal/draw-transparency";
import { createClient } from "@/lib/supabase/server";

/** Active définitions de booster in boutique order. The admin gallery reads them with the session (RLS). */
export function loadActiveBoosters(): Promise<BoosterSettings[]> {
  return readActiveBoosters();
}

/** The active définitions de booster in the boutique's order, as a visitor reads them (RLS). */
async function readActiveBoosters(): Promise<BoosterSettings[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("booster_definitions")
    .select("slug, cost_coins, slots, shop_weight, is_active, rarity_weights, rarity_max")
    .eq("is_active", true)
    .order("sort_order")
    .order("id");
  if (error) throw new Error(error.message);
  return (data as BoosterRow[]).map(boosterFromRow);
}

/** The number of emplacements boutique in each offre boutique. */
async function readSlotCount(): Promise<number> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("economy_config")
    .select("value")
    .eq("key", "booster_shop_slot_count")
    .single();
  if (error) throw new Error(error.message);
  return Number(data.value);
}

/** The values of the public "Transparence des tirages" page, read fresh at each visit. */
export function loadDrawTransparency(): Promise<DrawTransparency> {
  return runLoadDrawTransparency({
    readBoosters: readActiveBoosters,
    readSlotCount,
    logError: console.error,
  });
}
