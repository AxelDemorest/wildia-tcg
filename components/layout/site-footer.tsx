import { getLocale, getTranslations } from "next-intl/server";
import { BrandLogo } from "@/components/layout/brand-logo";
import { BrandWordmark } from "@/components/layout/brand-wordmark";
import { FooterCopyright } from "@/components/layout/footer-copyright";
import { FOOTER_LINK_CLASS } from "@/components/layout/footer-link-class";
import { FooterPlayerLink } from "@/components/layout/footer-player-link";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import { listLegalDocuments } from "@/lib/legal/documents";

type FooterLink = { href: string; label: string };
/** `playerLink`: a link only a signed-in player sees, added by the browser once it knows who they are. */
type FooterColumn = {
  title: string;
  links: FooterLink[];
  playerLink?: { page: "collection" | "profile"; label: string };
};

export async function SiteFooter() {
  const t = await getTranslations("Layout");
  const home = await getTranslations("Home");
  const locale = (await getLocale()) as AppLocale;

  const columns: FooterColumn[] = [
    {
      title: t("footerGameTitle"),
      links: [
        { href: "/cards", label: home("catalog") },
        { href: "/boosters", label: home("boosters") },
      ],
      playerLink: { page: "collection", label: home("collection") },
    },
    {
      title: t("footerDiscoverTitle"),
      links: [
        { href: "/#how-it-works", label: home("howItWorksKicker") },
        { href: "/#features", label: home("featuresKicker") },
        { href: "/#faq", label: home("faqKicker") },
      ],
    },
    {
      title: t("footerAccountTitle"),
      links: [
        { href: "/login", label: home("login") },
        { href: "/signup", label: home("signup") },
      ],
      playerLink: { page: "profile", label: home("profile") },
    },
    {
      title: t("footerLegalTitle"),
      links: listLegalDocuments(locale).map(({ slug, footerLabel }) => ({
        href: `/legal/${slug}`,
        label: footerLabel,
      })),
    },
  ];

  return (
    <footer className="mt-auto border-t border-border">
      <div className="mx-auto w-full max-w-7xl px-2 pb-6 pt-10 sm:px-4 sm:pt-12">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,2fr)] lg:gap-16">
          <div className="max-w-sm">
            <Link
              href="/"
              aria-label="WILDIA TCG"
              className="inline-flex items-center gap-1.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              <BrandLogo alt="" aria-hidden className="h-9 w-auto" />
              <BrandWordmark />
            </Link>
            <p className="mt-4 text-pretty text-sm leading-relaxed text-muted">
              {t("footerTagline")}
            </p>
          </div>

          <nav aria-label={t("footerNavLabel")} className="grid grid-cols-2 gap-8 sm:grid-cols-4">
            {columns.map((column) => (
              <div key={column.title}>
                <h2 className="text-xs font-semibold uppercase tracking-wider text-foreground">
                  {column.title}
                </h2>
                <ul className="mt-4 space-y-2.5">
                  {column.links.map((link) => (
                    <li key={link.href}>
                      <Link href={link.href} className={FOOTER_LINK_CLASS}>
                        {link.label}
                      </Link>
                    </li>
                  ))}
                  {column.playerLink ? (
                    <FooterPlayerLink
                      page={column.playerLink.page}
                      label={column.playerLink.label}
                    />
                  ) : null}
                </ul>
              </div>
            ))}
          </nav>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-border pt-5 text-sm text-muted sm:flex-row">
          <FooterCopyright serverYear={new Date().getFullYear()} />
          <LocaleSwitcher />
        </div>
      </div>
    </footer>
  );
}
