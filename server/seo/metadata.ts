import "server-only";

import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { knownLocaleOrDefault } from "@/i18n/routing";
import { languageAlternates, NO_INDEX_ROBOTS, SITE_NAME, siteUrl } from "@/lib/seo/site";

type PublicPageMetadataInput = {
  locale: string;
  path: string;
  title: string;
  description: string;
  /** Home uses an absolute title so the brand stays first in the tab and in Google. */
  absoluteTitle?: boolean;
};

export async function publicPageMetadata({
  locale,
  path,
  title,
  description,
  absoluteTitle = false,
}: PublicPageMetadataInput): Promise<Metadata> {
  const appLocale = knownLocaleOrDefault(locale);
  const alternates = languageAlternates(appLocale, path);
  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    alternates,
    openGraph: {
      title,
      description,
      url: alternates.canonical,
      siteName: SITE_NAME,
      locale: appLocale === "fr" ? "fr_FR" : "en_US",
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

export function noIndexMetadata(title?: string): Metadata {
  return {
    ...(title ? { title } : {}),
    robots: NO_INDEX_ROBOTS,
  };
}

export async function localeLayoutMetadata(locale: string): Promise<Metadata> {
  const appLocale = knownLocaleOrDefault(locale);
  const t = await getTranslations({ locale: appLocale, namespace: "Seo" });
  const title = t("homeTitle");
  const description = t("homeDescription");
  const alternates = languageAlternates(appLocale, "/");

  return {
    metadataBase: new URL(siteUrl()),
    title: {
      default: title,
      template: `%s · ${SITE_NAME}`,
    },
    description,
    applicationName: SITE_NAME,
    alternates,
    openGraph: {
      title,
      description,
      url: alternates.canonical,
      siteName: SITE_NAME,
      locale: appLocale === "fr" ? "fr_FR" : "en_US",
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
    robots: { index: true, follow: true },
  };
}
