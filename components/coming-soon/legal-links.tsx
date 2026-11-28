import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";

const LINKS = [
  { href: "/legal/legal-notice", label: "legalNoticeLink" },
  { href: "/legal/contest-privacy", label: "contestPrivacyLink" },
  { href: "/legal/cookies", label: "cookiesLink" },
] as const;

/** The legal pages reachable from the coming-soon page, which has no site footer. */
export async function LegalLinks() {
  const t = await getTranslations("ComingSoon");
  return (
    <nav aria-label={t("legalLinksLabel")} className="mt-6">
      <ul className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted">
        {LINKS.map(({ href, label }) => (
          <li key={href}>
            <Link href={href} className="underline underline-offset-2 hover:text-foreground">
              {t(label)}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
