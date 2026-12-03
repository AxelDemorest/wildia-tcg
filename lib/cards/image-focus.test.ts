import { describe, expect, it } from "vitest";
import { clampFocus, DEFAULT_IMAGE_FOCUS, objectPositionFromFocus } from "@/lib/cards/image-focus";

describe("image focus", () => {
  it("clamps to the photo and rounds to two decimals", () => {
    expect(clampFocus(-10)).toBe(0);
    expect(clampFocus(140)).toBe(100);
    expect(clampFocus(33.3333)).toBe(33.33);
  });

  it("falls back to the centre on invalid input", () => {
    expect(clampFocus(Number.NaN)).toBe(DEFAULT_IMAGE_FOCUS);
  });

  it("builds an object-position", () => {
    expect(objectPositionFromFocus(20, 35.5)).toBe("20% 35.5%");
  });
});
