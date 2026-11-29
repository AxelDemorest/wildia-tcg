"use client";

import { TradingCard } from "@/components/cards/trading-card";
import type { CatalogCard } from "@/lib/cards/types";

/** Slow linear loops, close enough to feel related and far enough to drift apart. */
const COLUMN_DURATIONS_SECONDS = [100, 120, 140, 160] as const;

/** First cards of each column, the ones on screen before the loop has moved. */
const PRIORITY_CARDS_PER_COLUMN = 2;

/** Shared by the gap and the copy's trailing padding, so translateY(-50%) has no seam. */
const COLUMN_GAP = "0.375rem";

type Props = {
  columns: CatalogCard[][];
};

/**
 * Four equal columns of catalogue cards scrolling upward.
 * A card fills its column, with a short gap, so the strips read as one wall.
 * The rail is hidden below `md` (see the section).
 */
export function CardCarouselWall({ columns }: Props) {
  if (columns.length === 0) return null;

  return (
    <div className="coming-soon-card-wall pointer-events-none absolute inset-0 hidden grid-cols-4 gap-1.5 px-1 md:grid">
      {columns.map((cards, columnIndex) => (
        <VerticalCardColumn
          key={columnIndex}
          cards={cards}
          columnIndex={columnIndex}
          durationSeconds={COLUMN_DURATIONS_SECONDS[columnIndex] ?? 120}
        />
      ))}
    </div>
  );
}

function VerticalCardColumn({
  cards,
  columnIndex,
  durationSeconds,
}: {
  cards: CatalogCard[];
  columnIndex: number;
  durationSeconds: number;
}) {
  if (cards.length === 0) return null;

  return (
    <div className="coming-soon-card-column h-full min-w-0 overflow-hidden">
      <div
        className="coming-soon-column-track mx-auto flex w-full flex-col"
        style={{ animationDuration: `${durationSeconds}s` }}
      >
        <CardRun cards={cards} columnIndex={columnIndex} copy="a" priority />
        <CardRun cards={cards} columnIndex={columnIndex} copy="b" priority={false} />
      </div>
    </div>
  );
}

function CardRun({
  cards,
  columnIndex,
  copy,
  priority,
}: {
  cards: CatalogCard[];
  columnIndex: number;
  copy: "a" | "b";
  priority: boolean;
}) {
  return (
    <div
      className="flex flex-col"
      style={{ gap: COLUMN_GAP, paddingBottom: COLUMN_GAP }}
      aria-hidden={copy === "b" ? true : undefined}
    >
      {cards.map((card, index) => (
        <div key={`${columnIndex}-${copy}-${index}-${card.id}`} className="w-full shrink-0">
          <TradingCard
            card={card}
            priorityImage={priority && index < PRIORITY_CARDS_PER_COLUMN}
          />
        </div>
      ))}
    </div>
  );
}
