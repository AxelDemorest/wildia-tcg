import { describe, expect, it } from "vitest";
import {
  CARD_ART_MAX_BYTES,
  CARD_ART_UPLOAD_MAX_BYTES,
  cardArtWebpFitsBucket,
  checkCardArtFile,
  isSafeCardArtStoragePath,
  replacementCardArtPath,
} from "@/lib/cards/card-art-file";

describe("checkCardArtFile", () => {
  it.each(["image/jpeg", "image/png", "image/webp"])("accepts %s within the size limit", (type) => {
    expect(checkCardArtFile({ type, size: 1024 })).toEqual({ ok: true });
  });

  it("refuses an empty file, another type, and a file over the bucket limit", () => {
    expect(checkCardArtFile({ type: "image/webp", size: 0 })).toEqual({
      ok: false,
      error: "empty",
    });
    expect(checkCardArtFile({ type: "image/gif", size: 1024 })).toEqual({
      ok: false,
      error: "invalid_type",
    });
    expect(checkCardArtFile({ type: "image/jpeg", size: CARD_ART_MAX_BYTES + 1 })).toEqual({
      ok: true,
    });
    expect(checkCardArtFile({ type: "image/jpeg", size: CARD_ART_UPLOAD_MAX_BYTES + 1 })).toEqual({
      ok: false,
      error: "too_large",
    });
  });
});

describe("cardArtWebpFitsBucket", () => {
  it("accepts a WebP within the bucket limit and refuses an empty or oversized one", () => {
    expect(cardArtWebpFitsBucket(CARD_ART_MAX_BYTES)).toBe(true);
    expect(cardArtWebpFitsBucket(0)).toBe(false);
    expect(cardArtWebpFitsBucket(CARD_ART_MAX_BYTES + 1)).toBe(false);
  });
});

describe("card art storage paths", () => {
  it("accepts the catalogue's object names and refuses a path that walks out of cards/", () => {
    expect(isSafeCardArtStoragePath("cards/lynx-lynx.webp")).toBe(true);
    expect(isSafeCardArtStoragePath("cards/lynx-lynx-ab12cd34.webp")).toBe(true);
    expect(isSafeCardArtStoragePath("cards/../secret.webp")).toBe(false);
    expect(isSafeCardArtStoragePath("other/lynx.webp")).toBe(false);
  });

  it("builds a replacement path from a safe slug and version", () => {
    expect(replacementCardArtPath("lynx-lynx", "ab12cd34")).toBe("cards/lynx-lynx-ab12cd34.webp");
    expect(replacementCardArtPath("../x", "ab12cd34")).toBeNull();
  });
});
