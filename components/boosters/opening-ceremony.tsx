"use client";

import { redirect } from "next/navigation";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useReducer,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
} from "react";
import { useLocale, useTranslations } from "next-intl";
import { CardPile } from "@/components/boosters/card-pile";
import { OpeningPack } from "@/components/boosters/opening-pack";
import { TradingCard } from "@/components/cards/trading-card";
import { Button } from "@/components/ui/button";
import { useRouter } from "@/i18n/navigation";
import type { RevealedCard } from "@/lib/boosters/enrich-drawn-cards";
import { glideTransform, type CardGeometry } from "@/lib/boosters/glide";
import { consumePendingReveal, isRevealPending } from "@/lib/boosters/pending-reveal";
import {
  ceremonyReducer,
  createCeremony,
  type Ceremony,
  type CeremonyAction,
  type CeremonyCard,
} from "@/lib/boosters/reveal-ceremony";
import { shopNoticeHref } from "@/lib/boosters/shop-notice";
import type { CatalogCard } from "@/lib/cards/types";

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
/** How long a drawn card glides from the pile still to draw into the pile already drawn. */
const SLIDE_MS = 680;
/** How long the pile glides from where the burst laid it out to its place beside the drawn pile. */
const HANDOFF_MS = 560;
/** How long each card glides from the drawn pile into the recap's fan, one a little after the other. */
const FAN_MS = 820;
const FAN_STAGGER_MS = 55;
const GLIDE_EASING = "cubic-bezier(0.22, 1, 0.36, 1)";

