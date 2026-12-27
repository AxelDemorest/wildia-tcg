"use client";

import { useLocale, useTranslations } from "next-intl";
import { NotFoundScreen } from "@/components/layout/not-found-screen";

/**
 * The 404 of a locale, with the locale and the texts taken from the layout's next-intl provider.
 * A server `not-found` has no params and would read the request's headers to find the locale,
 * which fails when the page that raised it is cached (ISR).
 */
export function LocaleNotFoundScreen() {
  const locale = useLocale();
  const t = useTranslations("NotFound");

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
