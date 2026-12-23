import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { CatalogFilters } from "@/components/cards/catalog-filters";
import { CollectionEconomyBanner } from "@/components/collection/collection-economy-banner";
import { CollectionPagination } from "@/components/collection/collection-pagination";
import { CollectionRarityFarm } from "@/components/collection/collection-rarity-farm";
import { CollectionSort } from "@/components/collection/collection-sort";
import { TradingCard } from "@/components/cards/trading-card";
import { Surface } from "@/components/ui/surface";
import { Link } from "@/i18n/navigation";
import { countByRarity } from "@/lib/cards/rarity";
import { CARD_RARITIES, type CardRarity } from "@/lib/cards/types";
import {
  COLLECTION_PAGE_SIZE,
  paginateCollection,
  parseCollectionPage,
  type CollectionSortOption,
} from "@/lib/inventory/collection";
import { knownLocaleOrDefault } from "@/i18n/routing";
import { PLAYER_ID_RE } from "@/lib/profiles/hub";
import { getRequestUser } from "@/server/auth/require-user";
import { listUserCollection } from "@/server/inventory/queries";
import { visiblePalierTagForProfile } from "@/server/paliers/queries";
import { getPublicProfileForViewer } from "@/server/profiles/queries";

const CARD_GRID =
  "grid grid-cols-2 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5";

type Props = {
  params: Promise<{ locale: string; id: string }>;
  searchParams: Promise<{ sort?: string; page?: string; rarity?: string }>;
};

function parseRarity(value: string | undefined): CardRarity | null {
  if (!value) return null;
  return CARD_RARITIES.includes(value as CardRarity) ? (value as CardRarity) : null;
}

function parseSort(value: string | undefined): CollectionSortOption {
  if (value === "name" || value === "quantity") return value;
  return "rarity";
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  if (!PLAYER_ID_RE.test(id)) return { title: "Collection" };
  return { title: "Collection" };
}

export default async function PlayerCollectionPage({ params, searchParams }: Props) {
  const { locale, id } = await params;
  const { sort: sortParam, page: pageParam, rarity: rarityParam } = await searchParams;
  setRequestLocale(locale);
  const t = await getTranslations("Collection");
  const tProfile = await getTranslations("Profile");

  if (!PLAYER_ID_RE.test(id)) notFound();

  const viewer = await getRequestUser();
  const profile = await getPublicProfileForViewer(id, viewer?.id ?? null).catch(() => null);
  if (!profile) notFound();

  const isOwn = viewer?.id === profile.id;
  const sort = parseSort(sortParam);
  const rarity = parseRarity(rarityParam);

  let cards: Awaited<ReturnType<typeof listUserCollection>> = [];
  let loadError: string | null = null;

  try {
    cards = await listUserCollection(profile.id, locale, sort);
  } catch (e) {
    loadError = e instanceof Error ? e.message : t("errorLoad");
  }

  const visible = rarity ? cards.filter((card) => card.rarity === rarity) : cards;
  const pageCount = Math.max(1, Math.ceil(visible.length / COLLECTION_PAGE_SIZE));
  const page = parseCollectionPage(pageParam, pageCount);
  const { items: pageItems } = paginateCollection(visible, page);

  const displayName = profile.display_name ?? tProfile("anonymousName");
  const palierTag = isOwn
    ? null
    : await visiblePalierTagForProfile({
        profileId: profile.id,
        viewerId: viewer?.id ?? null,
        locale: knownLocaleOrDefault(locale),
      });
  const visitorTitle = t("titleVisitor", { name: displayName });

  return (
    <div className="flex w-full flex-col gap-5">
      <header data-tour="collection" className="space-y-1">
        <h2 className="text-2xl font-extrabold uppercase tracking-tight text-foreground">
          {isOwn ? t("title") : palierTag ? `${visitorTitle} · ${palierTag}` : visitorTitle}
        </h2>
        <p className="text-sm text-muted">
          {isOwn ? t("subtitle") : t("subtitleVisitor")}
        </p>
      </header>

      {isOwn && (
        <div data-tour="farm">
          <CollectionEconomyBanner userId={profile.id} />
        </div>
      )}

      {loadError ? (
        <Surface className="p-6 text-center text-sm text-red-300">{loadError}</Surface>
      ) : cards.length === 0 ? (
        <Surface className="p-10 text-center">
          <p className="text-lg font-medium text-foreground">
            {isOwn ? t("emptyTitle") : t("emptyTitleVisitor")}
          </p>
          <p className="mt-2 text-sm text-muted">{isOwn ? t("emptyBody") : t("emptyBodyVisitor")}</p>
          {isOwn && (
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                href="/cards"
                className="rounded-md border border-border bg-white/[0.03] px-4 py-2 text-sm font-medium transition hover:border-border-strong hover:bg-white/[0.06]"
              >
                {t("ctaCatalog")}
              </Link>
              <Link
                href="/boosters"
                className="rounded-md bg-brand px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-strong"
              >
                {t("ctaBoosters")}
              </Link>
            </div>
          )}
        </Surface>
      ) : (
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
          <aside className="flex w-full shrink-0 flex-col gap-4 lg:w-52">
            <Suspense fallback={<p className="text-sm text-muted">{t("loadingSort")}</p>}>
              <CatalogFilters counts={countByRarity(cards)} />
              <CollectionSort />
            </Suspense>
            {isOwn && <CollectionRarityFarm />}
          </aside>
          {visible.length === 0 ? (
            <Surface className="min-w-0 flex-1 p-10 text-center">
              <p className="font-medium text-foreground">{t("emptyTitle")}</p>
              <p className="mt-2 text-sm text-muted">{t("emptyBody")}</p>
            </Surface>
          ) : (
            <div className="flex min-w-0 flex-1 flex-col gap-5">
              <ul className={CARD_GRID}>
                {pageItems.map((card, index) => (
                  <li key={card.id} className="min-w-0">
                    <TradingCard
                      card={card}
                      href={`/cards/${card.slug}`}
                      quantity={card.quantity}
                      priorityImage={index < 4}
                    />
                  </li>
                ))}
              </ul>
              <Suspense fallback={null}>
                <CollectionPagination page={page} pageCount={pageCount} />
              </Suspense>
            </div>
          )}
        </div>
      )}
    </div>
  );
}