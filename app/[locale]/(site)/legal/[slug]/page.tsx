import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { knownLocaleOrDefault } from "@/lib/auth/return-to";
import { LegalDocument } from "@/components/legal/legal-document";
import { getLegalDocument } from "@/lib/legal/documents";
import { clipMetaDescription } from "@/lib/seo/site";
import { publicPageMetadata } from "@/server/seo/metadata";

type Props = {
  params: Promise<{ locale: string; slug: string }>;
};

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
