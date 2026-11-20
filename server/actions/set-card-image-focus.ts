"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { setCardImageFocus } from "@/server/cards/set-image-focus";

const schema = z.object({
  cardId: z.string().uuid(),
  x: z.number().min(0).max(100),
  y: z.number().min(0).max(100),
});

export type SetImageFocusResult = { ok: boolean; message?: "disabled" | "invalid" | "failed" };

/** Local development tool: card art focus is edited from `/dev/cards/focus` only. */
export async function setCardImageFocusAction(input: {
  cardId: string;
  x: number;
  y: number;
}): Promise<SetImageFocusResult> {
  if (process.env.NODE_ENV === "production") return { ok: false, message: "disabled" };

  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "invalid" };

  try {
    await setCardImageFocus(parsed.data.cardId, parsed.data.x, parsed.data.y);
  } catch {
    return { ok: false, message: "failed" };
  }

  revalidatePath("/", "layout");
  return { ok: true };
}
