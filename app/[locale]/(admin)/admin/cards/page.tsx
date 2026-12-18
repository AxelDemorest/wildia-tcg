import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { CardFocusEditor } from "@/components/admin/card-focus-editor";
import { CARD_FOCUS_ROLE } from "@/lib/admin/set-card-image-focus";
import { listCatalogCards } from "@/server/cards/queries";
import { requireStaff } from "@/server/auth/require-staff";
import { staffPageMetadata } from "@/server/auth/staff-metadata";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  return staffPageMetadata(locale, "cards");
}

/** Places the focal point of each card illustration. Super administrateur only. */
export default async function AdminCardFocusPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireStaff(locale, `/${locale}/admin/cards`, CARD_FOCUS_ROLE);
  const t = await getTranslations("Admin.cards");

  let cards: Awaited<ReturnType<typeof listCatalogCards>> = [];
  let failed = false;
  try {
    cards = (await listCatalogCards(locale, { includeUnobtainable: true })).filter(
      (card) => card.image_path,
    );
  } catch (error) {
    console.error("Admin card focus: reading the catalogue failed.", error);
    failed = true;
  }

  const labels = {
    save: t("save"),
    reset: t("reset"),
    saved: t("saved"),
    error: t("error"),
  };

  return (
    <>
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl/8 font-semibold text-admin-ink lg:text-[28px]/9">{t("title")}</h1>
        <p className="text-admin-muted">{t("subtitle")}</p>
      </header>
      {failed ? (
        <p className="rounded-xl border border-admin-line bg-white p-4">{t("loadFailed")}</p>
      ) : cards.length === 0 ? (
        <p className="rounded-xl border border-admin-line bg-white p-4">{t("empty")}</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {cards.map((card) => (
            <CardFocusEditor
              key={card.id}
              card={card}
              labels={labels}
              pickLabel={t("pick", { name: card.name })}
            />
          ))}
        </ul>
      )}
    </>
  );
}
