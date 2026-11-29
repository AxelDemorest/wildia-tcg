import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { DrawTransparencyBoosters } from "@/components/legal/draw-transparency-boosters";
import { LegalDocument } from "@/components/legal/legal-document";
import { knownLocaleOrDefault } from "@/lib/auth/return-to";
import { getLegalDocument } from "@/lib/legal/documents";

// The values of the définitions de booster are read at each visit: nothing here is cached.
export const dynamic = "force-dynamic";

const SLUG = "draw-transparency";

type Props = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  return { title: getLegalDocument(SLUG, knownLocaleOrDefault(locale))?.title };
}

/** A hybrid legal page: fixed Markdown rules, then the live values of the active boosters. */
export default async function DrawTransparencyPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);

  const appLocale = knownLocaleOrDefault(locale);
  const document = getLegalDocument(SLUG, appLocale);
  if (!document) notFound();

  return (
    <LegalDocument document={document} locale={locale}>
      <DrawTransparencyBoosters locale={appLocale} />
    </LegalDocument>
  );
}
