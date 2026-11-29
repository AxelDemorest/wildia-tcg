import { describe, expect, it } from "vitest";
import { isDeleteConfirmed } from "@/lib/account/delete-confirmation";

describe("isDeleteConfirmed", () => {
  it.each([
    ["fr", "  supprimer  "],
    ["fr", "SUPPRIMER"],
    ["en", "delete"],
    ["en", "DELETE"],
  ])("accepts the page locale's word, trimmed and in any case (%s, %j)", (locale, typed) => {
    expect(isDeleteConfirmed(locale, typed)).toBe(true);
  });

  it.each([
    ["fr", "DELETE"],
    ["en", "SUPPRIMER"],
    ["fr", "SUPPRIMEZ"],
    ["en", "DELET"],
    ["fr", ""],
  ])("refuses another word (%s, %j)", (locale, typed) => {
    expect(isDeleteConfirmed(locale, typed)).toBe(false);
  });

  it.each([
    ["fr", null],
    ["en", null],
  ])("refuses a missing value (%s, %j)", (locale, typed) => {
    expect(isDeleteConfirmed(locale, typed)).toBe(false);
  });
});

describe("isDeleteConfirmed, unknown locale", () => {
  it("falls back to the default locale's word", () => {
    expect(isDeleteConfirmed("//evil.com", "SUPPRIMER")).toBe(true);
    expect(isDeleteConfirmed("//evil.com", "DELETE")).toBe(false);
  });
});
