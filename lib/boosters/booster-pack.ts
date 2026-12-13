/** Ladder order: each step is a palette of its own. Anything else is drawn as standard. */
export const BOOSTER_PACK_LOOKS = [
  "standard",
  "premium",
  "elite",
  "prestige",
  "apex",
  "relic",
] as const;

export type BoosterPackLook = (typeof BOOSTER_PACK_LOOKS)[number];

export function isBoosterPackLook(slug: string): slug is BoosterPackLook {
  return (BOOSTER_PACK_LOOKS as readonly string[]).includes(slug);
}

/** The look of a booster pack drawing; any booster without a look of its own is drawn as a standard one. */
export function boosterPackLook(slug: string): BoosterPackLook {
  return isBoosterPackLook(slug) ? slug : "standard";
}

export type BoosterGalleryEntry = {
  slug: string;
  slots: number;
  costCoins: number | null;
};

const GALLERY_SLOTS_WITHOUT_DEFINITION = 5;

/**
 * The admin gallery: the known looks in ladder order (a look with no active définition still
 * shows, at 5 cards and no price), then any other active définition.
 */
export function boosterGallery(
  boosters: readonly { slug: string; slots: number; costCoins: number }[],
): BoosterGalleryEntry[] {
  const bySlug = new Map(boosters.map((booster) => [booster.slug, booster]));
  const known = BOOSTER_PACK_LOOKS.map((slug) => {
    const row = bySlug.get(slug);
    return {
      slug,
      slots: row?.slots ?? GALLERY_SLOTS_WITHOUT_DEFINITION,
      costCoins: row?.costCoins ?? null,
    };
  });
  const extras = boosters
    .filter((booster) => !isBoosterPackLook(booster.slug))
    .map((booster) => ({
      slug: booster.slug,
      slots: booster.slots,
      costCoins: booster.costCoins,
    }));
  return [...known, ...extras];
}

/** The booster of an ouverture's pack: standard when its définition de booster is no longer readable. */
export function drawPackSlug(booster: { slug: string } | null): string {
  return booster?.slug ?? "standard";
}
