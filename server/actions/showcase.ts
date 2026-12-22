"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  SHOWCASE_SLOT_MAX,
  SHOWCASE_SLOT_MIN,
  assignShowcaseCard,
  showcaseSlotsFromRows,
} from "@/lib/profiles/showcase";
import { getUser } from "@/server/auth/require-user";
import { listShowcaseSlots, setShowcaseSlots } from "@/server/profiles/showcase";
import { createClient } from "@/lib/supabase/server";

export type ShowcaseSlotActionState =
  | { ok: true }
  | { ok: false; message: "invalid" | "showcase_not_owned" | "showcase_failed" | "failed" };

const inputSchema = z.object({
  locale: z.string().min(1),
  slot: z.number().int().min(SHOWCASE_SLOT_MIN).max(SHOWCASE_SLOT_MAX),
  cardId: z.string().uuid().nullable(),
});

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

/** Places or clears one showcase slot. A card already shown elsewhere swaps with this slot. */
export async function saveShowcaseSlot(input: {
  locale: string;
  slot: number;
  cardId: string | null;
}): Promise<ShowcaseSlotActionState> {
  const user = await getUser();
  if (!user) return { ok: false, message: "failed" };

  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "invalid" };

  const { locale, slot, cardId } = parsed.data;

  try {
    if (cardId && !(await userOwnsCard(user.id, cardId))) {
      return { ok: false, message: "showcase_not_owned" };
    }

    const current = showcaseSlotsFromRows(await listShowcaseSlots(user.id));
    await setShowcaseSlots(user.id, assignShowcaseCard(current, slot, cardId));
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    if (code === "showcase_failed") return { ok: false, message: "showcase_failed" };
    return { ok: false, message: "failed" };
  }

  revalidatePath(`/${locale}/players/${user.id}/showcase`);
  revalidatePath(`/${locale}/players/${user.id}/settings`);
  revalidatePath(`/${locale}/players/${user.id}`);
  return { ok: true };
}
