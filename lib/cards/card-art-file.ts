/** Same limit as the card-art bucket (file_size_limit): the stored WebP, not the upload. */
export const CARD_ART_MAX_BYTES = 5 * 1024 * 1024;

/**
 * Largest original the illustrations page accepts. The server converts it to WebP afterwards;
 * Pixabay originals are often heavier than the bucket's 5 MB.
 */
export const CARD_ART_UPLOAD_MAX_BYTES = 20 * 1024 * 1024;

/** Matches card display width; avoids shipping full originals to Storage. */
export const CARD_ART_WEBP_MAX_WIDTH = 1280;
export const CARD_ART_WEBP_QUALITY = 82;

const ACCEPTED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export type CardArtFileCheck =
  { ok: true } | { ok: false; error: "invalid_type" | "too_large" | "empty" };

/** Accepts a JPEG, PNG or WebP image of at most CARD_ART_UPLOAD_MAX_BYTES. */
export function checkCardArtFile(file: { type: string; size: number }): CardArtFileCheck {
  if (file.size <= 0) return { ok: false, error: "empty" };
  if (!ACCEPTED_TYPES.has(file.type)) return { ok: false, error: "invalid_type" };
  if (file.size > CARD_ART_UPLOAD_MAX_BYTES) return { ok: false, error: "too_large" };
  return { ok: true };
}

/** True when the converted WebP fits in the card-art bucket. */
export function cardArtWebpFitsBucket(byteLength: number): boolean {
  return byteLength > 0 && byteLength <= CARD_ART_MAX_BYTES;
}

/** Storage object of a card illustration: `cards/<slug>.webp` or a later replacement. */
export function isSafeCardArtStoragePath(path: string): boolean {
  return /^cards\/[a-zA-Z0-9._-]+\.webp$/.test(path);
}

/** New object path for a replacement, so the public URL changes and caches drop the old file. */
export function replacementCardArtPath(slug: string, version: string): string | null {
  if (!/^[a-z0-9-]+$/.test(slug) || !/^[a-z0-9]+$/.test(version)) return null;
  return `cards/${slug}-${version}.webp`;
}
