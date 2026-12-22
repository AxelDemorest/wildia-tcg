import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { knownLocaleOrDefault } from "@/lib/auth/return-to";
import { LegalDocument } from "@/components/legal/legal-document";
import { getLegalDocument, listLegalDocuments } from "@/lib/legal/documents";
import { clipMetaDescription } from "@/lib/seo/site";
import { publicPageMetadata } from "@/server/seo/metadata";

type Props = {
  params: Promise<{ locale: string; slug: string }>;
};

/**
 * Every document is prerendered for each locale (the locale layout supplies the locales), so the
 * page is served from cache. draw-transparency has its own page, read at each visit.
 */
/** A slug outside `generateStaticParams` is a 404 at once: no render and no cache entry. */
export const dynamicParams = false;

export function generateStaticParams() {
  return listLegalDocuments("fr")
    .map(({ slug }) => ({ slug }))
    .filter(({ slug }) => slug !== "draw-transparency");
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const document = getLegalDocument(slug, knownLocaleOrDefault(locale));
  if (!document) return { title: "Page not found", robots: { index: false, follow: false } };
  return publicPageMetadata({
    locale,
    path: `/legal/${slug}`,
    title: document.title,
    description: clipMetaDescription(document.body.replace(/[#*_`]/g, " ")),
  });
}

export default async function LegalPage({ params }: Props) {
  const { locale, slug } = await params;
  setRequestLocale(locale);

  const document = getLegalDocument(slug, knownLocaleOrDefault(locale));
  if (!document) notFound();

  return <LegalDocument document={document} locale={locale} />;
}
