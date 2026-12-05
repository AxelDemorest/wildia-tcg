import { describe, expect, it } from "vitest";
import { legalVersion } from "@/lib/legal/legal-version";

describe("legalVersion", () => {
  it.each([
    {
      name: "the terms date when the terms are later",
      terms: "2026-12-01",
      privacy: "2026-03-15",
      expected: "2026-12-01",
    },
    {
      name: "the privacy date when the privacy policy is later",
      terms: "2026-03-15",
      privacy: "2026-12-01",
      expected: "2026-12-01",
    },
  ])("is $name", ({ terms, privacy, expected }) => {
    expect(legalVersion({ terms, privacy })).toBe(expected);
  });
});
