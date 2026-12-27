import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { LocaleNotFoundScreen } from "@/components/layout/locale-not-found-screen";
import { knownLocaleOrDefault } from "@/i18n/routing";

type Props = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: knownLocaleOrDefault(locale), namespace: "NotFound" });
  return { title: t("title") };
}

export default function LocaleNotFound() {
  return <LocaleNotFoundScreen />;
}