function subscribeToReducedMotion(onChange: () => void) {
  const query = window.matchMedia(REDUCED_MOTION);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/** How far the CSS `rotate` property turns a node, in degrees. */
function rotationOf(node: Element | null): number {
  if (!node) return 0;
  const value = getComputedStyle(node).rotate;
  return value && value !== "none" ? parseFloat(value) || 0 : 0;
}

/** Where a card shows on screen, for a card turned only by its parent (by `rotate`). */
function measure(node: HTMLElement, rotate = rotationOf(node.parentElement)): CardGeometry {
  const rect = node.getBoundingClientRect();
  return {
    x: rect.left + rect.width / 2,
    y: rect.top + rect.height / 2,
    // A turned box is wider than its card: its own width then, as nothing scales it.
    width: rotate === 0 ? rect.width : node.offsetWidth,
    rotate,
  };
}

/** Glides a card just laid out from where it showed into its place. */
function glide(node: HTMLElement, from: CardGeometry, duration: number, delay = 0) {
  return node.animate([{ transform: glideTransform(from, measure(node)) }, { transform: "none" }], {
    duration,
    delay,
    easing: GLIDE_EASING,
    fill: "backwards",
  });
}

type Flight = { key: string; from: CardGeometry };

type FanSpot = {
  card: RevealedCard & { quantity: number };
  /** The species' last card set aside, the one on top of the drawn pile: it carries the quantity. */
  main: CeremonyCard;
  /** Its other copies, which glide under it into the same place, then go. */
  copies: CeremonyCard[];
};

/** Each card of the recap's fan, with the drawn cards that glide into its place. */
function fanOf(ceremony: Ceremony): FanSpot[] {
  if (ceremony.phase !== "recap") return [];
  return ceremony.recap.map((card) => {
    const entries = ceremony.setAside.filter((entry) => entry.card.cardId === card.cardId);
    return { card, main: entries[entries.length - 1], copies: entries.slice(0, -1) };
  });
}

type Props = {
  drawId: string;
  /** The booster whose pack opens onto the pile. */
  boosterSlug: string;
  /** In drawn order: the ceremony stacks them in reveal order. */
  cards: RevealedCard[];
};

/** The face de carte of a drawn card; a face shows no farm rate. */
function faceOf({ cardId, ...card }: RevealedCard): CatalogCard {
  return {
    ...card,
    id: cardId,
    farm_rate_base: 0,
    image_from_wikimedia: card.image_from_wikimedia ?? false,
    image_author: card.image_author ?? null,
    image_source_url: card.image_source_url ?? null,
  };
}

/** The révélation of an ouverture the shop has just made in this tab, from its pack to its recap. */
export function OpeningCeremony({ drawId, boosterSlug, cards }: Props) {
  const t = useTranslations("Boosters");
  const tRarity = useTranslations("Catalog.rarity");
  const locale = useLocale();
  const router = useRouter();
  const reducedMotion = useSyncExternalStore(
    subscribeToReducedMotion,
    () => window.matchMedia(REDUCED_MOTION).matches,
    () => false,
  );
  // Read at the first render only: the marker is consumed after mount, so no later render may read
  // it again (each render after a click, StrictMode's second mount, a router refresh), or the
  // révélation would leave for the shop halfway through.
  const [shopJustOpenedIt] = useState(() => isRevealPending(drawId));
  const [ceremony, dispatch] = useReducer(ceremonyReducer, cards, createCeremony);
  // The recap waits out the last card's glide, then the cards glide out into its fan. Reduced
  // motion shows it at once. Derived, not set inside an effect: `recap` is the last phase, so only
  // the moment the recap may show needs a state, and once it has shown it stays (see below).
  const [glideDone, setGlideDone] = useState(false);
  const recapReady = ceremony.phase === "recap" && (reducedMotion || glideDone);
  const [copiesMerged, setCopiesMerged] = useState(false);
  const topCardRef = useRef<HTMLButtonElement>(null);
  const recapHeadingRef = useRef<HTMLHeadingElement>(null);
  const packPileRef = useRef<HTMLDivElement>(null);
  const pileRef = useRef<HTMLDivElement>(null);
  // Where the pack's pile lay when the pack gave way: null when it gave way before its burst,
  // undefined once the révélation's pile has taken over.
  const handoff = useRef<CardGeometry | null | undefined>(undefined);
  const pendingFlight = useRef<Flight | null>(null);
  const lastFlight = useRef<Animation | null>(null);
  const drawnNodes = useRef(new Map<string, HTMLDivElement>());
  const fanNodes = useRef(new Map<string, HTMLDivElement>());
  // Where each drawn card lay in the drawn pile, by its key, for the fan to take it from there.
  const fanSources = useRef(new Map<string, CardGeometry>());

  // Stable: the pack's timers and its Échap listener follow it.
  const dispatchFromPack = useCallback((action: CeremonyAction) => {
    if (action.type === "burst-done" || action.type === "skip") {
      const pile = packPileRef.current;
      handoff.current = pile ? measure(pile, 0) : null;
    }
    dispatch(action);
  }, []);

  useEffect(() => {
    consumePendingReveal(drawId);
  }, [drawId]);

  // The top card is only there once the pile replaces the pack: takes the focus the pack had.
  useEffect(() => {
    topCardRef.current?.focus();
  }, [ceremony.phase]);

  // The pile takes over from the burst's pile and glides from there to its place; when the pack
  // gave way before its burst, the pile rises where the pack stood.
  useLayoutEffect(() => {
    if (ceremony.phase !== "stack") return;
    const from = handoff.current;
    handoff.current = undefined;
    const pile = pileRef.current;
    if (from === undefined || !pile || reducedMotion) return;
    if (from) {
      glide(pile, from, HANDOFF_MS);
    } else {
      pile.animate(
        [
          { opacity: 0, transform: "scale(0.9)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 360, easing: GLIDE_EASING },
      );
    }
  }, [ceremony.phase, reducedMotion]);

  // The card just set aside is in the drawn pile: it glides there itself from the top of the pile.
  useLayoutEffect(() => {
    const flight = pendingFlight.current;
    if (!flight) return;
    const node = drawnNodes.current.get(flight.key);
    if (!node) return;
    pendingFlight.current = null;
    lastFlight.current = glide(node, flight.from, SLIDE_MS);
  }, [ceremony]);

  // Reduced motion already shows the recap (derived above); the next tick also records it, so the
  // recap stays if reduced motion is turned off afterwards. Otherwise it waits for the last card to
  // land, then notes where each drawn card lies before the fan replaces the piles.
  useEffect(() => {
    if (ceremony.phase !== "recap") return;
    if (reducedMotion) {
      const timeout = setTimeout(() => setGlideDone(true), 0);
      return () => clearTimeout(timeout);
    }
    let live = true;
    (lastFlight.current?.finished ?? Promise.resolve())
      .catch(() => undefined)
      .then(() => {
        if (!live) return;
        for (const [key, node] of drawnNodes.current) fanSources.current.set(key, measure(node));
        setGlideDone(true);
      });
    return () => {
      live = false;
    };
  }, [ceremony.phase, reducedMotion]);

  // Each card leaves the drawn pile for its place in the fan; the copies of a species merge under it.
  useLayoutEffect(() => {
    if (!recapReady || reducedMotion || fanSources.current.size === 0) return;
    const glides: Animation[] = [];
    fanOf(ceremony).forEach((spot, index) => {
      for (const entry of [...spot.copies, spot.main]) {
        const node = fanNodes.current.get(entry.key);
        const from = fanSources.current.get(entry.key);
        if (node && from) glides.push(glide(node, from, FAN_MS, index * FAN_STAGGER_MS));
      }
    });
    let live = true;
    Promise.allSettled(glides.map((animation) => animation.finished)).then(() => {
      if (!live) return;
      fanSources.current.clear();
      setCopiesMerged(true);
    });
    return () => {
      live = false;
      for (const animation of glides) animation.cancel();
    };
  }, [recapReady, reducedMotion, ceremony]);

  // The heading is only there once the recap replaces the piles.
  useEffect(() => {
    if (recapReady) recapHeadingRef.current?.focus();
  }, [recapReady]);

  // A refresh, a direct link, a new tab or a Forward: the cards are in the collection already. On
  // a full load this runs on the server, which redirects before sending the page.
  if (!shopJustOpenedIt) redirect(shopNoticeHref(locale, "already-opened"));

  if (ceremony.phase === "pack") {
    return (
      <OpeningPack
        ceremony={ceremony}
        dispatch={dispatchFromPack}
        slug={boosterSlug}
        pileRef={packPileRef}
      />
    );
  }

  if (ceremony.phase === "recap" && recapReady) {
    const showCopies = !reducedMotion && !copiesMerged;
    const fanRef = (key: string) => (node: HTMLDivElement | null) => {
      if (node) fanNodes.current.set(key, node);
      else fanNodes.current.delete(key);
    };
    return (
      <section className="opening-stage opening-recap">
        <h2
          ref={recapHeadingRef}
          tabIndex={-1}
          className="opening-recap-fade text-lg font-bold uppercase tracking-tight outline-none"
        >
          {t("recapTitle")}
        </h2>
        <ul
          className="opening-fan"
          style={{ "--count": ceremony.recap.length } as CSSProperties}
        >
          {fanOf(ceremony).map(({ card, main, copies }, index) => (
            <li key={card.cardId} style={{ "--i": index } as CSSProperties}>
              {showCopies &&
                copies.map((entry) => (
                  <div key={entry.key} ref={fanRef(entry.key)} aria-hidden className="absolute inset-0">
                    <TradingCard card={faceOf(entry.card)} priorityImage />
                  </div>
                ))}
              <div ref={fanRef(main.key)} className="relative">
                <TradingCard card={faceOf(card)} quantity={card.quantity} priorityImage />
              </div>
            </li>
          ))}
        </ul>
        <Button className="opening-recap-fade" onClick={() => router.back()}>
          {t("continue")}
        </Button>
      </section>
    );
  }

  const setAside = ceremony.setAside;
  const stack = ceremony.phase === "stack" ? ceremony.stack : [];
  const top = stack[0];
  const position = setAside.length + (top ? 1 : 0);
  const total = setAside.length + stack.length;

  function drawTopCard() {
    if (!top) return;
    const node = topCardRef.current;
    if (top.faceUp && node && !reducedMotion) {
      pendingFlight.current = { key: top.key, from: measure(node, 0) };
    }
    dispatch({ type: "click" });
  }

  return (
    <div className="opening-stage">
      {top && (
        <p aria-live="polite" className="sr-only">
          {top.faceUp ? `${top.card.name}, ${tRarity(top.card.rarity)}` : ""}
        </p>
      )}
      <div className="opening-piles">
        <ul aria-label={t("setAsideList")} className="opening-drawn">
          {setAside.map((entry, index) => (
            <li
              key={entry.key}
              className="opening-drawn-slot"
              style={{ "--i": index, zIndex: index + 1 } as CSSProperties}
            >
              <div
                className="h-full"
                ref={(node) => {
                  if (node) drawnNodes.current.set(entry.key, node);
                  else drawnNodes.current.delete(entry.key);
                }}
              >
                <TradingCard card={faceOf(entry.card)} priorityImage />
              </div>
            </li>
          ))}
        </ul>
        <div className="opening-draw">
          {top ? (
            <CardPile ref={pileRef} under={stack.length - 1} className="reveal-pile">
              <button
                ref={topCardRef}
                type="button"
                aria-label={
                  top.faceUp
                    ? t("setAsideCard", { name: top.card.name, position, total })
                    : t("turnCard", { position, total })
                }
                onClick={drawTopCard}
                // A held Enter repeats: only its first press turns or sets aside the card.
                onKeyDown={(event) => {
                  if (event.key === "Enter" && event.repeat) event.preventDefault();
                }}
                className="block w-full rounded-[6%/4%] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              >
                {top.faceUp ? (
                  <div className="reveal-turn">
                    <TradingCard card={faceOf(top.card)} priorityImage />
                  </div>
                ) : (
                  <TradingCard side="back" priorityImage />
                )}
              </button>
            </CardPile>
          ) : (
            // The last card is on its way to the drawn pile: the pile's halo dies down behind it.
            <div className="opening-draw-slot" aria-hidden>
              <div className="card-pile-halo opening-halo-out" />
            </div>
          )}
          {/* Keeps its height once the pile is empty, so nothing moves while the last card glides. */}
          <div aria-hidden className="opening-caption space-y-1 text-center">
            {top && (
              <>
                <p className="text-sm font-semibold tabular-nums text-foreground">
                  {t("cardCounter", { position, total })}
                </p>
                <p className="text-sm text-muted">
                  {top.faceUp ? t("setAsideHint") : t("turnHint")}
                </p>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
