"use client";

import { useState, useTransition, type PointerEvent } from "react";
import { useTranslations } from "next-intl";
import { TradingCard } from "@/components/cards/trading-card";
import { getCardArtPublicUrl } from "@/lib/cards/card-art-url";
import { clampFocus } from "@/lib/cards/image-focus";
import type { CatalogCard } from "@/lib/cards/types";
import { setCardImageFocusAction } from "@/server/actions/set-card-image-focus";

type Props = { card: CatalogCard };

/** Click on the photo where the animal's head is; the card preview follows live. */
export function ImageFocusEditor({ card }: Props) {
  const t = useTranslations("DevCardFocus");
  const [saved, setSaved] = useState({ x: card.image_focus_x, y: card.image_focus_y });
  const [focus, setFocus] = useState(saved);
  const [status, setStatus] = useState<"idle" | "saved" | "error">("idle");
  const [pending, startTransition] = useTransition();

  const url = getCardArtPublicUrl(card.image_path);
  const dirty = focus.x !== saved.x || focus.y !== saved.y;

  function pick(event: PointerEvent<HTMLDivElement>) {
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
    <li className="grid grid-cols-[1fr_9rem] gap-4 rounded-xl border border-border p-3 sm:grid-cols-[1fr_11rem]">
      <div className="min-w-0 space-y-2">
        <p className="text-sm font-semibold">
          {card.name} <span className="font-normal italic text-muted">{card.scientific_name}</span>
        </p>
        <div
          className="relative cursor-crosshair touch-none select-none overflow-hidden rounded-lg"
          onPointerDown={pick}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- full photo, no crop, dev tool */}
          <img src={url} alt={card.name} loading="lazy" draggable={false} className="block w-full" />
          <span
            aria-hidden
            className="pointer-events-none absolute size-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-brand/60 shadow-[0_0_0_2px_rgb(0_0_0_/_0.6)]"
            style={{ left: `${focus.x}%`, top: `${focus.y}%` }}
          />
        </div>
        <div className="flex items-center gap-3 text-xs text-muted">
          <span className="tabular-nums">
            {focus.x}% / {focus.y}%
          </span>
          <button
            type="button"
            className="rounded-md bg-brand px-3 py-1 font-semibold text-white disabled:opacity-40"
            disabled={!dirty || pending}
            onClick={save}
          >
            {t("save")}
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
            {t("reset")}
          </button>
          {status === "saved" && <span className="text-brand-strong">{t("saved")}</span>}
          {status === "error" && <span className="text-red-500">{t("error")}</span>}
        </div>
      </div>
      <div>
        <TradingCard card={{ ...card, image_focus_x: focus.x, image_focus_y: focus.y }} />
      </div>
    </li>
  );
}
