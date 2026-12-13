"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  isDisplayNameCleared,
  isReservedDisplayName,
  parseProfileForm,
} from "@/lib/profiles/profile-form";
import { getUser, requireUser } from "@/server/auth/require-user";
import { getOwnProfile } from "@/server/profiles/queries";
import { updateUserProfile } from "@/server/profiles/update-profile";
import { uploadProfileBanner } from "@/server/profiles/upload-banner";

export type ProfileActionState = {
  ok: boolean;
  message?:
    | "invalid"
    | "display_name_taken"
    | "display_name_reserved"
    | "display_name_required"
    | "showcase_not_owned"
    | "failed";
};

function revalidatePlayerProfile(locale: string, userId: string) {
  revalidatePath(`/${locale}/players/${userId}`);
  revalidatePath(`/${locale}/players/${userId}/collection`);
  revalidatePath(`/${locale}/players/${userId}/showcase`);
  revalidatePath(`/${locale}/players/${userId}/settings`);
}

export async function saveProfileSettings(
  _prev: ProfileActionState,
  formData: FormData,
): Promise<ProfileActionState> {
  const user = await getUser();
  if (!user) {
    return { ok: false, message: "failed" };
  }

  const localeField = z.string().safeParse(formData.get("locale"));
  const input = parseProfileForm(formData);
  if (isReservedDisplayName(String(formData.get("displayName") ?? ""))) {
    return { ok: false, message: "display_name_reserved" };
  }
  if (!localeField.success || !input) {
    return { ok: false, message: "invalid" };
  }
  const profile = await getOwnProfile(user.id);
  if (isDisplayNameCleared(input.displayName, profile?.display_name)) {
    return { ok: false, message: "display_name_required" };
  }
  const locale = localeField.data;

  try {
    await updateUserProfile(user.id, input);
    // The header, the pseudo banner and the player pages all show the display name.
    revalidatePath(`/${locale}`, "layout");
    return { ok: true };
  } catch (e) {
    if (
      e instanceof Error &&
      (e.message === "showcase_not_owned" ||
        e.message === "display_name_taken" ||
        e.message === "display_name_required")
    ) {
      return { ok: false, message: e.message };
    }
    return { ok: false, message: "failed" };
  }
}

export type BannerActionState = {
  ok: boolean;
  message?: "invalid" | "too_large" | "invalid_type" | "failed";
};

export async function saveProfileBanner(
  _prev: BannerActionState,
  formData: FormData,
): Promise<BannerActionState> {
  const parsed = z.object({ locale: z.string() }).safeParse({
    locale: formData.get("locale"),
  });
  if (!parsed.success) {
    return { ok: false, message: "invalid" };
  }

  const user = await requireUser(parsed.data.locale, `/${parsed.data.locale}`);
  const file = formData.get("banner");
  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, message: "invalid" };
  }

  try {
    await uploadProfileBanner(user.id, file);
    revalidatePlayerProfile(parsed.data.locale, user.id);
    return { ok: true };
  } catch (e) {
    if (e instanceof Error) {
      if (e.message === "too_large" || e.message === "invalid_type") {
        return { ok: false, message: e.message };
      }
    }
    return { ok: false, message: "failed" };
  }
}