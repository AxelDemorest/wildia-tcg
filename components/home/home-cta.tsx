"use client";

import { useTranslations } from "next-intl";
import { usePlayerSession } from "@/components/layout/player-session";
import { Link } from "@/i18n/navigation";

/**
 * The call to action at the bottom of the home page, chosen by the browser once it has read the
 * session: a player is invited to open a booster, a visitor to create an account. Placeholders
 * until then, so a player never sees the visitor's text.
 */
export function HomeCta() {
  const t = useTranslations("Home");
  const session = usePlayerSession();
  const loading = session.status === "loading";
  const player = session.status === "player";

  return (
    <section>
      <div className="relative overflow-hidden rounded-lg bg-white/[0.04] px-6 py-14 text-center sm:px-12 sm:py-16">
        <div className="relative mx-auto max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-wider text-secondary sm:text-sm">
            {t("ctaKicker")}
          </p>
          {loading ? (
            <div aria-hidden className="mt-3 flex flex-col items-center gap-4">
              <span className="block h-8 w-4/5 animate-pulse rounded-md bg-white/10 md:h-10" />
              <span className="block h-6 w-3/5 animate-pulse rounded-md bg-white/10" />
            </div>
          ) : (
            <>
              <h2 className="mt-3 text-balance text-2xl font-extrabold uppercase tracking-tight text-white sm:text-3xl md:text-4xl md:leading-[1.1]">
                {player ? t("ctaTitleUser") : t("ctaTitle")}
              </h2>
              <p className="mx-auto mt-4 max-w-xl text-pretty text-base text-white/65 sm:text-lg">
                {player ? t("ctaSubtitleUser") : t("ctaSubtitle")}
              </p>
            </>
          )}

          <div className="mt-9 flex flex-wrap items-center justify-center gap-3 sm:gap-4">
            {loading ? (
              <span
                aria-hidden
                className="inline-block h-11 w-44 animate-pulse rounded-md bg-white/10"
              />
            ) : (
              <Link
                href={player ? "/boosters" : "/signup"}
                className="inline-flex rounded-md bg-brand px-7 py-3 text-sm font-semibold text-white transition hover:bg-brand-strong"
              >
                {player ? t("heroCtaBooster") : t("heroCtaJoin")}
              </Link>
            )}
            <Link
              href="/cards"
              className="inline-flex rounded-md border border-white/15 bg-black/20 px-6 py-3 text-sm font-semibold text-white transition hover:border-white/25 hover:bg-black/30"
            >
              {t("heroReadMore")}
            </Link>
          </div>

          {session.status === "visitor" && (
            <p className="mt-5 text-xs text-white/45 sm:text-sm">{t("ctaNote")}</p>
          )}
        </div>
      </div>
    </section>
  );
}
