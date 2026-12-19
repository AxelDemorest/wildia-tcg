import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { NotFoundScreen } from "@/components/layout/not-found-screen";
import { knownLocaleOrDefault } from "@/i18n/routing";

async function notFoundTranslations() {
  const locale = knownLocaleOrDefault(await getLocale());
  return { locale, t: await getTranslations({ locale, namespace: "NotFound" }) };
}

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await notFoundTranslations();
  return { title: t("title") };
}

export default async function LocaleNotFound() {
  const { locale, t } = await notFoundTranslations();

  return (
    <NotFoundScreen
      homeHref={`/${locale}`}
      kicker={t("kicker")}
      heading={t("heading")}
      body={t("body")}
      back={t("back")}
    />
  );
}
