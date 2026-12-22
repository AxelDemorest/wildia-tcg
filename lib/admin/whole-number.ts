/** The bounds of a number typed in an admin form, both included. */
export type Bounds = { min: number; max: number };

/**
 * A whole number within `bounds` as a form sends it, else null. Digits only: "5.0", "-5", "1e3"
 * and "" are refused.
 */
export function wholeNumberIn(raw: unknown, { min, max }: Bounds): number | null {
  if (typeof raw !== "string" || !/^\d+$/.test(raw)) return null;
  const value = Number(raw);
  return value >= min && value <= max ? value : null;
}

/**
 * A whole number within `bounds`, or empty (unlimited): `""`, `null` and `undefined` are empty.
 * A number from JSON history is accepted when it is a whole value in bounds.
 */
export function emptyOrWholeNumberIn(
  raw: unknown,
  bounds: Bounds,
): { ok: true; value: number | null } | { ok: false } {
  if (raw === null || raw === undefined) return { ok: true, value: null };
  if (typeof raw === "string" && raw.trim() === "") return { ok: true, value: null };
  if (typeof raw === "number" && Number.isInteger(raw)) {
    return raw >= bounds.min && raw <= bounds.max ? { ok: true, value: raw } : { ok: false };
  }
  const value = wholeNumberIn(raw, bounds);
  return value === null ? { ok: false } : { ok: true, value };
}

/** Max fraction digits for booster rarity weights (relative chances, not percentages). */
export const RARITY_CHANCE_FRACTION_DIGITS = 4;

/**
 * A decimal within `bounds` as a form sends it, else null. Accepts "." or "," as the separator.
 * Rejects negatives, exponent form, and more than `fractionDigits` digits after the separator.
 */
export function decimalIn(
  raw: unknown,
  { min, max }: Bounds,
  fractionDigits = RARITY_CHANCE_FRACTION_DIGITS,
): number | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (trimmed === "") return null;
  const normalized = trimmed.replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(normalized)) return null;
  const dot = normalized.indexOf(".");
  if (dot !== -1 && normalized.length - dot - 1 > fractionDigits) return null;
  const value = Number(normalized);
  if (!Number.isFinite(value)) return null;
  return value >= min && value <= max ? value : null;
}
