import { describe, expect, it } from "vitest";
import type { AppLocale } from "@/i18n/routing";
import { getLegalDocument } from "@/lib/legal/documents";
import { PUBLISHER } from "@/lib/legal/publisher";

const LOCALES: AppLocale[] = ["fr", "en"];
// The registry, in footer order.
const SLUGS = ["legal-notice", "privacy", "terms", "cookies", "credits", "contest-privacy"];

function bodyOf(slug: string, locale: AppLocale): string {
  const doc = getLegalDocument(slug, locale);
  expect(doc, `${slug} (${locale}) is registered`).toBeDefined();
  return doc!.body;
}

describe("the content of the new legal documents", () => {
  it.each([
    ["privacy", "fr", ["Supabase", "Vercel", "Google", "Discord", PUBLISHER.rgpdEmail]],
    ["privacy", "en", ["Supabase", "Vercel", "Google", "Discord", PUBLISHER.rgpdEmail]],
    ["terms", "fr", ["boutique boosters", "pièces", "16", PUBLISHER.contentReportEmail]],
    ["terms", "en", ["booster shop", "coins", "16", PUBLISHER.contentReportEmail]],
    ["credits", "fr", ["Wikipédia", "CC BY-SA", "Wikidata", "Pixabay"]],
    ["credits", "en", ["Wikipedia", "CC BY-SA", "Wikidata", "Pixabay"]],
  ] as [string, AppLocale, string[]][])(
    "the %s body in %s mentions %j",
    (slug, locale, expected) => {
      const body = bodyOf(slug, locale);
      for (const text of expected) expect(body).toContain(text);
    },
  );
});

function headingCounts(markdown: string): number[] {
  const counts = [0, 0, 0, 0, 0, 0];
  let fenced = false;
  for (const line of markdown.split("\n")) {
    if (/^\s*(```|~~~)/.test(line)) fenced = !fenced;
    const match = !fenced && /^(#{1,6})\s/.exec(line);
    if (match) counts[match[1].length - 1] += 1;
  }
  return counts;
}

describe("every legal document", () => {
  it.each(SLUGS)("%s has as many headings of each level in English as in French", (slug) => {
    expect(headingCounts(bodyOf(slug, "en"))).toEqual(headingCounts(bodyOf(slug, "fr")));
  });

  it.each(SLUGS.flatMap((slug) => LOCALES.map((locale) => [slug, locale] as const)))(
    "%s in %s links to legal pages of its own locale and of a registered slug only",
    (slug, locale) => {
      const body = bodyOf(slug, locale);
      const links = [...body.matchAll(/\]\(\/([a-z]{2})\/legal\/([^)#?\s]*)/g)];
      for (const [, linkLocale, linkSlug] of links) {
        expect(linkLocale).toBe(locale);
        expect(SLUGS).toContain(linkSlug);
      }
    },
  );
});
