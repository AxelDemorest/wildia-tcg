"use client";

import { useLayoutEffect, useMemo, useRef, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { TradingCard } from "@/components/cards/trading-card";
import { FilterGroup, FilterRow } from "@/components/cards/filter-sidebar";
import { chipClass } from "@/components/ui/chip";
import { SearchIcon } from "@/components/ui/icons";
import type { CatalogCard, CardRarity } from "@/lib/cards/types";
import { CARD_RARITIES } from "@/lib/cards/types";
import { paginateCollection } from "@/lib/inventory/collection";
import {
  SHOWCASE_SLOT_COUNT,
  assignShowcaseCard,
  type ShowcaseSlotView,
} from "@/lib/profiles/showcase";
import { useRouter } from "@/i18n/navigation";
import { saveShowcaseSlot } from "@/server/actions/showcase";

const PICKER_PAGE_SIZE = 12;
const RARITIES_DESC = [...CARD_RARITIES].reverse();
const CLOSE_FALLBACK_MS = 260;

const DIAMOND: Record<CardRarity, string> = {
  mythic: "bg-fuchsia-300",
  legendary: "bg-amber-300",
  epic: "bg-violet-400",
  rare: "bg-sky-400",
  uncommon: "bg-emerald-400",
  common: "bg-zinc-400",
};

type Props = {
  locale: string;
  slots: ShowcaseSlotView[];
  ownedCards: CatalogCard[];
};

function slotsFromViews(slots: ShowcaseSlotView[]): (string | null)[] {
  return Array.from({ length: SHOWCASE_SLOT_COUNT }, (_, index) => {
    const entry = slots.find((item) => item.slot === index + 1);
    return entry?.card?.id ?? null;
  });
}

function viewsFromIds(ids: (string | null)[], ownedCards: CatalogCard[]): ShowcaseSlotView[] {
  const byId = new Map(ownedCards.map((card) => [card.id, card]));
  return ids.map((cardId, index) => ({
    slot: index + 1,
    card: cardId ? (byId.get(cardId) ?? null) : null,
  }));
}

/** Edit the six showcase slots: pick a slot, then a card from the binder. */
export function ShowcaseEditor({ locale, slots, ownedCards }: Props) {
  const t = useTranslations("Profile.showcase");
  const tCatalog = useTranslations("Catalog");
  const tCollection = useTranslations("Collection");
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancelCloseRef = useRef<(() => void) | null>(null);
  const [open, setOpen] = useState(false);
  const [present, setPresent] = useState(false);
  const [views, setViews] = useState(slots);
  const [editingSlot, setEditingSlot] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const [rarity, setRarity] = useState<CardRarity | null>(null);
  const [page, setPage] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function cancelClose() {
    cancelCloseRef.current?.();
    cancelCloseRef.current = null;
  }

  function openDialog() {
    cancelClose();
    setViews(slots);
    setEditingSlot(null);
    setQuery("");
    setRarity(null);
    setPage(1);
    setError(null);
    setPresent(true);
    setOpen(true);
  }

  function releaseAfterClose() {
    cancelClose();
    const dialog = dialogRef.current;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!dialog || reduce) {
      setPresent(false);
      return;
    }

    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      dialog.removeEventListener("transitionend", onEnd);
      window.clearTimeout(timer);
      if (cancelCloseRef.current === cancel) cancelCloseRef.current = null;
      setPresent(false);
    };
    const onEnd = (event: TransitionEvent) => {
      if (event.target !== dialog || event.propertyName !== "opacity") return;
      finish();
    };
    const cancel = () => {
      settled = true;
      dialog.removeEventListener("transitionend", onEnd);
      window.clearTimeout(timer);
      if (cancelCloseRef.current === cancel) cancelCloseRef.current = null;
    };
    const timer = window.setTimeout(finish, CLOSE_FALLBACK_MS);
    dialog.addEventListener("transitionend", onEnd);
    cancelCloseRef.current = cancel;
  }

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  useLayoutEffect(() => {
    return () => {
      cancelCloseRef.current?.();
    };
  }, []);

  useLayoutEffect(() => {
    if (!present) return;
    const html = document.documentElement;
    const body = document.body;
    const scrollY = window.scrollY;
    const previous = {
      htmlOverflow: html.style.overflow,
      bodyOverflow: body.style.overflow,
      bodyPosition: body.style.position,
      bodyTop: body.style.top,
      bodyWidth: body.style.width,
    };
    html.style.overflow = "hidden";
    body.style.overflow = "hidden";
    body.style.position = "fixed";
    body.style.top = `-${scrollY}px`;
    body.style.width = "100%";
    return () => {
      html.style.overflow = previous.htmlOverflow;
      body.style.overflow = previous.bodyOverflow;
      body.style.position = previous.bodyPosition;
      body.style.top = previous.bodyTop;
      body.style.width = previous.bodyWidth;
      window.scrollTo(0, scrollY);
    };
  }, [present]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase(locale);
    return ownedCards.filter((card) => {
      if (rarity && card.rarity !== rarity) return false;
      if (!needle) return true;
      return card.name.toLocaleLowerCase(locale).includes(needle);
    });
  }, [ownedCards, query, rarity, locale]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PICKER_PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const { items: pageItems } = paginateCollection(filtered, safePage, PICKER_PAGE_SIZE);

  function chooseSlot(slot: number) {
    setEditingSlot(slot);
    setQuery("");
    setRarity(null);
    setPage(1);
    setError(null);
  }

  function applyCard(cardId: string | null) {
    if (!editingSlot || pending) return;
    const previous = views;
    const nextIds = assignShowcaseCard(slotsFromViews(views), editingSlot, cardId);
    setViews(viewsFromIds(nextIds, ownedCards));
    setError(null);
    startTransition(async () => {
      const result = await saveShowcaseSlot({ locale, slot: editingSlot, cardId });
      if (!result.ok) {
        setViews(previous);
        setError(t(`error.${result.message}`));
        return;
      }
      setEditingSlot(null);
      router.refresh();
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={openDialog}
        className="text-sm font-semibold text-secondary transition hover:text-white"
      >
        {t("edit")}
      </button>
      <dialog
        ref={dialogRef}
        aria-labelledby="showcase-editor-title"
        aria-describedby="showcase-editor-description"
        onClose={() => {
          setOpen(false);
          releaseAfterClose();
        }}
        onClick={(event) => {
          if (event.target === dialogRef.current) setOpen(false);
        }}
        className="showcase-editor-dialog m-auto max-h-[calc(100dvh-2rem)] w-[min(64rem,calc(100%-1.5rem))] max-w-[calc(100%-1.5rem)] flex-col overflow-hidden rounded-xl border border-white/10 bg-background p-5 text-left text-foreground shadow-[0_24px_48px_-20px_rgb(0_0_0/0.8)] open:flex"
      >
        {present ? (
          <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-hidden">
            <div className="flex shrink-0 items-start justify-between gap-3">
              <div className="min-w-0 space-y-1">
                <h2 id="showcase-editor-title" className="text-base font-semibold text-foreground">
                  {editingSlot ? t("pickTitle", { slot: editingSlot }) : t("editTitle")}
                </h2>
                <p id="showcase-editor-description" className="text-xs text-muted">
                  {editingSlot ? t("pickDescription") : t("editDescription")}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-md px-2 py-1 text-sm text-muted transition hover:text-white"
              >
                {t("close")}
              </button>
            </div>

            {error && (
              <p className="shrink-0 text-sm text-red-300" role="alert">
                {error}
              </p>
            )}

            {editingSlot === null ? (
              <ul className="grid min-h-0 flex-1 grid-cols-2 gap-3 overflow-y-auto md:grid-cols-6 md:overflow-visible">
                {views.map((entry) => (
                  <li key={entry.slot}>
                    <button
                      type="button"
                      onClick={() => chooseSlot(entry.slot)}
                      aria-label={t("slotLabel", { slot: entry.slot })}
                      className="flex w-full flex-col gap-2 rounded-lg bg-white/[0.04] p-2 text-left transition hover:bg-white/[0.07] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                    >
                      <span className="text-xs font-semibold text-muted">
                        {t("slotLabel", { slot: entry.slot })}
                      </span>
                      {entry.card ? (
                        <TradingCard card={entry.card} />
                      ) : (
                        <span className="grid aspect-[2/3] place-items-center rounded-md bg-black/30 text-center text-xs text-muted">
                          {t("emptySlot")}
                        </span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-hidden">
                <div className="flex shrink-0 flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setEditingSlot(null)}
                    className="text-sm font-semibold text-secondary transition hover:text-white"
                  >
                    {t("backToSlots")}
                  </button>
                  {views.find((entry) => entry.slot === editingSlot)?.card && (
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => applyCard(null)}
                      className="text-sm font-semibold text-muted transition hover:text-white disabled:opacity-50"
                    >
                      {t("clearSlot")}
                    </button>
                  )}
                </div>
                <label className="relative block shrink-0">
                  <span className="sr-only">{t("searchLabel")}</span>
                  <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
                  <input
                    type="search"
                    value={query}
                    onChange={(event) => {
                      setQuery(event.target.value);
                      setPage(1);
                    }}
                    placeholder={t("searchPlaceholder")}
                    className="w-full rounded-lg bg-white/[0.04] py-2.5 pr-3 pl-10 text-sm text-white placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-brand/30"
                  />
                </label>
                <div className="flex min-h-0 flex-1 flex-row items-stretch gap-4 overflow-hidden">
                  <aside className="hidden w-32 shrink-0 md:block md:w-44">
                    <FilterGroup title={tCatalog("filterLabel")}>
                      <FilterRow
                        active={rarity === null}
                        onClick={() => {
                          setRarity(null);
                          setPage(1);
                        }}
                        label={t("filterAll")}
                      />
                      {RARITIES_DESC.map((value) => (
                        <FilterRow
                          key={value}
                          active={rarity === value}
                          onClick={() => {
                            setRarity(value);
                            setPage(1);
                          }}
                          label={tCatalog(`rarity.${value}`)}
                          marker={
                            <span
                              aria-hidden
                              className={`size-2 shrink-0 rotate-45 rounded-[1px] ${DIAMOND[value]}`}
                            />
                          }
                        />
                      ))}
                    </FilterGroup>
                  </aside>
                  <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-4">
                    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
                      {pageItems.length === 0 ? (
                        <p className="text-sm text-muted">{t("noCards")}</p>
                      ) : (
                        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                          {pageItems.map((card) => (
                            <li key={card.id}>
                              <button
                                type="button"
                                disabled={pending}
                                onClick={() => applyCard(card.id)}
                                aria-label={t("chooseCard", { name: card.name })}
                                className="block w-full rounded-[6%/4%] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:opacity-60"
                              >
                                <TradingCard card={card} />
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                    {pageCount > 1 && (
                      <nav
                        aria-label={tCollection("paginationLabel")}
                        className="flex shrink-0 flex-wrap items-center justify-center gap-2"
                      >
                        <button
                          type="button"
                          disabled={safePage <= 1}
                          onClick={() => setPage(safePage - 1)}
                          className={chipClass(false)}
                        >
                          {tCollection("paginationPrev")}
                        </button>
                        <span className="px-2 text-sm tabular-nums text-muted">
                          {tCollection("paginationStatus", { page: safePage, pageCount })}
                        </span>
                        <button
                          type="button"
                          disabled={safePage >= pageCount}
                          onClick={() => setPage(safePage + 1)}
                          className={chipClass(false)}
                        >
                          {tCollection("paginationNext")}
                        </button>
                      </nav>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        ) : null}
      </dialog>
    </>
  );
}
