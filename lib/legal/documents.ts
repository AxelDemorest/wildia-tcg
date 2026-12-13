import contestPrivacyEn from "@/lib/legal/content/contest-privacy.en.md?raw";
import contestPrivacyFr from "@/lib/legal/content/contest-privacy.fr.md?raw";
import cookiesEn from "@/lib/legal/content/cookies.en.md?raw";
import cookiesFr from "@/lib/legal/content/cookies.fr.md?raw";
import creditsEn from "@/lib/legal/content/credits.en.md?raw";
import creditsFr from "@/lib/legal/content/credits.fr.md?raw";
import drawTransparencyEn from "@/lib/legal/content/draw-transparency.en.md?raw";
import drawTransparencyFr from "@/lib/legal/content/draw-transparency.fr.md?raw";
import legalNoticeEn from "@/lib/legal/content/legal-notice.en.md?raw";
import legalNoticeFr from "@/lib/legal/content/legal-notice.fr.md?raw";
import privacyEn from "@/lib/legal/content/privacy.en.md?raw";
import privacyFr from "@/lib/legal/content/privacy.fr.md?raw";
import termsEn from "@/lib/legal/content/terms.en.md?raw";
import termsFr from "@/lib/legal/content/terms.fr.md?raw";
import type { AppLocale } from "@/i18n/routing";
import { formatEffectiveDate } from "@/lib/legal/effective-date";
import { PRIVACY_EFFECTIVE_DATE, TERMS_EFFECTIVE_DATE } from "@/lib/legal/legal-version";
import { fillPlaceholders } from "@/lib/legal/placeholders";

/** The locale whose text is legally binding; the other translations only inform. */
export const BINDING_LOCALE = "fr";

type LegalSource = {
  /** `YYYY-MM-DD`. */
  effectiveDate: string;
  title: Record<AppLocale, string>;
  /** Short label of the footer's "Légal" column; the page keeps the full title. */
  footerLabel: Record<AppLocale, string>;
  body: Record<AppLocale, string>;
};

/** Registry order is the order of the footer's "Légal" column. */
const DOCUMENTS = {
  "legal-notice": {
    effectiveDate: "2026-12-01",
    title: { fr: "Mentions légales", en: "Legal notice" },
    footerLabel: { fr: "Mentions légales", en: "Legal notice" },
    body: { fr: legalNoticeFr, en: legalNoticeEn },
  },
  privacy: {
    effectiveDate: PRIVACY_EFFECTIVE_DATE,
    title: { fr: "Politique de confidentialité", en: "Privacy policy" },
    footerLabel: { fr: "Confidentialité", en: "Privacy" },
    body: { fr: privacyFr, en: privacyEn },
  },
  terms: {
    effectiveDate: TERMS_EFFECTIVE_DATE,
    title: { fr: "Conditions générales d’utilisation", en: "Terms of use" },
    footerLabel: { fr: "CGU", en: "Terms" },
    body: { fr: termsFr, en: termsEn },
  },
  cookies: {
    effectiveDate: "2026-12-01",
    title: { fr: "Politique cookies", en: "Cookie policy" },
    footerLabel: { fr: "Cookies", en: "Cookies" },
    body: { fr: cookiesFr, en: cookiesEn },
  },
  credits: {
    effectiveDate: "2026-12-01",
    title: { fr: "Crédits et attributions", en: "Credits and attributions" },
    footerLabel: { fr: "Crédits", en: "Credits" },
    body: { fr: creditsFr, en: creditsEn },
  },
  "contest-privacy": {
    effectiveDate: "2026-12-01",
    title: { fr: "Politique de confidentialité concours", en: "Contest privacy policy" },
    footerLabel: { fr: "Concours", en: "Contest" },
    body: { fr: contestPrivacyFr, en: contestPrivacyEn },
  },
  "draw-transparency": {
    effectiveDate: "2026-12-01",
    title: { fr: "Transparence des tirages", en: "Draw transparency" },
    footerLabel: { fr: "Transparence", en: "Transparency" },
    body: { fr: drawTransparencyFr, en: drawTransparencyEn },
  },
} satisfies Record<string, LegalSource>;

export type LegalDocument = {
  title: string;
  /** Effective date written in the locale. */
  effectiveDate: string;
  /** Markdown, publisher tokens filled. */
  body: string;
};

/** The document in the locale, or `undefined` for an unknown slug. */
export function getLegalDocument(slug: string, locale: AppLocale): LegalDocument | undefined {
  if (!Object.hasOwn(DOCUMENTS, slug)) return undefined;
  const source: LegalSource = DOCUMENTS[slug as keyof typeof DOCUMENTS];
  return {
    title: source.title[locale],
    effectiveDate: formatEffectiveDate(source.effectiveDate, locale),
    body: fillPlaceholders(source.body[locale]),
  };
}

/**
 * The slug, the title and the footer label of every document, in registry order. It reads the
 * titles only, never the bodies, so a body that fails to fill breaks its own page and not the footer.
 */
export function listLegalDocuments(
  locale: AppLocale,
): { slug: string; title: string; footerLabel: string }[] {
  return Object.entries(DOCUMENTS).map(([slug, source]) => ({
    slug,
    title: source.title[locale],
    footerLabel: source.footerLabel[locale],
  }));
}
