import type { AppLocale } from "@/i18n/routing";
import {
  absoluteUrl,
  localizedPath,
  SITE_ALTERNATE_NAMES,
  SITE_NAME,
  siteUrl,
} from "@/lib/seo/site";

export type FaqItem = { question: string; answer: string };

export function websiteJsonLd(locale: AppLocale, description: string, origin = siteUrl()) {
  const url = absoluteUrl(localizedPath(locale, "/"), origin);
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${origin}/#website`,
        name: SITE_NAME,
        alternateName: [...SITE_ALTERNATE_NAMES],
        url: origin,
        inLanguage: locale,
        description,
      },
      {
        "@type": "VideoGame",
        "@id": `${origin}/#game`,
        name: SITE_NAME,
        alternateName: [...SITE_ALTERNATE_NAMES],
        url,
        description,
        genre: ["Trading card game", "Collectible card game"],
        gamePlatform: "Web browser",
        applicationCategory: "Game",
        operatingSystem: "Any",
        inLanguage: locale,
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "EUR",
          availability: "https://schema.org/OnlineOnly",
        },
      },
    ],
  };
}

export function faqJsonLd(items: readonly FaqItem[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };
}

/** Safe to inject in a script tag: `<` cannot break out of the JSON. */
export function jsonLdScript(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
