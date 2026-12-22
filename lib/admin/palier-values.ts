import type { FarmPalier } from "@/lib/economy/farm-paliers";

export const PALIER_FIELDS = ["threshold_coins_per_hour", "factor", "name_fr", "name_en"] as const;

export type PalierField = (typeof PALIER_FIELDS)[number];

export type PalierCardInput = {
  threshold: unknown;
  factor: unknown;
  nameFr: unknown;
  nameEn: unknown;
};

export type PalierCardValue = {
  thresholdCoinsPerHour: number;
  factor: number;
  nameFr: string;
  nameEn: string;
};

export type PalierValueError = "out_of_range" | "too_precise";

export type ParsedPalierCard =
  { ok: true; value: PalierCardValue } | { ok: false; error: PalierValueError; field: PalierField };

const NAME_MAX = 40;

function parseWholePositive(raw: unknown): number | null {
  if (typeof raw !== "string" || !/^\d+$/.test(raw)) return null;
  const value = Number(raw);
  return value > 0 ? value : null;
}

function parseFactor(
  raw: unknown,
): { ok: true; value: number } | { ok: false; error: PalierValueError; field: "factor" } {
  const match = typeof raw === "string" ? /^\d+(?:\.(\d+))?$/.exec(raw) : null;
  if (!match) return { ok: false, error: "out_of_range", field: "factor" };
  const fraction = match[1];
  if ((fraction?.length ?? 0) > 2) return { ok: false, error: "too_precise", field: "factor" };
  const value = Number(match[0]);
  if (value < 0 || value > 1) return { ok: false, error: "out_of_range", field: "factor" };
  return { ok: true, value };
}

function parseName(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const name = raw.trim();
  if (name.length < 1 || name.length > NAME_MAX) return null;
  return name;
}

/** The four values of one palier card, checked before any write. */
export function parsePalierCard(input: PalierCardInput): ParsedPalierCard {
  const threshold = parseWholePositive(input.threshold);
  if (threshold === null)
    return { ok: false, error: "out_of_range", field: "threshold_coins_per_hour" };
  const factor = parseFactor(input.factor);
  if (!factor.ok) return factor;
  const nameFr = parseName(input.nameFr);
  if (nameFr === null) return { ok: false, error: "out_of_range", field: "name_fr" };
  const nameEn = parseName(input.nameEn);
  if (nameEn === null) return { ok: false, error: "out_of_range", field: "name_en" };
  return {
    ok: true,
    value: {
      thresholdCoinsPerHour: threshold,
      factor: factor.value,
      nameFr,
      nameEn,
    },
  };
}

/** Thresholds strictly increasing, factors never above the previous palier. */
export function palierTableIsValid(paliers: readonly FarmPalier[]): boolean {
  const ordered = [...paliers].sort((a, b) => a.id - b.id);
  for (let i = 1; i < ordered.length; i += 1) {
    if (ordered[i].thresholdCoinsPerHour <= ordered[i - 1].thresholdCoinsPerHour) return false;
    if (ordered[i].factor > ordered[i - 1].factor) return false;
  }
  return ordered.every(
    (palier) => palier.thresholdCoinsPerHour > 0 && palier.factor >= 0 && palier.factor <= 1,
  );
}

export function isPalierField(value: unknown): value is PalierField {
  return PALIER_FIELDS.some((field) => field === value);
}

/** Which field of palier `id` breaks the neighbor rules of an otherwise parsed table. */
export function palierNeighborField(table: readonly FarmPalier[], id: number): PalierField {
  const ordered = [...table].sort((a, b) => a.id - b.id);
  const index = ordered.findIndex((palier) => palier.id === id);
  const current = ordered[index];
  if (!current) return "threshold_coins_per_hour";
  const previous = ordered[index - 1];
  const next = ordered[index + 1];
  if (previous && current.thresholdCoinsPerHour <= previous.thresholdCoinsPerHour) {
    return "threshold_coins_per_hour";
  }
  if (next && current.thresholdCoinsPerHour >= next.thresholdCoinsPerHour) {
    return "threshold_coins_per_hour";
  }
  if (previous && current.factor > previous.factor) return "factor";
  if (next && current.factor < next.factor) return "factor";
  return "threshold_coins_per_hour";
}
