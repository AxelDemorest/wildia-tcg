import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { isSeenPastComingSoon } from "@/server/site/coming-soon";

/**
 * Reminds a super administrateur, on every page of the site, that coming-soon mode is on: they see
 * the site, the public sees the waiting page. Links to the Paramètres page, where the mode is
 * turned off. Nothing for anyone else, nor once the mode is off.
 */
export async function ComingSoonStaffBanner({ locale }: { locale: string }) {
  if (!(await isSeenPastComingSoon(locale))) return null;

  const t = await getTranslations("ComingSoon.staffBanner");
  return (
    <section
      data-coming-soon-staff-banner
      aria-label={t("title")}
      className="mx-3 mt-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-md border border-secondary/40 bg-secondary/10 px-4 py-2.5 text-sm sm:mx-5"
    >
      <p className="text-white/85">
        <strong className="font-semibold text-white">{t("title")}</strong> · {t("message")}
      </p>
      <Link
        href="/admin/settings"
        className="font-semibold text-secondary underline-offset-4 hover:underline"
      >
        {t("cta")}
      </Link>
    </section>
  );
}
