import { afterEach, describe, expect, it } from "vitest";
import { formatEffectiveDate } from "@/lib/legal/effective-date";

const originalTz = process.env.TZ;
afterEach(() => {
  if (originalTz === undefined) delete process.env.TZ;
  else process.env.TZ = originalTz;
});

// ICU may use no-break spaces: same text for the reader.
const plain = (text: string) => text.replace(/[  ]/g, " ");

describe("effective date of 2026-12-01", () => {
  it.each([
    ["America/Los_Angeles", "UTC zone of the formatter"],
    ["Pacific/Kiritimati", "Z suffix of the parsed date"],
  ])("is written 1 décembre 2026 in French under %s (%s)", (tz) => {
    process.env.TZ = tz;
    expect(plain(formatEffectiveDate("2026-12-01", "fr"))).toBe("1 décembre 2026");
  });

  it("is written December 1, 2026 in English under UTC (locale argument)", () => {
    process.env.TZ = "UTC";
    expect(plain(formatEffectiveDate("2026-12-01", "en"))).toBe("December 1, 2026");
  });
});
