import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import { CardBack } from "@/components/cards/card-back";
import { CardImage } from "@/components/cards/card-image";
import { IucnSeal } from "@/components/cards/iucn-seal";
import { RarityBadge } from "@/components/cards/rarity-badge";
import { cardShine, type CardShine } from "@/lib/cards/rarity";
import type { CardRarity, TradingCardFace } from "@/lib/cards/types";

type FrontProps = {
  side?: "front";
  card: TradingCardFace;
  href?: string;
  priorityImage?: boolean;
  quantity?: number;
};

/** The back takes no card: nothing about the species may reach the page before it is turned. */
type BackProps = {
  side: "back";
  priorityImage?: boolean;
};

type Props = FrontProps | BackProps;

/*
 * Thick metal rim on the 200×300 card grid (same 2:3 ratio as the face).
 * A flat band in the rarity colour, a lighter lip on the outer edge, and
 * dark hairlines on both edges — the same frame, recolored per rarity.
 */
function CardRim() {
  return (
    <svg className="tcg-card-rim" viewBox="0 0 200 300" preserveAspectRatio="none" aria-hidden>
      <rect
        x="5.2"
        y="5.2"
        width="189.6"
        height="289.6"
        rx="6.8"
        ry="6.8"
        fill="none"
        stroke="var(--rim-mid)"
        strokeWidth="8"
        strokeLinejoin="round"
      />
      <rect
        x="2.15"
        y="2.15"
        width="195.7"
        height="295.7"
        rx="9.85"
        ry="9.85"
        fill="none"
        stroke="var(--rim-hi)"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <rect
        x="0.95"
        y="0.95"
        width="198.1"
        height="298.1"
        rx="11.05"
        ry="11.05"
        fill="none"
        stroke="var(--rim-ink)"
        strokeWidth="1.15"
      />
      <rect
        x="9.4"
        y="9.4"
        width="181.2"
        height="281.2"
        rx="2.6"
        ry="2.6"
        fill="none"
        stroke="var(--rim-ink)"
        strokeWidth="1.6"
      />
    </svg>
  );
}

type FaceProps = {
  /** Catalog cards take their palette from the rarity; a special edition brings its own. */
  rarity?: CardRarity;
  edition?: string;
  shine: CardShine;
  name: string;
  /** Fills the preview window (photo, seal). */
  art: ReactNode;
  /** Tag centred at the top of the art. */
  badge: ReactNode;
  /** Shown next to the name when the player holds duplicates. */
  quantity?: number;
};

/** The card face shared by catalog cards and special editions; only the palette changes. */
export function CardFace({ rarity, edition, shine, name, art, badge, quantity }: FaceProps) {
  return (
    <article
      data-side="front"
      data-rarity={rarity}
      data-edition={edition}
      data-shine={shine}
      className="tcg-card"
    >
      <CardRim />

      <div className="tcg-card-body">
        <div className="tcg-card-art">
          {art}
          <div className="tcg-card-badge">{badge}</div>
          <div className="tcg-card-caption">
            <h2 className="tcg-card-name">{name}</h2>
            {quantity !== undefined && quantity > 1 && (
              <span className="tcg-card-quantity" aria-label={`×${quantity}`}>
                ×{quantity}
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="tcg-card-shine" aria-hidden />
    </article>
  );
}

export function TradingCard(props: Props) {
  if (props.side === "back") return <CardBack priority={props.priorityImage} />;

  const { card, href, priorityImage, quantity } = props;

  const content = (
    <CardFace
      rarity={card.rarity}
      shine={cardShine(card.rarity)}
      name={card.name}
      art={
        <>
          <CardImage
            slug={card.slug}
            name={card.name}
            imagePath={card.image_path}
            focusX={card.image_focus_x}
            focusY={card.image_focus_y}
            priority={priorityImage}
          />
          {card.iucn_status && <IucnSeal status={card.iucn_status} />}
        </>
      }
      badge={<RarityBadge rarity={card.rarity} />}
      quantity={quantity}
    />
  );

  if (href) {
    return (
      <Link
        href={href}
        className="tcg-card-link block rounded-[6%/4%] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
      >
        {content}
      </Link>
    );
  }

  return content;
}
