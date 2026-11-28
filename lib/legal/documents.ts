import contestPrivacyEn from "@/lib/legal/content/contest-privacy.en.md?raw";
import contestPrivacyFr from "@/lib/legal/content/contest-privacy.fr.md?raw";
import cookiesEn from "@/lib/legal/content/cookies.en.md?raw";
import cookiesFr from "@/lib/legal/content/cookies.fr.md?raw";
import legalNoticeEn from "@/lib/legal/content/legal-notice.en.md?raw";
import legalNoticeFr from "@/lib/legal/content/legal-notice.fr.md?raw";
import type { AppLocale } from "@/i18n/routing";
import { formatEffectiveDate } from "@/lib/legal/effective-date";
import { fillPlaceholders } from "@/lib/legal/placeholders";

/** The locale whose text is legally binding; the other translations only inform. */
export const BINDING_LOCALE = "fr";

type LegalSource = {
  /** `YYYY-MM-DD`. */
  effectiveDate: string;
  title: Record<AppLocale, string>;
  body: Record<AppLocale, string>;
};

const DOCUMENTS = {
  cookies: {
    effectiveDate: "2026-12-01",
    title: { fr: "Politique cookies", en: "Cookie policy" },
    body: { fr: cookiesFr, en: cookiesEn },
  },
  "contest-privacy": {
    effectiveDate: "2026-12-01",
    title: { fr: "Politique de confidentialité concours", en: "Contest privacy policy" },
    body: { fr: contestPrivacyFr, en: contestPrivacyEn },
  },
  "legal-notice": {
    effectiveDate: "2026-12-01",
    title: { fr: "Mentions légales", en: "Legal notice" },
    body: { fr: legalNoticeFr, en: legalNoticeEn },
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
