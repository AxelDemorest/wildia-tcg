import "server-only";

import sharp from "sharp";
import { CARD_ART_WEBP_MAX_WIDTH, CARD_ART_WEBP_QUALITY } from "@/lib/cards/card-art-file";

/**
 * Turns an uploaded photo into the same WebP the import pipeline stores: rotated from EXIF, at
 * most 1280 px wide, quality 82. Throws when the bytes are not a readable image.
 */
export async function encodeCardArtWebp(bytes: Uint8Array): Promise<Buffer> {
  return sharp(bytes)
    .rotate()
    .resize({ width: CARD_ART_WEBP_MAX_WIDTH, withoutEnlargement: true })
    .webp({ quality: CARD_ART_WEBP_QUALITY, effort: 4 })
    .toBuffer();
}
