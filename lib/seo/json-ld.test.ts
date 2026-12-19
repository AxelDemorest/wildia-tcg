import { describe, expect, it } from "vitest";
import { faqJsonLd, jsonLdScript, websiteJsonLd } from "@/lib/seo/json-ld";

describe("websiteJsonLd", () => {
  it("names Wildia TCG and the spellings people search", () => {
    const data = websiteJsonLd("fr", "Jeu de cartes d'animaux.", "https://www.wildiatcg.com");
    const website = data["@graph"][0];
    expect(website).toMatchObject({
      "@type": "WebSite",
      name: "Wildia TCG",
      alternateName: expect.arrayContaining(["WildiaTCG"]),
    });
  });
});

describe("faqJsonLd", () => {
  it("turns each question into a FAQPage entry", () => {
    expect(faqJsonLd([{ question: "Gratuit ?", answer: "Oui." }])).toMatchObject({
      "@type": "FAQPage",
      mainEntity: [{ name: "Gratuit ?", acceptedAnswer: { text: "Oui." } }],
    });
  });
});

describe("jsonLdScript", () => {
  it("escapes < so a description cannot close the script tag", () => {
    expect(jsonLdScript({ text: "</script>" })).toContain("\\u003c/script>");
  });
});
