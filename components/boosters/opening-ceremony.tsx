"use client";

import { redirect } from "next/navigation";
import {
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
import { consumePendingReveal, isRevealPending } from "@/lib/boosters/pending-reveal";
import {
  ceremonyReducer,
  createCeremony,
  type CeremonyCard,
} from "@/lib/boosters/reveal-ceremony";
import { shopNoticeHref } from "@/lib/boosters/shop-notice";
import type { CatalogCard } from "@/lib/cards/types";

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
/** How long a drawn card glides from the pile still to draw into the pile already drawn. */
const SLIDE_MS = 680;

function subscribeToReducedMotion(onChange: () => void) {
  const query = window.matchMedia(REDUCED_MOTION);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

type Flight = {
  key: string;
  from: DOMRect;
  card: CeremonyCard;
};

type Ghost = Flight & { to: DOMRect };

type Props = {
  drawId: string;
  /** The booster whose pack opens onto the pile. */
  boosterSlug: string;
  /** In drawn order: the ceremony stacks them in reveal order. */
  cards: RevealedCard[];
};

/** The face de carte of a drawn card; a face shows no farm rate. */
function faceOf({ cardId, ...card }: RevealedCard): CatalogCard {
  return { ...card, id: cardId, farm_rate_base: 0 };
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
  const [ghost, setGhost] = useState<Ghost | null>(null);
  // The recap waits out the last card's glide, then fades in. Reduced motion shows it at once.
  const [recapSlideDone, setRecapSlideDone] = useState(false);
  // Derived, not set inside an effect: `recap` is the last phase, so only the moment the recap may
  // show needs a state, and once it has shown it stays (see the effect below).
  const [glideDone, setGlideDone] = useState(false);
  const recapReady = ceremony.phase === "recap" && (reducedMotion || glideDone);
  const topCardRef = useRef<HTMLButtonElement>(null);
  const recapHeadingRef = useRef<HTMLHeadingElement>(null);
  const pendingFlight = useRef<Flight | null>(null);
  const drawnNodes = useRef(new Map<string, HTMLDivElement>());
  const ghostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    consumePendingReveal(drawId);
  }, [drawId]);

  // The top card is only there once the pile replaces the pack: takes the focus the pack had.
  useEffect(() => {
    topCardRef.current?.focus();
  }, [ceremony.phase]);

  // The recap waits for the slide to end, unless motion is reduced; leaving the recap resets the wait.
  useEffect(() => {
    if (ceremony.phase !== "recap" || reducedMotion) return;
    const timeout = setTimeout(() => setRecapSlideDone(true), SLIDE_MS);
    return () => {
      clearTimeout(timeout);
      setRecapSlideDone(false);
    };
  }, [ceremony.phase, reducedMotion]);
  const recapReady = ceremony.phase === "recap" && (reducedMotion || recapSlideDone);

  // The heading is only there once the recap replaces the piles.
  useEffect(() => {
    if (recapReady) recapHeadingRef.current?.focus();
  }, [recapReady]);

  // The card just set aside is in the left pile: measure where it landed and glide a copy there.
  useLayoutEffect(() => {
    const flight = pendingFlight.current;
    if (!flight) return;
    const node = drawnNodes.current.get(flight.key);
    if (!node) return;
    pendingFlight.current = null;
    if (reducedMotion) return;
    const to = node.getBoundingClientRect();
    if (to.width === 0) return;
    node.style.opacity = "0";
    setGhost({ ...flight, to });
  }, [ceremony, reducedMotion]);

  useLayoutEffect(() => {
    const node = ghostRef.current;
    if (!node || !ghost) return;
    const dx = ghost.from.left - ghost.to.left;
    const dy = ghost.from.top - ghost.to.top;
    const sx = ghost.from.width / Math.max(ghost.to.width, 1);
    const sy = ghost.from.height / Math.max(ghost.to.height, 1);
    node.style.transformOrigin = "top left";
    node.style.transform = `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`;
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        node.classList.add("opening-drawn-card-slide");
        node.style.transform = "translate(0px, 0px) scale(1, 1)";
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [ghost]);

  useEffect(() => {
    if (!ghost) return;
    const node = ghostRef.current;
    const finish = (event?: TransitionEvent) => {
      if (event && (event.target !== node || event.propertyName !== "transform")) return;
      const card = drawnNodes.current.get(ghost.key);
      if (card) card.style.opacity = "";
      setGhost(null);
    };
    node?.addEventListener("transitionend", finish);
    const timeout = setTimeout(finish, SLIDE_MS + 80);
    return () => {
      node?.removeEventListener("transitionend", finish);
      clearTimeout(timeout);
    };
  }, [ghost]);

  // A refresh, a direct link, a new tab or a Forward: the cards are in the collection already. On
  // a full load this runs on the server, which redirects before sending the page.
  if (!shopJustOpenedIt) redirect(shopNoticeHref(locale, "already-opened"));

  if (ceremony.phase === "pack") {
    return <OpeningPack ceremony={ceremony} dispatch={dispatch} slug={boosterSlug} />;
  }

  if (ceremony.phase === "recap" && recapReady) {
    return (
      <section className="opening-stage opening-recap">
        <h2
          ref={recapHeadingRef}
          tabIndex={-1}
          className="text-lg font-bold uppercase tracking-tight outline-none"
        >
          {t("recapTitle")}
        </h2>
        <ul
          className="opening-fan"
          style={{ "--count": ceremony.recap.length } as CSSProperties}
        >
          {ceremony.recap.map((card, index) => (
            <li key={card.cardId} style={{ "--i": index } as CSSProperties}>
              <TradingCard card={faceOf(card)} quantity={card.quantity} />
            </li>
          ))}
        </ul>
        <Button onClick={() => router.back()}>{t("continue")}</Button>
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
    if (top.faceUp && topCardRef.current && !reducedMotion) {
      const from = topCardRef.current.getBoundingClientRect();
      if (from.width > 0) pendingFlight.current = { key: top.key, from, card: top };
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
                <TradingCard card={faceOf(entry.card)} />
              </div>
            </li>
          ))}
        </ul>
        <div className="opening-draw">
          {top ? (
            <CardPile under={stack.length - 1} className="reveal-pile">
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
            <div className="opening-draw-slot" aria-hidden />
          )}
          {top && (
            <div aria-hidden className="space-y-1 text-center">
              <p className="text-sm font-semibold tabular-nums text-foreground">
                {t("cardCounter", { position, total })}
              </p>
              <p className="text-sm text-muted">{top.faceUp ? t("setAsideHint") : t("turnHint")}</p>
            </div>
          )}
        </div>
      </div>
      {ghost && (
        <div ref={ghostRef} aria-hidden className="opening-flight" style={ghostBox(ghost.to)}>
          <TradingCard card={faceOf(ghost.card.card)} priorityImage />
        </div>
      )}
    </div>
  );
}

function ghostBox(to: DOMRect): CSSProperties {
  return {
    left: to.left,
    top: to.top,
    width: to.width,
    height: to.height,
  };
}
