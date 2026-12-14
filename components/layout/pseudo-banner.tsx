import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { getRequestUser } from "@/server/auth/require-user";
import { getOwnProfile } from "@/server/profiles/queries";

/**
 * Invites a signed-in player without a display name to choose one, on every page of the site.
 * Nothing for a visitor, for a player who has a pseudo, or when the profile cannot be read.
 */
export async function PseudoBanner() {
  const user = await getRequestUser();
  if (!user) return null;
  const profile = await getOwnProfile(user.id).catch(() => null);
  if (!profile || profile.display_name?.trim()) return null;

  const t = await getTranslations("Profile.pseudoBanner");
  return (
    <section
      data-pseudo-banner
      aria-label={t("title")}
      className="mx-3 mt-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-md border border-secondary/30 bg-secondary/10 px-4 py-2.5 text-sm sm:mx-5"
    >
      <p className="text-white/85">
        <strong className="font-semibold text-white">{t("title")}</strong> · {t("message")}
      </p>
      <Link
        href={`/players/${user.id}/settings`}
        className="font-semibold text-secondary underline-offset-4 hover:underline"
      >
        {t("cta")}
      </Link>
    </section>
  );
}
