import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ImageFocusEditor } from "@/components/cards/image-focus-editor";
import { listCatalogCards } from "@/server/cards/queries";

type Props = { params: Promise<{ locale: string }> };

/** Re-centre the art of each card on the animal. Local development only. */
export default async function DevCardFocusPage({ params }: Props) {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }

  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("DevCardFocus");
  const cards = (await listCatalogCards(locale)).filter((card) => card.image_path);

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6">
      <h1 className="text-2xl font-bold text-brand-strong">{t("title")}</h1>
      <p className="mt-2 text-sm text-muted">{t("subtitle")}</p>
      <ul className="mt-8 space-y-4">
        {cards.map((card) => (
          <ImageFocusEditor key={card.id} card={card} />
        ))}
      </ul>
    </div>
  );
}
