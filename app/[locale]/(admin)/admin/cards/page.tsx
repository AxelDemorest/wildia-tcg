import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { CardArtEditor } from "@/components/admin/card-art-editor";
import { CardArtSearch } from "@/components/admin/card-art-search";
import { TradingCard } from "@/components/cards/trading-card";
import { Link } from "@/i18n/navigation";
import {
  filterCatalogCards,
  parseCardSearchTerm,
  parseSelectedCardId,
} from "@/lib/admin/catalog-card-search";
import { CARD_FOCUS_ROLE } from "@/lib/admin/set-card-image-focus";
import { PIXABAY_HOME_URL, pixabayLicenseUrl } from "@/lib/cards/wikimedia-credit";
import type { AdminCatalogCard } from "@/lib/cards/types";
import { requireStaff } from "@/server/auth/require-staff";
import { staffPageMetadata } from "@/server/auth/staff-metadata";
import { getAdminCatalogCardById, listAdminCatalogCards } from "@/server/cards/queries";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const CARD_GRID =
  "grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4 xl:grid-cols-5";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  return staffPageMetadata(locale, "cards");
}

function searchHref(term: string, cardId?: string) {
  const query: Record<string, string> = {};
  if (term) query.q = term;
  if (cardId) query.card = cardId;
  return { pathname: "/admin/cards" as const, query };
}

/** Search a card, then re-centre, replace or rename its illustration. Super administrateur only. */
export default async function AdminCardFocusPage({ params, searchParams }: Props) {
  const { locale } = await params;
  const raw = await searchParams;
  setRequestLocale(locale);
  await requireStaff(locale, `/${locale}/admin/cards`, CARD_FOCUS_ROLE);
  const t = await getTranslations("Admin.cards");
  const term = parseCardSearchTerm(raw.q);
  const selectedId = parseSelectedCardId(raw.card);

  let cards: AdminCatalogCard[] = [];
  let selected: AdminCatalogCard | null = null;
  let failed = false;
  try {
    cards = await listAdminCatalogCards(locale);
    if (selectedId) {
      selected =
        cards.find((card) => card.id === selectedId) ??
        (await getAdminCatalogCardById(locale, selectedId));
    }
  } catch (error) {
    console.error("Admin card illustrations: reading the catalogue failed.", error);
    failed = true;
  }

  const results = filterCatalogCards(cards, term);

  return (
    <>
      <header className="flex flex-col gap-1 text-center">
        <h1 className="text-2xl/8 font-semibold text-admin-ink lg:text-[28px]/9">{t("title")}</h1>
        <p className="text-admin-muted">{t("subtitle")}</p>
      </header>
      <CardArtSearch
        action={`/${locale}/admin/cards`}
        term={term}
        label={t("search")}
        submitLabel={t("searchSubmit")}
      />
      {failed ? (
        <p className="rounded-xl border border-admin-line bg-white p-4">{t("loadFailed")}</p>
      ) : selected ? (
        <div className="flex flex-col gap-4">
          {term && (
            <p>
              <Link
                href={searchHref(term)}
                className="text-sm font-medium text-brand-strong underline"
              >
                {t("backToResults")}
              </Link>
            </p>
          )}
          <CardArtEditor
            card={selected}
            labels={{
              pick: t("pick", { name: selected.name }),
              save: t("save"),
              reset: t("reset"),
              saved: t("saved"),
              error: t("error"),
              noImage: t("noImage"),
              renameTitle: t("renameTitle"),
              nameFr: t("nameFr"),
              nameEn: t("nameEn"),
              rename: t("rename"),
              renamed: t("renamed"),
              creditTitle: t("creditTitle"),
              wikimedia: t("wikimedia"),
              author: t("author"),
              sourceUrl: t("sourceUrl"),
              creditSave: t("creditSave"),
              creditSaved: t("creditSaved"),
              photo: t("photo"),
              license: t("license"),
              source: t("source"),
              adaptedWebp: t("adaptedWebp"),
              pixabay: t("pixabay"),
              pixabayLicense: t("pixabayLicense"),
              pixabayHomeUrl: PIXABAY_HOME_URL,
              pixabayLicenseUrl: pixabayLicenseUrl(locale),
              replaceTitle: t("replaceTitle"),
              replaceHelp: t("replaceHelp"),
              file: t("file"),
              replace: t("replace"),
              replaced: t("replaced"),
              invalidType: t("invalidType"),
              tooLarge: t("tooLarge"),
            }}
          />
        </div>
      ) : term === "" ? (
        <p className="text-center text-admin-muted">{t("searchHint")}</p>
      ) : results.length === 0 ? (
        <p className="rounded-xl border border-admin-line bg-white p-4 text-center">{t("empty")}</p>
      ) : (
        <ul className={CARD_GRID}>
          {results.map((card) => (
            <li key={card.id} className="min-w-0">
              <Link
                href={searchHref(term, card.id)}
                className="block rounded-[6%/4%] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
                aria-label={t("open", { name: card.name })}
              >
                <TradingCard card={card} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
