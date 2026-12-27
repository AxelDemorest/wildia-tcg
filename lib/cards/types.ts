export const CARD_RARITIES = ["common", "uncommon", "rare", "epic", "legendary", "mythic"] as const;

export type CardRarity = (typeof CARD_RARITIES)[number];
/** Global IUCN Red List categories, least to most threatened, then unassessed. */
export const IUCN_STATUSES = ["LC", "NT", "VU", "EN", "CR", "EW", "EX", "DD", "NE"] as const;

export type IucnStatus = (typeof IUCN_STATUSES)[number];

export type CardStats = {
  power: number;
  defense: number;
  speed: number;
};

export type CardTranslationRow = {
  locale: string;
  name: string;
  description: string;
};

export type CardRow = {
  id: string;
  slug: string;
  scientific_name: string | null;
  iucn_status: IucnStatus | null;
  rarity: CardRarity;
  image_path: string | null;
  /** Focal point of the art in percent (0–100); 50/50 is centred. */
  image_focus_x: number;
  image_focus_y: number;
  /** True when the photo comes from Wikimedia Commons and must show a CC BY-SA credit. */
  image_from_wikimedia: boolean;
  /** Photographer named on the credit line; null when the photo is not from Commons. */
  image_author: string | null;
  /** Commons file page URL; the author name links here when the credit is shown. */
  image_source_url: string | null;
  farm_rate_base: number;
  stats: CardStats;
  /**
   * Absent or true: the species is in the public catalogue and can be drawn.
   * False: a player can own it, but it is not drawn and not listed as a catalogue species.
   */
  obtainable?: boolean;
};

export type CatalogCard = CardRow & {
  name: string;
  description: string;
  /** French name, when the catalogue loaded both translations for search. */
  nameFr?: string;
  /** English name, when the catalogue loaded both translations for search. */
  nameEn?: string;
};

/** What a card face shows: its name, rarity, IUCN status and framed art, linked by its slug. */
export type TradingCardFace = Pick<
  CatalogCard,
  "slug" | "name" | "rarity" | "iucn_status" | "image_path" | "image_focus_x" | "image_focus_y"
>;

/**
 * A card of the public catalogue grid: what the cached page sends the browser to show, search and
 * filter it. Nothing else, since every playable card is in the page.
 */
export type CatalogGridCard = TradingCardFace &
  Pick<CatalogCard, "nameFr" | "nameEn" | "scientific_name">;

/** Catalogue card as the illustrations admin page searches and edits it: both locale names. */
export type AdminCatalogCard = CatalogCard & {
  nameFr: string;
  nameEn: string;
};
