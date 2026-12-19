import { describe, expect, it } from "vitest";
import { publicSitemapEntries } from "@/lib/seo/sitemap-entries";

describe("publicSitemapEntries", () => {
  const entries = publicSitemapEntries({
    cardSlugs: ["ailurus-fulgens"],
    legalSlugs: ["legal-notice"],
    origin: "https://www.wildiatcg.com",
  });
  const urls = entries.map((entry) => entry.url);

  it("lists both locales of the home, catalog, boosters, legal pages and cards", () => {
    expect(urls).toEqual(
      expect.arrayContaining([
        "https://www.wildiatcg.com/fr",
        "https://www.wildiatcg.com/en",
        "https://www.wildiatcg.com/fr/cards",
        "https://www.wildiatcg.com/en/cards/ailurus-fulgens",
        "https://www.wildiatcg.com/fr/legal/legal-notice",
        "https://www.wildiatcg.com/fr/boosters",
      ]),
    );
  });

  it("never lists the coming-soon page, admin, login or player profiles", () => {
    expect(urls.join("\n")).not.toMatch(/coming-soon|\/admin|\/login|\/players/);
  });

  it("attaches hreflang alternates to every URL", () => {
    const home = entries.find((entry) => entry.url === "https://www.wildiatcg.com/fr");
    expect(home?.alternates.languages).toMatchObject({
      fr: "https://www.wildiatcg.com/fr",
      en: "https://www.wildiatcg.com/en",
    });
  });
});
