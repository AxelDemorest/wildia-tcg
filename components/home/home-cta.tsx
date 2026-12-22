import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { getRequestUser } from "@/server/auth/require-user";

export async function HomeCta() {
  const t = await getTranslations("Home");
  const user = await getRequestUser();

  return (
    <section>
      <div className="relative overflow-hidden rounded-lg bg-white/[0.04] px-6 py-14 text-center sm:px-12 sm:py-16">
        <div className="relative mx-auto max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-wider text-secondary sm:text-sm">{t("ctaKicker")}</p>
          <h2 className="mt-3 text-balance text-2xl font-extrabold uppercase tracking-tight text-white sm:text-3xl md:text-4xl md:leading-[1.1]">
            {user ? t("ctaTitleUser") : t("ctaTitle")}
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-pretty text-base text-white/65 sm:text-lg">
            {user ? t("ctaSubtitleUser") : t("ctaSubtitle")}
          </p>

          <div className="mt-9 flex flex-wrap items-center justify-center gap-3 sm:gap-4">
            <Link
              href={user ? "/boosters" : "/signup"}
              className="inline-flex rounded-md bg-brand px-7 py-3 text-sm font-semibold text-white transition hover:bg-brand-strong"
            >
              {user ? t("heroCtaBooster") : t("heroCtaJoin")}
            </Link>
            <Link
              href="/cards"
              className="inline-flex rounded-md border border-white/15 bg-black/20 px-6 py-3 text-sm font-semibold text-white transition hover:border-white/25 hover:bg-black/30"
            >
              {t("heroReadMore")}
            </Link>
          </div>

          {user ? null : <p className="mt-5 text-xs text-white/45 sm:text-sm">{t("ctaNote")}</p>}
        </div>
      </div>
    </section>
  );
}
