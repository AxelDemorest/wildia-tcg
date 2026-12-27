import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { AccountDeletedNotice } from "@/components/home/account-deleted-notice";
import { HomeCta } from "@/components/home/home-cta";
import { HomeFaq } from "@/components/home/home-faq";
import { HomeFeatures } from "@/components/home/home-features";
import { HomeHero } from "@/components/home/home-hero";
import { HomeHowItWorks } from "@/components/home/home-how-it-works";
import { JsonLd } from "@/components/seo/json-ld";
import { knownLocaleOrDefault } from "@/i18n/routing";
import { faqJsonLd, websiteJsonLd } from "@/lib/seo/json-ld";
import { publicPageMetadata } from "@/server/seo/metadata";

type Props = {
  params: Promise<{ locale: string }>;
};

const FAQ_KEYS = ["free", "getCards", "rarity", "farm", "duplicates", "fairness", "profile"] as const;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Seo" });
  return publicPageMetadata({
    locale,
    path: "/",
    title: t("homeTitle"),
    description: t("homeDescription"),
    absoluteTitle: true,
  });
}

/**
 * The same page for everyone, built once and served from cache: what depends on the player (the
 * buttons) or on the address (the deletion notice) is chosen by the browser.
 */
export default async function HomePage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const seo = await getTranslations("Seo");
  const home = await getTranslations("Home");
  const appLocale = knownLocaleOrDefault(locale);

  return (
    <div className="flex flex-col gap-5">
      <JsonLd data={websiteJsonLd(appLocale, seo("homeDescription"))} />
      <JsonLd
        data={faqJsonLd(
          FAQ_KEYS.map((key) => ({
            question: home(`faq_${key}_q`),
            answer: home(`faq_${key}_a`),
          })),
        )}
      />
      <Suspense fallback={null}>
        <AccountDeletedNotice />
      </Suspense>
      <HomeHero />
      <HomeHowItWorks />
      <HomeFeatures />
      <HomeFaq />
      <HomeCta />
    </div>
  );
}
