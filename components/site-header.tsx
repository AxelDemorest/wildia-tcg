import { Suspense } from "react";
import Image from "next/image";
import { getTranslations } from "next-intl/server";
import headerLogo from "@/assets/brand/header-logo.png";
import { HeaderCurrencyOrb } from "@/components/layout/header-currency-orb";
import { HeaderCurrencyOrbSkeleton } from "@/components/layout/header-currency-orb-skeleton";
import { HeaderGuestActions } from "@/components/layout/header-guest-actions";
import { HeaderProfile } from "@/components/layout/header-profile";
import { HeaderProfileSkeleton } from "@/components/layout/header-profile-skeleton";
import { SiteNavPills, type SiteNavItem } from "@/components/layout/site-nav-pills";
import { LocaleSelect } from "@/components/locale-switcher";
import { HeaderNotifications } from "@/components/layout/header-notifications";
import { TutorialLaunchButton } from "@/components/tutorial/tutorial-launch-button";
import { BinderIcon, BoosterIcon, CatalogIcon, HomeIcon } from "@/components/ui/icons";
import { Link } from "@/i18n/navigation";
import { getRequestUser } from "@/server/auth/require-user";

type Props = { locale: string };

export async function SiteHeader({ locale }: Props) {
  const t = await getTranslations("Home");
  const tLayout = await getTranslations("Layout");
  const tTutorial = await getTranslations("Tutorial");
  const user = await getRequestUser();

  const navItems: SiteNavItem[] = [
    { href: "/", label: t("navHome"), icon: <HomeIcon />, exact: true },
    { href: "/cards", label: t("catalog"), icon: <CatalogIcon /> },
    { href: "/boosters", label: t("boosters"), icon: <BoosterIcon /> },
    ...(user
      ? [
          {
            href: `/players/${user.id}/collection`,
            label: t("collection"),
            icon: <BinderIcon />,
          },
        ]
      : []),
  ];

  return (
    <header className="sticky top-0 z-40 shrink-0 border-b border-border bg-background/85 backdrop-blur-md">
      <div className="flex min-h-[4.5rem] items-center gap-4 px-4 py-2 sm:px-6 xl:gap-5">
        <Link
          href="/"
          aria-label="WILDIA TCG"
          className="flex shrink-0 items-center gap-1 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          <Image
            src={headerLogo}
            alt=""
            width={headerLogo.width}
            height={headerLogo.height}
            priority
            className="h-8 w-auto"
          />
        </Link>

        <div className="ml-2 hidden min-w-0 lg:block">
          <SiteNavPills items={navItems} label={tLayout("mainNavLabel")} />
        </div>

        <div className="ml-auto flex items-center gap-2.5 sm:gap-3 xl:gap-4">
          <div className="hidden items-center gap-4 text-[11px] font-medium uppercase tracking-wider text-muted 2xl:flex">
            <Link href="/#faq" className="transition hover:text-white">
              {tLayout("faq")}
            </Link>
            <Link href="/#how-it-works" className="transition hover:text-white">
              {tLayout("rules")}
            </Link>
          </div>

          <TutorialLaunchButton label={tTutorial("launch")} />

          <span className="hidden sm:inline-flex">
            <LocaleSelect label={tLayout("language")} />
          </span>

          {user ? (
            <>
              <Suspense fallback={<HeaderCurrencyOrbSkeleton />}>
                <HeaderCurrencyOrb userId={user.id} />
              </Suspense>
              <HeaderNotifications />
              <Suspense fallback={<HeaderProfileSkeleton />}>
                <HeaderProfile userId={user.id} locale={locale} />
              </Suspense>
            </>
          ) : (
            <HeaderGuestActions />
          )}
        </div>
      </div>

      <div className="px-4 pb-3 pt-0.5 sm:px-6 lg:hidden">
        <SiteNavPills items={navItems} label={tLayout("mainNavLabel")} />
      </div>
    </header>
  );
}
