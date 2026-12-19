"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  isDisplayNameCleared,
  isReservedDisplayName,
  parseProfileForm,
} from "@/lib/profiles/profile-form";
import { runProfileUpdate } from "@/lib/profiles/run-profile-update";
import { getUser } from "@/server/auth/require-user";
import { getOwnProfile } from "@/server/profiles/queries";
import { updateUserProfile } from "@/server/profiles/update-profile";

export type ProfileActionState = {
  ok: boolean;
  message?:
    | "invalid"
    | "display_name_taken"
    | "display_name_reserved"
    | "display_name_required"
    | "showcase_not_owned"
    | "showcase_failed"
    | "failed";
};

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

  return runProfileUpdate({
    updateProfile: () => updateUserProfile(user.id, input),
    // The header, the pseudo banner and the player pages all show the display name.
    revalidate: () => revalidatePath(`/${locale}`, "layout"),
  });
}

export type BannerActionState = {
  ok: boolean;
  message?: "invalid" | "too_large" | "invalid_type" | "failed";
};

/** Banner uploads are paused: the form is gone and existing banners are not shown. */
export async function saveProfileBanner(): Promise<BannerActionState> {
  return { ok: false, message: "failed" };
}
