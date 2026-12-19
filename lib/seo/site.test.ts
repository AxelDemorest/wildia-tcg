import { describe, expect, it } from "vitest";
import {
  clipMetaDescription,
  languageAlternates,
  localizedPath,
  PRODUCTION_SITE_URL,
  siteUrl,
} from "@/lib/seo/site";

describe("siteUrl", () => {
  it("prefers NEXT_PUBLIC_SITE_URL without a trailing slash", () => {
    expect(siteUrl({ NEXT_PUBLIC_SITE_URL: "https://example.test/" })).toBe("https://example.test");
  });

  it("uses the canonical production origin on Vercel production", () => {
    expect(siteUrl({ VERCEL_ENV: "production", VERCEL_URL: "wildia-tcg.vercel.app" })).toBe(
      PRODUCTION_SITE_URL,
    );
  });

  it("uses the preview host outside production", () => {
    expect(siteUrl({ VERCEL_ENV: "preview", VERCEL_URL: "wildia-tcg-git-seo.vercel.app" })).toBe(
      "https://wildia-tcg-git-seo.vercel.app",
    );
  });

  it("falls back to localhost", () => {
    expect(siteUrl({})).toBe("http://localhost:3000");
  });
});

describe("localizedPath", () => {
  it("keeps the locale prefix on home and nested pages", () => {
    expect(localizedPath("fr", "/")).toBe("/fr");
    expect(localizedPath("en", "/cards")).toBe("/en/cards");
    expect(localizedPath("fr", "cards/panda")).toBe("/fr/cards/panda");
  });
});

describe("languageAlternates", () => {
  it("points canonical at French and lists both languages", () => {
    expect(languageAlternates("en", "/cards", "https://www.wildiatcg.com")).toEqual({
      canonical: "https://www.wildiatcg.com/en/cards",
      languages: {
        fr: "https://www.wildiatcg.com/fr/cards",
        en: "https://www.wildiatcg.com/en/cards",
        "x-default": "https://www.wildiatcg.com/fr/cards",
      },
    });
  });
});

describe("clipMetaDescription", () => {
  it("keeps a short description intact", () => {
    expect(clipMetaDescription("Jeu de cartes d'animaux.")).toBe("Jeu de cartes d'animaux.");
  });

  it("cuts on a word boundary when the text is too long", () => {
    const text = `${"mot ".repeat(50)}fin`;
    const clipped = clipMetaDescription(text, 40);
    expect(clipped.endsWith("…")).toBe(true);
    expect(clipped.length).toBeLessThanOrEqual(40);
    expect(clipped).not.toMatch(/ $/);
  });
});
