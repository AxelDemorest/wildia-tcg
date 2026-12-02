"use client";

import { useState, useTransition, type PointerEvent } from "react";
import { TradingCard } from "@/components/cards/trading-card";
import { getCardArtPublicUrl } from "@/lib/cards/card-art-url";
import { clampFocus } from "@/lib/cards/image-focus";
import type { CatalogCard } from "@/lib/cards/types";
import { setCardImageFocusAction } from "@/server/actions/set-card-image-focus";

type Labels = {
  save: string;
  reset: string;
  saved: string;
  error: string;
};

type Props = {
  card: CatalogCard;
  /** Server-rendered Admin labels: the client message catalog does not include them. */
  labels: Labels;
  /** Accessible name of the photo, where a click places the focal point. */
  pickLabel: string;
};

/** Click the photo where the animal's head is; the card preview follows live. */
export function CardFocusEditor({ card, labels, pickLabel }: Props) {
  const [saved, setSaved] = useState({ x: card.image_focus_x, y: card.image_focus_y });
  const [focus, setFocus] = useState(saved);
  const [status, setStatus] = useState<"idle" | "saved" | "error">("idle");
  const [pending, startTransition] = useTransition();

  const url = getCardArtPublicUrl(card.image_path);
  const dirty = focus.x !== saved.x || focus.y !== saved.y;

  function pick(event: PointerEvent<HTMLButtonElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    setFocus({
      x: clampFocus(((event.clientX - rect.left) / rect.width) * 100),
      y: clampFocus(((event.clientY - rect.top) / rect.height) * 100),
    });
    setStatus("idle");
  }

  function save() {
    startTransition(async () => {
      const result = await setCardImageFocusAction({ cardId: card.id, x: focus.x, y: focus.y });
      if (result.ok) {
        setSaved(focus);
        setStatus("saved");
      } else {
        setStatus("error");
      }
    });
  }

  if (!url) return null;

  return (
    <li className="grid gap-4 rounded-xl border border-admin-line bg-white p-4 sm:grid-cols-[minmax(0,1fr)_11rem]">
      <div className="min-w-0 space-y-2">
        <p className="text-sm font-semibold text-admin-ink">
          {card.name}{" "}
          <span className="font-normal italic text-admin-muted">{card.scientific_name}</span>
        </p>
        <button
          type="button"
          aria-label={pickLabel}
          className="relative block w-full cursor-crosshair touch-none overflow-hidden rounded-lg"
          onPointerDown={pick}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- full photo, no crop, so the click maps to the file */}
          <img src={url} alt="" draggable={false} className="block w-full" />
          <span
            aria-hidden
            className="pointer-events-none absolute size-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-brand/70 shadow-[0_0_0_2px_rgb(0_0_0_/_0.55)]"
            style={{ left: `${focus.x}%`, top: `${focus.y}%` }}
          />
        </button>
        <div className="flex flex-wrap items-center gap-3 text-xs text-admin-muted">
          <span className="tabular-nums">
            {focus.x}% / {focus.y}%
          </span>
          <button
            type="button"
            className="h-8 cursor-pointer rounded-[8px] bg-brand px-3 font-semibold text-white disabled:cursor-default disabled:opacity-40"
            disabled={!dirty || pending}
            onClick={save}
          >
            {labels.save}
          </button>
          <button
            type="button"
            className="underline disabled:opacity-40"
            disabled={focus.x === 50 && focus.y === 50}
            onClick={() => {
              setFocus({ x: 50, y: 50 });
              setStatus("idle");
            }}
          >
            {labels.reset}
          </button>
          <p role="status" className="font-medium text-brand-strong">
            {status === "saved" && labels.saved}
          </p>
          {status === "error" && (
            <p role="alert" className="font-medium text-admin-danger">
              {labels.error}
            </p>
          )}
        </div>
      </div>
      <div>
        <TradingCard card={{ ...card, image_focus_x: focus.x, image_focus_y: focus.y }} />
      </div>
    </li>
  );
}
