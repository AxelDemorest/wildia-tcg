import "server-only";

import { pickTranslation } from "@/lib/cards/translation";
import type { CardRarity, CardStats, IucnStatus } from "@/lib/cards/types";
import {
  sortCollection,
  type CollectionCard,
  type CollectionSortOption,
} from "@/lib/inventory/collection";
import { createClient } from "@/lib/supabase/server";

type CardEmbed = {
  id: string;
  slug: string;
  scientific_name: string | null;
  iucn_status: IucnStatus | null;
  rarity: CardRarity;
  image_path: string | null;
  image_focus_x: number;
  image_focus_y: number;
  image_from_wikimedia: boolean;
  image_author: string | null;
  image_source_url: string | null;
  farm_rate_base: number;
  stats: CardStats;
  obtainable: boolean;
  card_translations: { locale: string; name: string; description: string }[];
};

type Row = {
  quantity: number;
  cards: CardEmbed | CardEmbed[] | null;
};

export async function getUserCardQuantity(userId: string, cardId: string): Promise<number> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("user_cards")
    .select("quantity")
    .eq("user_id", userId)
    .eq("card_id", cardId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }
  return data?.quantity ?? 0;
}

export async function listUserCollection(
  userId: string,
  locale: string,
  sort: CollectionSortOption = "rarity",
): Promise<CollectionCard[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("user_cards")
    .select(
      `
      quantity,
      cards (
        id,
        slug,
        scientific_name,
        iucn_status,
        rarity,
        image_path,
        image_focus_x,
        image_focus_y,
        image_from_wikimedia,
        image_author,
        image_source_url,
        farm_rate_base,
        stats,
        obtainable,
        card_translations ( locale, name, description )
      )
    `,
    )
    .eq("user_id", userId);

  if (error) {
    throw new Error(error.message);
  }

  const items = (data as Row[])
    .map((row): CollectionCard | null => {
      const card = Array.isArray(row.cards) ? row.cards[0] : row.cards;
      if (!card) return null;
      const translation = pickTranslation(card.card_translations, locale);
      if (!translation) return null;

      return {
        id: card.id,
        slug: card.slug,
        scientific_name: card.scientific_name,
        iucn_status: card.iucn_status,
        rarity: card.rarity,
        image_path: card.image_path,
        image_focus_x: Number(card.image_focus_x),
        image_focus_y: Number(card.image_focus_y),
        image_from_wikimedia: card.image_from_wikimedia === true,
        image_author: card.image_author,
        image_source_url: card.image_source_url,
        farm_rate_base: Number(card.farm_rate_base),
        stats: card.stats,
        obtainable: card.obtainable,
        name: translation.name,
        description: translation.description,
        quantity: row.quantity,
      };
    })
    .filter((c): c is CollectionCard => c !== null);

  return sortCollection(items, sort);
}
