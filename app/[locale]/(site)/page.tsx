import { setRequestLocale } from "next-intl/server";
import { AccountDeletedNotice } from "@/components/home/account-deleted-notice";
import { HomeCta } from "@/components/home/home-cta";
import { HomeFaq } from "@/components/home/home-faq";
import { HomeFeatures } from "@/components/home/home-features";
import { HomeHero } from "@/components/home/home-hero";
import { HomeHowItWorks } from "@/components/home/home-how-it-works";
import { HomeRecentDrawsSection } from "@/components/home/home-recent-draws-section";
import { ACCOUNT_DELETED_NOTICE } from "@/lib/account/delete-account";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ notice?: string | string[] }>;
};

export default async function HomePage({ params, searchParams }: Props) {
  const { locale } = await params;
  const { notice } = await searchParams;
  setRequestLocale(locale);

  return (
    <div className="flex flex-col gap-5">
      {notice === ACCOUNT_DELETED_NOTICE && <AccountDeletedNotice />}
      <HomeHero locale={locale} />
      <HomeRecentDrawsSection locale={locale} />
      <HomeHowItWorks />
      <HomeFeatures />
      <HomeFaq />
      <HomeCta />
    </div>
  );
}
