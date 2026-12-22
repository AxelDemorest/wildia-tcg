import type { Metadata } from "next";
import { connection } from "next/server";
import { permanentRedirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { knownLocaleOrDefault } from "@/i18n/routing";
import { CardCarouselWallSection } from "@/components/coming-soon/card-carousel-wall-section";
import { LegalLinks } from "@/components/coming-soon/legal-links";
import { ContestSection } from "@/components/coming-soon/contest-section";
import { BrandLogo } from "@/components/layout/brand-logo";
import { BrandWordmark } from "@/components/layout/brand-wordmark";
import { isComingSoonMode } from "@/server/site/coming-soon";

type Props = { params: Promise<{ locale: string }> };

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  await connection();
  if (!(await isComingSoonMode())) {
    return { title: { absolute: "Wildia TCG" }, robots: { index: false, follow: false } };
  }
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "ComingSoon" });
  return {
    title: { absolute: t("title") },
    description: t("description"),
    robots: { index: false, follow: false },
  };
}

export default async function ComingSoonPage({ params }: Props) {
  await connection();
  const { locale } = await params;
  if (!(await isComingSoonMode())) {
    permanentRedirect(`/${knownLocaleOrDefault(locale)}`);
  }

  setRequestLocale(locale);
  const t = await getTranslations("ComingSoon");

  return (
    <main className="flex min-h-0 w-full flex-1 flex-col gap-3 overflow-hidden bg-background p-3 sm:gap-4 sm:p-4 md:flex-row md:gap-6 md:p-5">
      <section className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <div className="@container flex min-h-0 flex-1 flex-col justify-start overflow-y-auto overflow-x-hidden px-7 pb-5 pt-8 sm:px-12 md:px-14 md:pt-10 [scrollbar-width:thin]">
          {/* The claws asset has ~16% transparent padding on its left: pull it back so it lines up with the text below. */}
          <div className="flex items-center gap-1 [--logo-h:clamp(3.5rem,9dvh,5.5rem)]">
            <BrandLogo
              alt=""
              aria-hidden
              priority
              className="ml-[calc(var(--logo-h)*-0.16)] h-[var(--logo-h)] w-auto shrink-0"
            />
            <BrandWordmark size="xl" />
          </div>

          <h1 className="mt-6 min-w-0 text-[clamp(1.875rem,min(7.6cqw,6.5dvh),3.75rem)] font-bold leading-[1.08] tracking-tight text-foreground md:mt-8">
            <span className="block">{t("taglineLine1")}</span>
            <span className="block">{t("taglineLine2")}</span>
          </h1>

          <p className="mt-5 max-w-2xl text-pretty text-[clamp(0.95rem,1.4vw,1.125rem)] leading-relaxed text-muted">
            {t("notice")}
          </p>

          <ContestSection />
          <LegalLinks />
        </div>
      </section>

      <CardCarouselWallSection locale={locale} />
    </main>
  );
}
