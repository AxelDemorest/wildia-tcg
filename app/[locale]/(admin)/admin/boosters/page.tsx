import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { BoosterPack } from "@/components/boosters/booster-pack";
import { boosterName } from "@/lib/admin/booster-name";
import { formatCount } from "@/lib/admin/format-count";
import { boosterGallery } from "@/lib/boosters/booster-pack";
import { knownLocaleOrDefault } from "@/lib/auth/return-to";
import { loadActiveBoosters } from "@/server/boosters/definitions";
import { requireStaff } from "@/server/auth/require-staff";
import { staffPageMetadata } from "@/server/auth/staff-metadata";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  return staffPageMetadata(locale, "boosters");
}

/** Every booster drawing, at rest, for comparing the palettes. Open to every membre équipe. */
export default async function AdminBoostersPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireStaff(locale, `/${locale}/admin/boosters`);
  const [t, tPack, tBoosters] = await Promise.all([
    getTranslations("Admin.boosters"),
    getTranslations("Boosters.pack"),
    getTranslations("Boosters"),
  ]);
  const appLocale = knownLocaleOrDefault(locale);

  let failed = false;
  let rows: Awaited<ReturnType<typeof loadActiveBoosters>> = [];
  try {
    rows = await loadActiveBoosters();
  } catch (error) {
    console.error("Admin boosters: reading the boosters failed.", error);
    failed = true;
  }

  return (
    <>
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl/8 font-semibold text-admin-ink lg:text-[28px]/9">{t("title")}</h1>
        <p className="text-admin-muted">{t("subtitle")}</p>
      </header>
      {failed && (
        <p className="rounded-xl border border-admin-line bg-white p-4">{t("loadFailed")}</p>
      )}
      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {boosterGallery(rows).map((booster) => (
          <li
            key={booster.slug}
            className="flex flex-col rounded-xl border border-admin-line bg-white"
          >
            <div className="booster-pack-stage flex justify-center rounded-t-xl bg-[#0b0d0c] px-4 py-8">
              <BoosterPack slug={booster.slug} cardCount={booster.slots} state="idle" />
            </div>
            <div className="flex flex-col gap-0.5 px-4 py-3">
              <h2 className="font-display text-lg/6 font-semibold text-admin-ink">
                {boosterName(booster.slug, tPack)}
              </h2>
              {booster.costCoins !== null && (
                <p className="text-admin-muted">
                  {tBoosters("cost", { amount: formatCount(booster.costCoins, appLocale) })}
                </p>
              )}
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
