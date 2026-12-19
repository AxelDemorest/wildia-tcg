import type { CardRarity } from "@/lib/cards/types";

const RARITY_ORDER: Record<CardRarity, number> = {
  common: 0,
  uncommon: 1,
  rare: 2,
  epic: 3,
  legendary: 4,
  mythic: 5,
};

export function compareRarity(a: CardRarity, b: CardRarity): number {
  return RARITY_ORDER[a] - RARITY_ORDER[b];
}

/** How many cards sit in each rarity. A rarity with none stays at 0. */
export function countByRarity(
  cards: readonly { rarity: CardRarity }[],
): Record<CardRarity, number> {
  const counts: Record<CardRarity, number> = {
    common: 0,
    uncommon: 0,
    rare: 0,
    epic: 0,
    legendary: 0,
    mythic: 0,
  };
  for (const card of cards) counts[card.rarity] += 1;
  return counts;
}

export function rarityAccentClass(rarity: CardRarity): string {
  switch (rarity) {
    case "common":
      return "bg-[#2c312e] text-[#c9ccc6]";
    case "uncommon":
      return "bg-[#0e3a32] text-[#8fe0c4]";
    case "rare":
      return "bg-[#123150] text-[#9fd0f3]";
    case "epic":
      return "bg-[#2d1a4d] text-[#cfb2f5]";
    case "legendary":
      return "bg-[#e9c46a] text-[#4a3006]";
    case "mythic":
      return "rarity-badge-mythic";
  }
}

/** How the card face catches the light: matte, fixed reflections, or a sheen on hover. */
export type CardShine = "none" | "static" | "hover";

export function cardShine(rarity: CardRarity): CardShine {
  switch (rarity) {
    case "common":
    case "uncommon":
      return "none";
    case "rare":
    case "epic":
      return "static";
    case "legendary":
    case "mythic":
      return "hover";
  }
}
