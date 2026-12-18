import { describe, expect, it } from "vitest";
import { normalizeReferralCode, REFERRAL_CODE_MAX_LENGTH } from "@/lib/referrals/referral-code";

// The contract under test:
//   normalizeReferralCode(value: unknown): string | null
//     the code a visitor typed, trimmed and upper-cased; `null` when there is no code to use
//     (not a string, empty, blank, or longer than REFERRAL_CODE_MAX_LENGTH once trimmed).
//     No other rule: whether the code exists is the database's business.

describe("normalizeReferralCode", () => {
  it("states a maximum of 8 characters, the length of a Code de parrainage", () => {
    expect(REFERRAL_CODE_MAX_LENGTH).toBe(8);
  });

  it.each([
    ["trims the spaces around", "  ABCD2345 ", "ABCD2345"],
    ["folds the case", "abcd2345", "ABCD2345"],
    ["trims and folds the case together", "  abcd2345 ", "ABCD2345"],
    ["keeps a code of exactly the maximum length", "ABCDEFGH", "ABCDEFGH"],
    ["keeps a shorter code, no format rule beyond the length", "ab2", "AB2"],
    ["measures the length once trimmed", "  ABCDEFGH  ", "ABCDEFGH"],
  ])("%s", (_label, value, expected) => {
    expect(normalizeReferralCode(value)).toBe(expected);
  });

  it.each([
    ["an empty string", ""],
    ["a blank string", "   "],
    ["a missing value", undefined],
    ["null", null],
    ["a number", 12345678],
    ["an object", {}],
    ["a code longer than the maximum", "ABCDEFGHI"],
    ["a lower-case code longer than the maximum", "abcdefghi"],
  ])("gives null for %s", (_label, value) => {
    expect(normalizeReferralCode(value)).toBeNull();
  });
});
