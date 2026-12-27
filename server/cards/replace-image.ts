import "server-only";

import { randomUUID } from "node:crypto";
import type { CardArtUpload } from "@/lib/admin/replace-card-image";
import {
  cardArtWebpFitsBucket,
  isSafeCardArtStoragePath,
  replacementCardArtPath,
} from "@/lib/cards/card-art-file";
import { createServiceClient } from "@/lib/supabase/admin";
import { encodeCardArtWebp } from "@/server/cards/encode-card-art";

const BUCKET = "card-art";

/**
 * Converts the upload to WebP, stores it under a new path, points the card at it, then deletes
 * the previous object. A failed conversion or upload leaves the card unchanged. Returns the slug.
 */
export async function replaceCardImage(cardId: string, file: CardArtUpload): Promise<string> {
  const supabase = createServiceClient();
  const current = await supabase
    .from("cards")
    .select("slug, image_path")
    .eq("id", cardId)
    .maybeSingle();

  if (current.error) {
    console.error(`Card image replace: reading ${cardId} failed.`, current.error);
    throw new Error(current.error.message);
  }
  if (!current.data) {
    throw new Error("unknown_card");
  }

  const version = randomUUID().replace(/-/g, "").slice(0, 8);
  const nextPath = replacementCardArtPath(current.data.slug, version);
  if (!nextPath) {
    console.error(`Card image replace: unsafe slug for ${cardId}.`);
    throw new Error("unsafe_slug");
  }

  let webp: Buffer;
  try {
    webp = await encodeCardArtWebp(file.bytes);
  } catch (error) {
    console.error(`Card image replace: WebP conversion failed for ${cardId}.`, error);
    throw error;
  }
  if (!cardArtWebpFitsBucket(webp.byteLength)) {
    console.error(`Card image replace: WebP for ${cardId} is ${webp.byteLength} bytes.`);
    throw new Error("webp_too_large");
  }

  const uploaded = await supabase.storage.from(BUCKET).upload(nextPath, webp, {
    contentType: "image/webp",
    upsert: false,
  });
  if (uploaded.error) {
    console.error(`Card image replace: upload failed for ${cardId}.`, uploaded.error);
    throw new Error(uploaded.error.message);
  }

  const updated = await supabase
    .from("cards")
    .update({ image_path: nextPath, updated_at: new Date().toISOString() })
    .eq("id", cardId);
  if (updated.error) {
    console.error(`Card image replace: path update failed for ${cardId}.`, updated.error);
    await supabase.storage.from(BUCKET).remove([nextPath]);
    throw new Error(updated.error.message);
  }

  const previous = current.data.image_path;
  if (previous && previous !== nextPath && isSafeCardArtStoragePath(previous)) {
    const removed = await supabase.storage.from(BUCKET).remove([previous]);
    if (removed.error) {
      console.error(`Card image replace: deleting ${previous} failed.`, removed.error);
    }
  }
  return current.data.slug;
}
