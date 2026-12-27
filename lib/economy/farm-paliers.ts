import type { AppLocale } from "@/i18n/routing";

/** One palier de farm: a debit threshold, a slowing factor, and a name in each interface language. */
export type FarmPalier = {
  id: number;
  thresholdCoinsPerHour: number;
  factor: number;
  nameFr: string;
  nameEn: string;
};

/** Seeded table of a fresh install; the super administrateur may retune it afterwards. */
export const DEFAULT_FARM_PALIERS: readonly FarmPalier[] = [
  { id: 1, thresholdCoinsPerHour: 250, factor: 0.92, nameFr: "Naturaliste", nameEn: "Naturalist" },
  { id: 2, thresholdCoinsPerHour: 550, factor: 0.85, nameFr: "Zoologiste", nameEn: "Zoologist" },
  { id: 3, thresholdCoinsPerHour: 1000, factor: 0.75, nameFr: "Écologue", nameEn: "Ecologist" },
  { id: 4, thresholdCoinsPerHour: 1200, factor: 0.63, nameFr: "Vigie", nameEn: "Lookout" },
  { id: 5, thresholdCoinsPerHour: 1600, factor: 0.52, nameFr: "Guide", nameEn: "Guide" },
  { id: 6, thresholdCoinsPerHour: 2400, factor: 0.5, nameFr: "Biologiste", nameEn: "Biologist" },
];

const SECONDS_PER_HOUR = 3600;

/** Collection debit: coins per hour the binder would farm at factor 1. */
export function collectionDebitPerHour(ratePerSecond: number): number {
  return ratePerSecond * SECONDS_PER_HOUR;
}

/** Every palier whose threshold is at or below the current collection debit, lowest first. */
export function heldPaliers(debitPerHour: number, paliers: readonly FarmPalier[]): FarmPalier[] {
  return paliers
    .filter((palier) => debitPerHour >= palier.thresholdCoinsPerHour)
    .slice()
    .sort((a, b) => a.thresholdCoinsPerHour - b.thresholdCoinsPerHour);
}

/** Factor of the highest held palier, or 1 when none is held. Lower factors do not stack. */
export function palierFactor(debitPerHour: number, paliers: readonly FarmPalier[]): number {
  const held = heldPaliers(debitPerHour, paliers);
  return held.at(-1)?.factor ?? 1;
}

export function palierName(palier: FarmPalier, locale: AppLocale): string {
  return locale === "en" ? palier.nameEn : palier.nameFr;
}

export type VisiblePalierTagInput = {
  chosenPalierId: number | null;
  debitPerHour: number;
  paliers: readonly FarmPalier[];
  locale: AppLocale;
  /** False for a private profile, as seen by a visitor. The owner always sees their own tag. */
  profileVisible: boolean;
  authorIsSuperAdmin: boolean;
};

/**
 * The tag shown beside a pseudo, or null. A chosen palier that is no longer held disappears
 * with no fallback. Private profiles and super administrator authors never publish a tag.
 * The salon freezes the same rule in SQL, in private.salon_palier_tag: keep them in step.
 */
export function visiblePalierTag({
  chosenPalierId,
  debitPerHour,
  paliers,
  locale,
  profileVisible,
  authorIsSuperAdmin,
}: VisiblePalierTagInput): string | null {
  if (!profileVisible || authorIsSuperAdmin || chosenPalierId === null) return null;
  const held = heldPaliers(debitPerHour, paliers);
  const chosen = held.find((palier) => palier.id === chosenPalierId);
  return chosen ? palierName(chosen, locale) : null;
}

/** Whether the owner may pick this palier as a tag right now. */
export function canChoosePalierTag(
  palierId: number | null,
  debitPerHour: number,
  paliers: readonly FarmPalier[],
): boolean {
  if (palierId === null) return true;
  return heldPaliers(debitPerHour, paliers).some((palier) => palier.id === palierId);
}
