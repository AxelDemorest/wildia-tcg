"use server";

import { routing } from "@/i18n/routing";
import {
  CARD_IMAGE_REPLACE_ROLE,
  runReplaceCardImage,
  type CardArtUpload,
  type ReplaceCardImageResult,
} from "@/lib/admin/replace-card-image";
import { getStaffSession } from "@/server/auth/require-staff";
import { replaceCardImage } from "@/server/cards/replace-image";
import { refreshCardPages } from "@/server/cards/refresh-card-pages";

async function uploadFromForm(formData: FormData): Promise<CardArtUpload | null> {
  const value = formData.get("file");
  if (!(value instanceof File) || value.size === 0) return null;
  const bytes = new Uint8Array(await value.arrayBuffer());
  return { type: value.type, size: value.size, bytes };
}

/** Replaces a card illustration from the illustrations page. The session is read again. */
export async function replaceCardImageAction(formData: FormData): Promise<ReplaceCardImageResult> {
  return runReplaceCardImage(
    { cardId: formData.get("cardId"), file: await uploadFromForm(formData) },
    {
      getSession: () => getStaffSession(routing.defaultLocale, CARD_IMAGE_REPLACE_ROLE),
      replaceImage: replaceCardImage,
      refreshCardPages,
    },
  );
}
