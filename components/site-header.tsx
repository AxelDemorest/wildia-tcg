import Image from "next/image";
import { getTranslations } from "next-intl/server";
import headerLogo from "@/assets/brand/header-logo.png";
import { HeaderGuestActions } from "@/components/layout/header-guest-actions";
import { HeaderNav } from "@/components/layout/header-nav";
import { HeaderPlayerZone } from "@/components/layout/header-player-zone";
import type { SiteNavItem } from "@/components/layout/site-nav-pills";
import { LocaleSelect } from "@/components/locale-switcher";
import { TutorialLaunchButton } from "@/components/tutorial/tutorial-launch-button";
import { BinderIcon, BoosterIcon, CatalogIcon, HomeIcon } from "@/components/ui/icons";
import { Link } from "@/i18n/navigation";

type Props = { locale: string };

export async function SiteHeader({ locale }: Props) {
  const t = await getTranslations("Home");
  const tLayout = await getTranslations("Layout");
  const tTutorial = await getTranslations("Tutorial");

  const navItems: SiteNavItem[] = [
    { href: "/", label: t("navHome"), icon: <HomeIcon />, exact: true },
    { href: "/cards", label: t("catalog"), icon: <CatalogIcon /> },
    { href: "/boosters", label: t("boosters"), icon: <BoosterIcon /> },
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
          <HeaderNav
            items={navItems}
            label={tLayout("mainNavLabel")}
            collectionLabel={t("collection")}
            collectionIcon={<BinderIcon />}
          />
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

          <HeaderPlayerZone locale={locale} guestActions={<HeaderGuestActions />} />
        </div>
      </div>

      <div className="px-4 pb-3 pt-0.5 sm:px-6 lg:hidden">
        <HeaderNav
          items={navItems}
          label={tLayout("mainNavLabel")}
          collectionLabel={t("collection")}
          collectionIcon={<BinderIcon />}
        />
      </div>
    </header>
  );
}
