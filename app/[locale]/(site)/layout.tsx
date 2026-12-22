import { Suspense } from "react";
import { setRequestLocale } from "next-intl/server";
import { PlayerSessionProvider } from "@/components/layout/player-session";
import { ComingSoonStaffBanner } from "@/components/layout/coming-soon-staff-banner";
import { PseudoBanner } from "@/components/layout/pseudo-banner";
import { SiteAmbiance } from "@/components/layout/site-ambiance";
import { SiteChat } from "@/components/layout/site-chat";
import { SiteChatColumn } from "@/components/layout/site-chat-column";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteStatsBar } from "@/components/layout/site-stats-bar";
import { SiteHeader } from "@/components/site-header";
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
    <PlayerSessionProvider>
      <TutorialRoot>
        <Suspense fallback={null}>
          <SiteAmbiance />
        </Suspense>
        <SiteStatsBar />
        <SiteHeader locale={locale} />
        <ComingSoonStaffBanner />
        <PseudoBanner />

        <div data-site-frame className="flex flex-1 items-start gap-5 px-3 py-5 sm:px-5">
          <div className="flex min-w-0 flex-1 flex-col gap-5 self-stretch">
            <main className="flex min-h-0 flex-1 flex-col">{children}</main>
            <SiteFooter />
          </div>

          <SiteChatColumn>
            <SiteChat locale={knownLocaleOrDefault(locale)} />
          </SiteChatColumn>
        </div>
      </TutorialRoot>
    </PlayerSessionProvider>
  );
}
