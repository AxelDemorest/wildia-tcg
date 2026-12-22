"use server";

import { revalidatePath } from "next/cache";
import { knownLocaleOrDefault } from "@/lib/auth/return-to";
import { getUser } from "@/server/auth/require-user";
import { writeOwnPalierTag } from "@/server/paliers/queries";

export type PalierTagActionState = {
  ok: boolean;
  message?: "invalid" | "failed";
};

export async function savePalierTag(
  _prev: PalierTagActionState,
  formData: FormData,
): Promise<PalierTagActionState> {
  const user = await getUser();
  if (!user) return { ok: false, message: "failed" };

  const locale = knownLocaleOrDefault(String(formData.get("locale") ?? ""));
  const raw = formData.get("palierId");

  const palierId =
    raw === "" || raw === null
      ? null
      : typeof raw === "string" && /^\d+$/.test(raw)
        ? Number(raw)
        : NaN;
  if (Number.isNaN(palierId)) return { ok: false, message: "invalid" };

  try {
    await writeOwnPalierTag(user.id, palierId);
  } catch {
    return { ok: false, message: "failed" };
  }

  revalidatePath(`/${locale}`, "layout");
  return { ok: true };
}
