import { describe, expect, it } from "vitest";
import { formatShare } from "@/lib/admin/booster-shares";
import { formatChance } from "@/lib/legal/chance-format";

// ICU picks the space before « % » in French (U+00A0 or U+202F depending on the CLDR version),
// so every comparison replaces both no-break spaces by a plain space first.
function normalise(text: string): string {
  return text.replace(/[  ]/g, " ");
}

// The public page never shows « 0 % » for a chance that exists: under 0.05 % it says « < 0,1 % ».
// Same signature as formatShare: `part` out of `total`, written for the locale.
describe("formatChance", () => {
  it("writes a positive share under 0.05 % as « < 0,1 % » in French", () => {
    expect(normalise(formatChance(1, 5000, "fr"))).toBe("< 0,1 %");
    expect(normalise(formatChance(1, 100_000, "fr"))).toBe("< 0,1 %");
  });

  it('writes a positive share under 0.05 % as "< 0.1%" in English', () => {
    expect(normalise(formatChance(1, 5000, "en"))).toBe("< 0.1%");
  });

  it("writes only a real zero as « 0 % »", () => {
    expect(normalise(formatChance(0, 100, "fr"))).toBe("0 %");
    expect(normalise(formatChance(0, 100, "en"))).toBe("0%");
  });

  it("writes a total of 0 like formatShare", () => {
    expect(normalise(formatChance(0, 0, "fr"))).toBe(normalise(formatShare(0, 0, "fr")));
  });

  it.each([
    [5, 10_000, "fr"],
    [1, 1000, "fr"],
    [1, 3, "fr"],
    [1, 2, "en"],
    [5, 10_000, "en"],
  ] as const)(
    "keeps formatShare's rounding from 0.05 % up (%s of %s, %s)",
    (part, total, locale) => {
      expect(normalise(formatChance(part, total, locale))).toBe(
        normalise(formatShare(part, total, locale)),
      );
    },
  );

  it("writes just under 0.05 % as « < 0,1 % » and exactly 0.05 % as « 0,1 % »", () => {
    expect(normalise(formatChance(499, 1_000_000, "fr"))).toBe("< 0,1 %");
    expect(normalise(formatChance(500, 1_000_000, "fr"))).toBe("0,1 %");
  });

  it("writes a booster at exactly 0.05 % like formatShare and a booster at 0.025 % as « < 0,1 % »", () => {
    expect(normalise(formatChance(1, 2000, "fr"))).toBe(normalise(formatShare(1, 2000, "fr")));
    expect(normalise(formatChance(1, 4000, "fr"))).toBe("< 0,1 %");
  });
});
