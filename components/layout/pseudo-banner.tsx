"use client";

import { useTranslations } from "next-intl";
import { usePlayerSession } from "@/components/layout/player-session";
import { Link } from "@/i18n/navigation";

/**
 * Invites a signed-in player without a display name to choose one, on every page of the site.
 * Read by the browser. Nothing for a visitor, for a player who has a pseudo, or when the profile cannot be read.
 */
export function PseudoBanner() {
  const session = usePlayerSession();
  const t = useTranslations("Profile.pseudoBanner");
  if (session.status !== "player") return null;
  const { profile } = session;
  if (!profile || profile.display_name?.trim()) return null;

  return (
    <section
      data-pseudo-banner
      aria-label={t("title")}
      className="mx-3 mt-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-md bg-white/[0.04] px-4 py-2.5 text-sm sm:mx-5"
    >
      <p className="text-white/85">
        <strong className="font-semibold text-white">{t("title")}</strong> · {t("message")}
      </p>
      <Link
        href={`/players/${session.userId}/settings`}
        className="font-semibold text-secondary underline-offset-4 hover:underline"
      >
        {t("cta")}
      </Link>
    </section>
  );
}
