import { Suspense } from "react";
import { setRequestLocale } from "next-intl/server";
import { ComingSoonStaffBanner } from "@/components/layout/coming-soon-staff-banner";
import { PseudoBanner } from "@/components/layout/pseudo-banner";
import { SiteAmbiance } from "@/components/layout/site-ambiance";
import { SiteChat } from "@/components/layout/site-chat";
import { SiteChatColumn } from "@/components/layout/site-chat-column";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteStatsBar, SiteStatsBarShell } from "@/components/layout/site-stats-bar";
import { SiteHeader } from "@/components/site-header";
import { SiteHeaderSkeleton } from "@/components/site-header-skeleton";
import { TutorialRoot } from "@/components/tutorial/tutorial-root";
import { knownLocaleOrDefault } from "@/i18n/routing";

type Props = {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
};

export default async function SiteLayout({ children, params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <TutorialRoot>
      <Suspense fallback={null}>
        <SiteAmbiance />
      </Suspense>
      <Suspense fallback={<SiteStatsBarShell />}>
        <SiteStatsBar />
      </Suspense>
      <Suspense fallback={<SiteHeaderSkeleton />}>
        <SiteHeader locale={locale} />
      </Suspense>
      <Suspense fallback={null}>
        <ComingSoonStaffBanner locale={locale} />
      </Suspense>
      <Suspense fallback={null}>
        <PseudoBanner />
      </Suspense>

      <div data-site-frame className="flex flex-1 items-start gap-5 px-3 py-5 sm:px-5">
        <div className="flex min-w-0 flex-1 flex-col gap-5 self-stretch">
          <main className="flex min-h-0 flex-1 flex-col">{children}</main>
          <SiteFooter />
        </div>

        <SiteChatColumn>
          <Suspense
            fallback={
              <div
                className="h-full bg-white/[0.04]"
                aria-hidden
              />
            }
          >
            <SiteChat locale={knownLocaleOrDefault(locale)} />
          </Suspense>
        </SiteChatColumn>
      </div>
    </TutorialRoot>
  );
}
